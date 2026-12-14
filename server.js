// HVM MVP server — static files + small in-memory order API (no dependencies).
const http = require('http');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const C = require('./public/catalog.js');

const PORT = process.env.PORT || 3000;
const PUBLIC = path.join(__dirname, 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.json': 'application/json' };

// In-memory state (resets on redeploy — fine for an MVP demo)
const orders = [];
const kitSold = {}; // `${kitId}|${date}` -> count

const productById = Object.fromEntries(C.products.map(p => [p.id, p]));
const kitById = Object.fromEntries(C.kits.map(k => [k.id, k]));

function kstDate(offsetDays = 0) {
  const d = new Date(Date.now() + 9 * 3600e3 + offsetDays * 86400e3);
  return d.toISOString().slice(0, 10);
}
function kitRemaining(kitId, date) {
  return Math.max(0, kitById[kitId].dailyStock - (kitSold[`${kitId}|${date}`] || 0));
}

function send(res, status, body, type = 'application/json; charset=utf-8') {
  res.writeHead(status, { 'Content-Type': type, 'Cache-Control': 'no-store' });
  res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
}
function readJson(req) {
  return new Promise((resolve, reject) => {
    let data = '';
    req.on('data', c => { data += c; if (data.length > 1e5) req.destroy(); });
    req.on('end', () => { try { resolve(JSON.parse(data || '{}')); } catch (e) { reject(e); } });
  });
}

async function api(req, res, url) {
  const p = url.pathname;

  if (p === '/api/kits/stock' && req.method === 'GET') {
    const date = url.searchParams.get('date') || kstDate();
    return send(res, 200, Object.fromEntries(C.kits.map(k => [k.id, kitRemaining(k.id, date)])));
  }

  if (p === '/api/orders' && req.method === 'POST') {
    let body;
    try { body = await readJson(req); } catch { return send(res, 400, { error: '잘못된 요청입니다.' }); }
    const { items = [], pickup = {}, customer = {}, payment = 'card', ecoBag = false, coupons = [] } = body;
    if (!Array.isArray(items) || !items.length) return send(res, 400, { error: '장바구니가 비어 있습니다.' });
    if (!pickup.date || !pickup.time) return send(res, 400, { error: '픽업 시간을 선택해 주세요.' });

    const lines = [];
    const kitNeed = {};
    for (const it of items) {
      if (it.type === 'kit') {
        const k = kitById[it.id];
        const qty = Math.max(1, Math.min(5, it.qty | 0));
        if (!k) return send(res, 400, { error: '없는 키트입니다.' });
        kitNeed[k.id] = (kitNeed[k.id] || 0) + qty;
        lines.push({ type: 'kit', id: k.id, name: k.name, qty, unit: '세트', price: k.price * qty });
      } else {
        const pr = productById[it.id];
        if (!pr) return send(res, 400, { error: '없는 상품입니다.' });
        const mode = it.mode === 'bundle' ? 'bundle' : 'g';
        let qty = it.qty | 0;
        if (mode === 'g') qty = Math.max(C.rules.gramMin, Math.min(C.rules.gramMax, Math.round(qty / C.rules.gramStep) * C.rules.gramStep));
        else qty = Math.max(1, Math.min(20, qty));
        lines.push({ type: 'veg', id: pr.id, name: pr.name, mode, qty, unit: mode === 'g' ? 'g' : pr.bundle.label, price: C.linePrice(pr, mode, qty) });
      }
    }
    for (const [kid, need] of Object.entries(kitNeed)) {
      if (kitRemaining(kid, pickup.date) < need) return send(res, 409, { error: `${kitById[kid].name} 재고가 부족합니다 (남은 수량 ${kitRemaining(kid, pickup.date)}).` });
    }

    const subtotal = lines.reduce((s, l) => s + l.price, 0);
    let discount = 0;
    const applied = [];
    if (coupons.includes('welcome')) { discount += C.rules.welcomeCoupon; applied.push('첫 주문 쿠폰'); }
    if (coupons.includes('stamp')) { discount += C.rules.stampReward; applied.push('스탬프 리워드'); }
    discount = Math.min(discount, subtotal);

    for (const [kid, need] of Object.entries(kitNeed)) kitSold[`${kid}|${pickup.date}`] = (kitSold[`${kid}|${pickup.date}`] || 0) + need;

    const order = {
      id: crypto.randomUUID(),
      code: String(Math.floor(1000 + Math.random() * 9000)),
      createdAt: new Date().toISOString(),
      status: 'paid', // paid -> ready -> done
      customer: { name: String(customer.name || '고객').slice(0, 20) },
      pickup: { date: String(pickup.date).slice(0, 10), time: String(pickup.time).slice(0, 5) },
      payment, ecoBag: !!ecoBag, coupons: applied,
      lines, subtotal, discount, total: subtotal - discount,
    };
    orders.unshift(order);
    if (orders.length > 500) orders.pop();
    return send(res, 201, order);
  }

  const m = p.match(/^\/api\/orders\/([\w-]+)$/);
  if (m && req.method === 'GET') {
    const o = orders.find(o => o.id === m[1]);
    return o ? send(res, 200, o) : send(res, 404, { error: 'not found' });
  }

  // simple store-side board
  if (p === '/api/admin/orders' && req.method === 'GET') return send(res, 200, orders);
  const s = p.match(/^\/api\/admin\/orders\/([\w-]+)\/status$/);
  if (s && req.method === 'POST') {
    const o = orders.find(o => o.id === s[1]);
    if (!o) return send(res, 404, { error: 'not found' });
    const body = await readJson(req).catch(() => ({}));
    if (['paid', 'ready', 'done'].includes(body.status)) o.status = body.status;
    return send(res, 200, o);
  }

  return send(res, 404, { error: 'not found' });
}

http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  try {
    if (url.pathname.startsWith('/api/')) return await api(req, res, url);
    if (url.pathname === '/health') return send(res, 200, { ok: true });
    let file = path.normalize(path.join(PUBLIC, decodeURIComponent(url.pathname)));
    if (!file.startsWith(PUBLIC)) return send(res, 403, 'forbidden', 'text/plain');
    if (url.pathname === '/' || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      file = url.pathname.startsWith('/admin') ? path.join(PUBLIC, 'admin.html') : path.join(PUBLIC, 'index.html');
    }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    fs.createReadStream(file).pipe(res);
  } catch (e) {
    console.error(e);
    send(res, 500, { error: 'server error' });
  }
}).listen(PORT, () => console.log(`HVM running on :${PORT}`));
