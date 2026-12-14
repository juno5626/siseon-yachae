#!/usr/bin/env bash
# Run on the Oracle VM after uploading the app to ~/siseon-yachae
#   bash ~/siseon-yachae/deploy/setup.sh
set -euo pipefail
APP_SRC="$HOME/siseon-yachae"
APP_DIR=/opt/siseon-yachae
ME="$(whoami)"

# 1) Node.js 20 (skip if node >= 18 already present)
if ! command -v node >/dev/null || [ "$(node -p 'process.versions.node.split(".")[0]')" -lt 18 ]; then
  if command -v apt-get >/dev/null; then
    curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
    sudo apt-get install -y nodejs
  else
    sudo dnf module enable -y nodejs:20 || true
    sudo dnf install -y nodejs
  fi
fi
echo "node $(node -v)"

# 2) App files
sudo mkdir -p "$APP_DIR"
sudo rsync -a --delete --exclude deploy "$APP_SRC/" "$APP_DIR/" 2>/dev/null || sudo cp -r "$APP_SRC/." "$APP_DIR/"
sudo chown -R "$ME":"$ME" "$APP_DIR"

# 3) systemd service (auto start + restart on crash/reboot)
sed "s/__USER__/$ME/" "$APP_SRC/deploy/siseon-yachae.service" | sudo tee /etc/systemd/system/siseon-yachae.service >/dev/null
sudo systemctl daemon-reload
sudo systemctl enable --now siseon-yachae
sudo systemctl restart siseon-yachae

# 4) nginx reverse proxy :80 -> :3000
if [ -d /etc/nginx/sites-available ]; then
  sudo cp "$APP_SRC/deploy/nginx-siseon-yachae.conf" /etc/nginx/sites-available/siseon-yachae
  sudo ln -sf /etc/nginx/sites-available/siseon-yachae /etc/nginx/sites-enabled/siseon-yachae
  sudo rm -f /etc/nginx/sites-enabled/default
else
  sudo cp "$APP_SRC/deploy/nginx-siseon-yachae.conf" /etc/nginx/conf.d/siseon-yachae.conf
  # Oracle Linux: default server block lives in nginx.conf; drop default_server from ours if it clashes
  sudo nginx -t 2>/dev/null || sudo sed -i 's/ default_server//g' /etc/nginx/conf.d/siseon-yachae.conf
  sudo setsebool -P httpd_can_network_connect 1 2>/dev/null || true
fi
sudo nginx -t
sudo systemctl enable --now nginx
sudo systemctl reload nginx

# 5) OS firewall: open 80/443 (OCI images block them by default)
if command -v firewall-cmd >/dev/null && sudo firewall-cmd --state >/dev/null 2>&1; then
  sudo firewall-cmd --permanent --add-service=http --add-service=https
  sudo firewall-cmd --reload
elif command -v iptables >/dev/null; then
  for p in 80 443; do
    sudo iptables -C INPUT -m state --state NEW -p tcp --dport $p -j ACCEPT 2>/dev/null && continue
    # insert before the catch-all REJECT rule (its position differs between images)
    pos=$(sudo iptables -L INPUT -n --line-numbers | awk '$2=="REJECT"{print $1; exit}')
    sudo iptables -I INPUT "${pos:-1}" -m state --state NEW -p tcp --dport $p -j ACCEPT
  done
  command -v netfilter-persistent >/dev/null && sudo netfilter-persistent save || true
fi

sleep 1
curl -fsS http://127.0.0.1/health && echo "  <- app OK through nginx"
echo "Done. Also open TCP 80 (and 443) in the OCI VCN Security List / NSG ingress rules."
