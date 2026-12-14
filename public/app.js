/* HVM — client app (vanilla JS, hash routing, KO/EN) */
(() => {
  const C = window.CATALOG;
  const $ = (s, el = document) => el.querySelector(s);
  const view = $('#view');
  const won = n => '₩' + Math.round(n).toLocaleString('ko-KR');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const P = Object.fromEntries(C.products.map(p => [p.id, p]));
  const K = Object.fromEntries(C.kits.map(k => [k.id, k]));
  const KIT = C.kits[0]; // the one "Today's Kit"

  // ---------- persistent state ----------
  const LS = {
    get: (k, d) => { try { return JSON.parse(localStorage.getItem('sy.' + k)) ?? d; } catch { return d; } },
    set: (k, v) => localStorage.setItem('sy.' + k, JSON.stringify(v)),
  };
  const state = {
    // drop cart lines whose product/kit no longer exists in the catalog
    cart: LS.get('cart', []).filter(it => (it.type === 'kit' ? K[it.id] : P[it.id])), // {type:'veg'|'kit', id, mode, qty}
    orders: LS.get('orders', []),     // order snapshots
    stamps: LS.get('stamps', 0),
    lang: LS.get('lang', 'ko'),       // 'ko' | 'en'
    cat: 'all', q: '',
    pickupDate: null, pickupTime: null,
    payment: 'card', ecoBag: true, useWelcome: true, useStamp: false, name: LS.get('name', ''),
    kitStock: {},
  };
  const saveCart = () => { LS.set('cart', state.cart); renderBadge(); };

  // ---------- language ----------
  const L = (ko, en) => (state.lang === 'en' ? en : ko);
  const nm = o => L(o.name, o.en);            // main name in the current language
  const alt = o => L(o.en, o.name);           // the other language, shown small
  const bundleLabel = p => L(p.bundle.label, p.bundle.en);
  const sets = n => L(`${n}세트`, `${n} set${n > 1 ? 's' : ''}`);
  const kitItemsText = (k, n) => k.items.slice(0, n || k.items.length).map(i => `${nm(P[i.id])} ${L(i.qty, i.qtyEn)}`);
  function applyLang() {
    document.documentElement.lang = state.lang;
    document.title = L('HVM — 캠퍼스 채소 마켓', 'HVM — Campus Veggie Market');
    document.querySelectorAll('[data-ko]').forEach(el => { el.textContent = L(el.dataset.ko, el.dataset.en); });
    $('.cart-btn').setAttribute('aria-label', L('장바구니', 'Cart'));
    const b = $('#langBtn');
    b.setAttribute('aria-label', L('English로 바꾸기', 'Switch to Korean'));
    b.querySelectorAll('span').forEach(s => s.classList.toggle('on', s.dataset.lang === state.lang));
    $('#storeStatus').innerHTML = storeStatus();
  }
  $('#langBtn').onclick = () => {
    state.lang = state.lang === 'ko' ? 'en' : 'ko';
    LS.set('lang', state.lang);
    applyLang(); route(true);
  };

  // ---------- time (KST) ----------
  function kstNow() {
    const parts = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }).formatToParts(new Date());
    const g = t => parts.find(p => p.type === t).value;
    return { date: `${g('year')}-${g('month')}-${g('day')}`, h: +g('hour') % 24, m: +g('minute') };
  }
  function addDays(dateStr, n) {
    const d = new Date(dateStr + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n);
    return d.toISOString().slice(0, 10);
  }
  const DOW = { ko: ['일', '월', '화', '수', '목', '금', '토'], en: ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] };
  // -> [relative label, m/d(dow), days from today]
  function dateLabel(dateStr) {
    const today = kstNow().date;
    const d = new Date(dateStr + 'T00:00:00Z');
    const md = `${d.getUTCMonth() + 1}/${d.getUTCDate()}(${DOW[state.lang][d.getUTCDay()]})`;
    if (dateStr === today) return [L('오늘', 'Today'), md, 0];
    if (dateStr === addDays(today, 1)) return [L('내일', 'Tomorrow'), md, 1];
    return [L('모레', 'In 2 days'), md, 2];
  }
  function slotsFor(dateStr) {
    const out = [];
    for (let h = C.store.open; h < C.store.close; h++) for (const m of [0, 30]) out.push(`${String(h).padStart(2, '0')}:${m ? '30' : '00'}`);
    const now = kstNow();
    return out.map(t => {
      const [h, m] = t.split(':').map(Number);
      const past = dateStr === now.date && h * 60 + m < now.h * 60 + now.m + 30; // 30 min to pack
      return { t, disabled: past };
    });
  }
  function defaultPickupDate() {
    const now = kstNow();
    return slotsFor(now.date).some(s => !s.disabled) ? now.date : addDays(now.date, 1);
  }
  function storeStatus() {
    const { h, m } = kstNow();
    const open = h >= C.store.open && h < C.store.close;
    const sale = h * 60 + m >= 19 * 60 + 45 && open;
    return open
      ? `<span class="dot"></span>${L(`영업 중 · ${C.store.close}:00까지`, `Open · until ${C.store.close}:00`)}${sale ? L(' · 🔥 타임세일', ' · 🔥 Time sale') : ''}`
      : `<span class="dot off"></span>${L(`준비 중 · 매일 0${C.store.open}:00 오픈`, `Closed · opens daily 0${C.store.open}:00`)}`;
  }

  // ---------- helpers ----------
  const imgTag = (p, cls = '') => `<img class="${cls}" src="${p.img}" alt="${esc(nm(p))}" loading="lazy" style="${p.filter ? `filter:${p.filter};` : ''}${p.small ? 'transform:scale(.8);' : ''}" onerror="this.replaceWith(Object.assign(document.createElement('div'),{textContent:'🥬',style:'font-size:48px'}))">`;
  const perGram = p => (p.p100 / 100).toFixed(1).replace(/\.0$/, '');
  const perGramText = p => L(`1g당 ${perGram(p)}원`, `₩${perGram(p)} per g`);
  const lineOf = it => it.type === 'kit' ? K[it.id].price * it.qty : C.linePrice(P[it.id], it.mode, it.qty);
  const qtyLabel = it => it.type === 'kit' ? sets(it.qty) : it.mode === 'g' ? `${it.qty}g` : `${it.qty}`;
  const subtotal = () => state.cart.reduce((s, it) => s + lineOf(it), 0);
  const cartCount = () => state.cart.length;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.hidden = false;
    clearTimeout(toast._t); toast._t = setTimeout(() => (t.hidden = true), 1800);
  }
  function renderBadge() {
    const b = $('#cartBadge'); const n = cartCount();
    b.textContent = n; b.hidden = !n;
  }
  async function loadKitStock(date) {
    try { state.kitStock[date] = await (await fetch('/api/kits/stock?date=' + date)).json(); }
    catch { state.kitStock[date] = Object.fromEntries(C.kits.map(k => [k.id, k.dailyStock])); }
  }
  // order lines come from the server in Korean — re-label from the catalog by id
  const lineName = l => { const o = l.type === 'kit' ? K[l.id] : P[l.id]; return o ? nm(o) : l.name; };
  const lineQty = l => l.type === 'kit' ? sets(l.qty) : l.mode === 'g' ? l.qty + 'g' : (P[l.id] ? bundleLabel(P[l.id]) : l.unit) + '×' + l.qty;
  const COUPON_EN = { '첫 주문 쿠폰': 'Welcome coupon', '스탬프 리워드': 'Stamp reward' };
  const couponName = c => L(c, COUPON_EN[c] || c);

  // ---------- views ----------
  function shopView() {
    const cats = C.categories.map(c => `<button class="chip ${state.cat === c.id ? 'on' : ''}" data-cat="${c.id}">${nm(c)}</button>`).join('');
    view.innerHTML = `
      <label class="search"><svg viewBox="0 0 24 24"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
        <input id="q" placeholder="${L('채소 이름으로 찾기 (예: 양파, cilantro)', 'Search vegetables (e.g. onion, 양파)')}" value="${esc(state.q)}" autocomplete="off"></label>
      <div class="banners">
        <a href="#/kits" class="banner g"><div><div class="eyebrow">${L('오늘의 키트 예약', "Reserve Today's Kit")}</div><h3>${L('오늘 들어온 채소<br>조금씩 한 봉지 ₩6,000', "A bit of today's<br>fresh veggies, ₩6,000")}</h3></div><div class="cta">${L('오늘 구성 보기 →', "See today's mix →")}</div><img src="${KIT.img}" alt=""></a>
        <div class="banner t"><div><div class="eyebrow">${L('첫 주문 혜택', 'First order')}</div><h3>${L(`앱 첫 주문<br>₩${C.rules.welcomeCoupon.toLocaleString()} 할인`, `₩${C.rules.welcomeCoupon.toLocaleString()} off your<br>first app order`)}</h3></div><div class="cta">${L('결제 시 자동 적용', 'Applied at checkout')}</div><img src="${P.tomato.img}" alt=""></div>
        <div class="banner s"><div><div class="eyebrow">${L(`매일 ${C.store.timeSale}`, `Daily at ${C.store.timeSale}`)}</div><h3>${L('마감 타임세일 &<br>남은 채소는 학식으로', 'Closing time sale &<br>leftovers go to the cafeteria')}</h3></div><div class="cta">${L('카카오톡 채널 알림', 'KakaoTalk channel alerts')}</div><img src="${P.carrot.img}" alt=""></div>
      </div>
      <div class="chips">${cats}</div>
      <div class="notice">${L(`🌱 오늘 ${C.store.arrival} 포항 농가·도매시장 입고 · 가격은 그날 시세에 따라 바뀔 수 있어요`, `🌱 Arrived today ${C.store.arrival} from Pohang farms & wholesale market · prices follow the daily market`)}</div>
      <div class="grid" id="grid"></div>
      <p class="foot">HVM · ${L(C.store.location, C.store.locationEn)}<br>${L(`매일 0${C.store.open}:00–${C.store.close}:00 · 반무인 셀프 계산 매장`, `Daily 0${C.store.open}:00–${C.store.close}:00 · semi-unmanned self-checkout store`)}</p>`;
    renderGrid();
    $('#q').addEventListener('input', e => { state.q = e.target.value; renderGrid(); });
    view.querySelectorAll('[data-cat]').forEach(b => b.onclick = () => { state.cat = b.dataset.cat; shopView(); });
  }
  function renderGrid() {
    const q = state.q.trim().toLowerCase();
    const list = C.products.filter(p => (state.cat === 'all' || p.cat === state.cat) && (!q || p.name.includes(q) || p.en.toLowerCase().includes(q)));
    $('#grid').innerHTML = list.length ? list.map(p => `
      <button class="pcard" data-id="${p.id}">
        <div class="thumb">${imgTag(p)}${p.origin.includes('포항') ? `<span class="tag">${L('포항산', 'Pohang')}</span>` : ''}<span class="add">+</span></div>
        <div class="body">
          <div class="nm">${nm(p)}</div><div class="en">${alt(p)}</div>
          <div class="price"><b>${won(p.p100)}</b><small>/100g</small></div>
          <div class="pg">${perGramText(p)}</div>
          <div class="bd">${bundleLabel(p)} (${L('약 ', '~')}${p.bundle.g}g) ${won(p.bundle.price)}</div>
        </div>
      </button>`).join('') : `<div class="empty" style="grid-column:1/-1">${L('찾는 채소가 없어요.<br>요청은 카카오톡 채널로 보내주세요!', "We couldn't find that.<br>Send requests to our KakaoTalk channel!")}</div>`;
    $('#grid').querySelectorAll('.pcard').forEach(b => b.onclick = () => openProduct(b.dataset.id));
  }

  // product sheet
  function openProduct(id) {
    const p = P[id];
    const s = { mode: 'g', g: Math.max(100, Math.round(p.bundle.g / 50) * 50), n: 1 };
    const sheet = $('#sheet');
    const draw = () => {
      const qty = s.mode === 'g' ? s.g : s.n;
      const price = C.linePrice(p, s.mode, qty);
      sheet.innerHTML = `
        <div class="grab"></div><button class="close" aria-label="${L('닫기', 'Close')}">✕</button>
        <div class="pd-hero">${imgTag(p)}</div>
        <div class="pd-name"><h2>${nm(p)}</h2><span>${alt(p)}</span></div>
        <div class="pd-meta"><span>📍 ${L(p.origin, p.originEn)}</span><span>🕢 ${L(`오늘 ${C.store.arrival} 입고`, `Arrived today ${C.store.arrival}`)}</span></div>
        <div class="unit-price">
          <div><small>${L('1g당', 'Per g')}</small><b>${L(perGram(p) + '원', '₩' + perGram(p))}</b></div>
          <div><small>${L('100g당', 'Per 100g')}</small><b>${won(p.p100)}</b></div>
        </div>
        <div class="seg">
          <button data-mode="g" class="${s.mode === 'g' ? 'on' : ''}">${L('그램(g)으로 담기', 'By weight (g)')}</button>
          <button data-mode="bundle" class="${s.mode === 'bundle' ? 'on' : ''}">${L('묶음·개로 담기', 'By piece / bundle')}</button>
        </div>
        ${s.mode === 'g' ? `
          <div class="qty-row"><div class="lbl">${L('원하는 무게', 'Weight')}<b>${s.g}g</b></div>
            <div class="stepper"><button data-d="-1" ${s.g <= C.rules.gramMin ? 'disabled' : ''}>−</button><span>${s.g}g</span><button data-d="1" ${s.g >= C.rules.gramMax ? 'disabled' : ''}>+</button></div></div>
          <div class="presets">${[100, 200, 300, 500, 1000].map(g => `<button data-g="${g}" class="${s.g === g ? 'on' : ''}">${g >= 1000 ? g / 1000 + 'kg' : g + 'g'}</button>`).join('')}</div>
          <p class="muted" style="margin:10px 0 0">${L('50g 단위 · 실제 무게와 ±10g 차이는 매장 저울 기준으로 맞춰 드려요', '50g steps · a ±10g difference is settled on the store scale')}</p>
        ` : `
          <div class="qty-row"><div class="lbl">${bundleLabel(p)} (${L('약 ', '~')}${p.bundle.g}g)<b>${won(p.bundle.price)}</b></div>
            <div class="stepper"><button data-d="-1" ${s.n <= 1 ? 'disabled' : ''}>−</button><span>${s.n}</span><button data-d="1" ${s.n >= 20 ? 'disabled' : ''}>+</button></div></div>
        `}
        <div class="tip">🧊 ${L('보관 팁', 'Storage tip')} · ${L(p.tip, p.tipEn)}</div>
        <div class="sheet-foot"><div class="sum"><small>${s.mode === 'g' ? s.g + 'g' : bundleLabel(p) + ' × ' + s.n}</small><b>${won(price)}</b></div>
          <button class="btn" id="addBtn">${L('장바구니 담기', 'Add to cart')}</button></div>`;
      sheet.querySelector('.close').onclick = closeSheet;
      sheet.querySelectorAll('[data-mode]').forEach(b => b.onclick = () => { s.mode = b.dataset.mode; draw(); });
      sheet.querySelectorAll('[data-g]').forEach(b => b.onclick = () => { s.g = +b.dataset.g; draw(); });
      sheet.querySelectorAll('[data-d]').forEach(b => b.onclick = () => {
        const d = +b.dataset.d;
        if (s.mode === 'g') s.g = Math.min(C.rules.gramMax, Math.max(C.rules.gramMin, s.g + d * C.rules.gramStep));
        else s.n = Math.min(20, Math.max(1, s.n + d));
        draw();
      });
      $('#addBtn').onclick = () => {
        addToCart({ type: 'veg', id: p.id, mode: s.mode, qty: s.mode === 'g' ? s.g : s.n });
        const q = s.mode === 'g' ? s.g + 'g' : bundleLabel(p) + '×' + s.n;
        closeSheet(); toast(L(`${p.name} ${q} 담았어요`, `Added ${p.en} ${q}`));
      };
    };
    draw(); openSheet();
  }
  function openSheet() { $('#sheet').hidden = false; $('#sheetBackdrop').hidden = false; document.body.style.overflow = 'hidden'; }
  function closeSheet() { $('#sheet').hidden = true; $('#sheetBackdrop').hidden = true; document.body.style.overflow = ''; }
  $('#sheetBackdrop').onclick = closeSheet;

  function addToCart(item) {
    const ex = state.cart.find(c => c.type === item.type && c.id === item.id && c.mode === item.mode);
    if (ex) {
      ex.qty += item.qty;
      if (item.type === 'veg' && item.mode === 'g') ex.qty = Math.min(C.rules.gramMax, ex.qty);
      else ex.qty = Math.min(item.type === 'kit' ? 5 : 20, ex.qty);
    } else state.cart.push(item);
    saveCart();
  }

  // Today's Kit — one kit, this page introduces what is in it
  async function kitsView() {
    if (!state.pickupDate) state.pickupDate = defaultPickupDate();
    const today = kstNow().date;
    const dates = [0, 1, 2].map(n => addDays(today, n)).filter(d => slotsFor(d).some(s => !s.disabled));
    if (!dates.includes(state.pickupDate)) state.pickupDate = dates[0];
    if (!state.kitStock[state.pickupDate]) await loadKitStock(state.pickupDate);
    const stock = state.kitStock[state.pickupDate];
    const k = KIT;
    const inCart = state.cart.filter(c => c.type === 'kit' && c.id === k.id).reduce((s, c) => s + c.qty, 0);
    const left = Math.max(0, (stock[k.id] ?? k.dailyStock) - inCart);
    const cls = left === 0 ? 'out' : left <= 5 ? 'low' : '';
    view.innerHTML = `
      <div class="hero-kit">
        <h2>${nm(k)}</h2>
        <p>${L('그날 아침 들어온 신선한 채소 몇 가지를 조금씩 골라 한 봉지에 담았어요. 구성은 입고 상황에 따라 매일 달라져요.', "A few of this morning's fresh vegetables, a little of each, packed in one bag. The mix changes every day with what arrives.")}</p>
        <div class="steps"><div><b>${L('① 구성 확인', '① Check the mix')}</b>${L(`오늘 ${k.items.length}종`, `${k.items.length} items today`)}</div><div><b>${L('② 예약', '② Reserve')}</b>${won(k.price)}${L(' / 세트', ' / set')}</div><div><b>${L('③ 픽업', '③ Pick up')}</b>${L('픽업 선반에서 코드 확인', 'Show your code at the shelf')}</div></div>
      </div>
      <div class="card">
        <h3>${L('오늘의 구성', "What's inside today")} <small>${L(`채소 ${k.items.length}종 · 아침 8시 포장`, `${k.items.length} vegetables · packed at 8 AM`)}</small></h3>
        <div class="kit-items">${k.items.map(i => { const p = P[i.id]; return `
          <div class="kit-item"><div class="im">${imgTag(p)}</div>
            <div><div class="nm">${nm(p)}</div><div class="sub">${L(i.qty, i.qtyEn)}</div></div></div>`; }).join('')}</div>
        <p class="muted" style="margin:12px 0 0">${L(`📍 오늘 ${C.store.arrival} 입고분 · 포항 농가·도매시장`, `📍 From today's ${C.store.arrival} delivery · Pohang farms & wholesale market`)}</p>
      </div>
      <div class="datepick">${dates.map(d => { const [a, b] = dateLabel(d); return `<button data-date="${d}" class="${d === state.pickupDate ? 'on' : ''}"><b>${a}</b>${b}</button>`; }).join('')}</div>
      <div class="kit-buy">
        <div class="ki"><img src="${k.img}" alt=""></div>
        <div class="info"><b>${won(k.price)}</b><span class="stock ${cls}">${left === 0 ? L('예약 마감', 'Sold out') : L(`남은 ${left}개`, `${left} left`)}</span></div>
        <button class="btn" id="kitBtn" ${left === 0 ? 'disabled' : ''}>${L('예약 담기', 'Reserve')}</button>
      </div>
      <p class="muted" style="margin-top:12px">${L(`※ 키트 가격은 고정이고, 구성 채소는 그날 입고에 따라 달라질 수 있어요. 픽업 시간이 지나도 당일 ${C.store.close}:00까지 보관해 드려요.`, `※ The price is fixed; the vegetables may change with the day's delivery. We keep your kit until ${C.store.close}:00 on the pickup day.`)}</p>`;
    view.querySelectorAll('[data-date]').forEach(b => b.onclick = () => { state.pickupDate = b.dataset.date; state.pickupTime = null; kitsView(); });
    $('#kitBtn').onclick = () => {
      addToCart({ type: 'kit', id: k.id, mode: 'set', qty: 1 });
      const [a] = dateLabel(state.pickupDate);
      toast(L(`${k.name} 담았어요 · ${a} 픽업`, `Added ${k.en} · pickup ${a.toLowerCase()}`)); kitsView();
    };
  }

  // cart
  function cartView() {
    if (!state.cart.length) {
      view.innerHTML = `<div class="empty"><img src="${P.carrot.img}" alt="">${L('장바구니가 비어 있어요', 'Your cart is empty')}<br><br><a class="btn sm" href="#/">${L('채소 보러 가기', 'Browse vegetables')}</a></div>`;
      return;
    }
    const sub = subtotal();
    const grams = state.cart.filter(c => c.type === 'veg').reduce((s, c) => s + (c.mode === 'g' ? c.qty : P[c.id].bundle.g * c.qty), 0);
    view.innerHTML = `
      <div class="section-title"><h2>${L('장바구니', 'Cart')} <span style="color:var(--green-700)">${state.cart.length}</span></h2><button class="x" id="clear">${L('전체 비우기', 'Clear all')}</button></div>
      <div class="list">${state.cart.map((it, i) => {
        const isKit = it.type === 'kit'; const o = isKit ? K[it.id] : P[it.id];
        const sub = isKit ? `${kitItemsText(o, 3).join(', ')} ${L('외', '+ more')}` : it.mode === 'g' ? `${it.qty}g · 100g ${won(o.p100)}` : `${bundleLabel(o)} (${L('약 ', '~')}${o.bundle.g}g) × ${it.qty}`;
        return `<div class="line">
          <div class="im ${isKit ? 'kitbg' : ''}">${isKit ? `<img src="${o.img}" alt="">` : imgTag(o)}</div>
          <div><div class="nm">${nm(o)}</div><div class="sub">${sub}</div><button class="x" data-rm="${i}">${L('삭제', 'Remove')}</button></div>
          <div class="r"><b>${won(lineOf(it))}</b>
            <div class="stepper"><button data-i="${i}" data-d="-1">−</button><span>${qtyLabel(it)}</span><button data-i="${i}" data-d="1">+</button></div></div>
        </div>`;
      }).join('')}</div>
      <div class="summary">
        <div class="r"><span>${L('상품 금액', 'Items')}</span><span>${won(sub)}</span></div>
        <div class="r"><span>${L('채소 무게 (키트 제외)', 'Vegetable weight (excl. kit)')}</span><span>${L('약 ', '~')}${grams.toLocaleString()}g</span></div>
        <div class="r"><span>${L('픽업 수수료', 'Pickup fee')}</span><span>${L('무료', 'Free')}</span></div>
        <div class="r total"><span>${L('예상 결제 금액', 'Estimated total')}</span><span>${won(sub)}</span></div>
      </div>
      <p class="muted" style="margin-top:12px">${L('🛍️ 앱으로 주문하면 포장해서 매장 픽업 선반에 올려 둬요. 쿠폰·스탬프는 다음 단계에서 적용돼요.', '🛍️ Order in the app and we pack it onto the pickup shelf. Coupons and stamps are applied in the next step.')}</p>
      <div class="sticky-cta"><a class="btn block" href="#/checkout">${L(`${won(sub)} 픽업 주문하기`, `Order for pickup · ${won(sub)}`)}</a></div>`;
    $('#clear').onclick = () => { if (confirm(L('장바구니를 비울까요?', 'Clear your cart?'))) { state.cart = []; saveCart(); cartView(); } };
    view.querySelectorAll('[data-rm]').forEach(b => b.onclick = () => { state.cart.splice(+b.dataset.rm, 1); saveCart(); cartView(); });
    view.querySelectorAll('[data-i]').forEach(b => b.onclick = () => {
      const it = state.cart[+b.dataset.i]; const d = +b.dataset.d;
      if (it.type === 'veg' && it.mode === 'g') it.qty += d * C.rules.gramStep; else it.qty += d;
      const min = it.type === 'veg' && it.mode === 'g' ? C.rules.gramMin : 1;
      const max = it.type === 'kit' ? 5 : it.mode === 'g' ? C.rules.gramMax : 20;
      if (it.qty < min) state.cart.splice(+b.dataset.i, 1); else it.qty = Math.min(max, it.qty);
      saveCart(); cartView();
    });
  }

  // checkout
  async function checkoutView() {
    if (!state.cart.length) { location.hash = '#/cart'; return; }
    if (!state.pickupDate) state.pickupDate = defaultPickupDate();
    const today = kstNow().date;
    const dates = [0, 1, 2].map(n => addDays(today, n)).filter(d => slotsFor(d).some(s => !s.disabled));
    if (!dates.includes(state.pickupDate)) state.pickupDate = dates[0];
    const slots = slotsFor(state.pickupDate);
    if (!state.pickupTime || slots.find(s => s.t === state.pickupTime)?.disabled) state.pickupTime = slots.find(s => !s.disabled).t;

    const sub = subtotal();
    const firstOrder = state.orders.length === 0;
    const canStamp = state.stamps >= C.rules.stampGoal;
    let disc = 0;
    if (firstOrder && state.useWelcome) disc += C.rules.welcomeCoupon;
    if (canStamp && state.useStamp) disc += C.rules.stampReward;
    disc = Math.min(disc, sub);
    const total = sub - disc;
    const pays = [
      { id: 'card', label: L('신용·체크카드', 'Credit / debit card'), icon: '<span class="pi" style="background:#eef1f6;color:#33405a">CARD</span>' },
      { id: 'kakao', label: L('카카오페이', 'Kakao Pay'), icon: '<span class="pi" style="background:#fee500;color:#191600">pay</span>' },
      { id: 'toss', label: L('토스페이', 'Toss Pay'), icon: '<span class="pi" style="background:#0064ff;color:#fff">toss</span>' },
    ];

    view.innerHTML = `
      <div class="section-title"><h2>${L('픽업 주문', 'Pickup order')}</h2><a href="#/cart">← ${L('장바구니', 'Cart')}</a></div>
      <div class="card">
        <h3>${L('픽업 시간', 'Pickup time')} <small>${L('매장', 'Store')} ${C.store.open}:00–${C.store.close}:00</small></h3>
        <div class="datepick" style="margin:0">${dates.map(d => { const [a, b] = dateLabel(d); return `<button data-date="${d}" class="${d === state.pickupDate ? 'on' : ''}"><b>${a}</b>${b}</button>`; }).join('')}</div>
        <div class="slots">${slots.map(s => `<button data-t="${s.t}" class="${s.t === state.pickupTime ? 'on' : ''}" ${s.disabled ? 'disabled' : ''}>${s.t}</button>`).join('')}</div>
      </div>
      <div class="card">
        <h3>${L('픽업하는 분', 'Who is picking up')}</h3>
        <div class="field"><label for="nm">${L('이름 또는 닉네임 (픽업 선반 이름표에 적혀요)', 'Name or nickname (written on the shelf tag)')}</label><input id="nm" maxlength="20" placeholder="${L('예: Amina', 'e.g. Amina')}" value="${esc(state.name)}"></div>
      </div>
      <div class="card">
        <h3>${L('혜택', 'Benefits')}</h3>
        ${firstOrder ? `<label class="check"><input type="checkbox" id="cw" ${state.useWelcome ? 'checked' : ''}><span>${L('첫 주문 쿠폰', 'Welcome coupon')} −${won(C.rules.welcomeCoupon)}<small>${L('앱 첫 주문 1회', 'Once, on your first app order')}</small></span></label>` : ''}
        ${canStamp ? `<label class="check"><input type="checkbox" id="cs" ${state.useStamp ? 'checked' : ''}><span>${L(`스탬프 ${C.rules.stampGoal}개 리워드`, `${C.rules.stampGoal}-stamp reward`)} −${won(C.rules.stampReward)}<small>${L(`사용하면 스탬프 ${C.rules.stampGoal}개 차감`, `Uses ${C.rules.stampGoal} stamps`)}</small></span></label>` : ''}
        <label class="check"><input type="checkbox" id="eco" ${state.ecoBag ? 'checked' : ''}><span>${L('장바구니 가져갈게요 🌿', "I'll bring my own bag 🌿")}<small>${L('에코 스탬프 +1 (비닐 대신 종이/개인 가방)', 'Eco stamp +1 (paper or your own bag instead of plastic)')}</small></span></label>
        <div class="muted" style="margin-top:6px">${L('내 스탬프', 'My stamps')} ${Math.min(state.stamps, C.rules.stampGoal)}/${C.rules.stampGoal} · ${L('주문마다 +1', '+1 per order')}</div>
      </div>
      <div class="card">
        <h3>${L('결제 수단', 'Payment')} <small>${L('데모 결제', 'Demo payment')}</small></h3>
        <div class="pay">${pays.map(p => `<button data-pay="${p.id}" class="${state.payment === p.id ? 'on' : ''}">${p.icon}${p.label}</button>`).join('')}</div>
      </div>
      <div class="summary">
        <div class="r"><span>${L(`상품 금액 (${state.cart.length}개 품목)`, `Items (${state.cart.length})`)}</span><span>${won(sub)}</span></div>
        ${disc ? `<div class="r disc"><span>${L('할인', 'Discount')}</span><span>−${won(disc)}</span></div>` : ''}
        <div class="r total"><span>${L('결제 금액', 'Total')}</span><span>${won(total)}</span></div>
      </div>
      <div class="sticky-cta"><button class="btn block" id="payBtn">${L(`${won(total)} 결제하기`, `Pay ${won(total)}`)}</button></div>
      <p class="demo-note">${L('MVP 데모입니다 · 실제 결제나 카드 정보 입력은 일어나지 않아요', 'This is an MVP demo · no real payment or card details are taken')}</p>`;

    view.querySelectorAll('[data-date]').forEach(b => b.onclick = () => { state.pickupDate = b.dataset.date; checkoutView(); });
    view.querySelectorAll('[data-t]').forEach(b => b.onclick = () => { state.pickupTime = b.dataset.t; checkoutView(); });
    view.querySelectorAll('[data-pay]').forEach(b => b.onclick = () => { state.payment = b.dataset.pay; checkoutView(); });
    $('#nm').oninput = e => { state.name = e.target.value; LS.set('name', state.name); };
    $('#cw') && ($('#cw').onchange = e => { state.useWelcome = e.target.checked; checkoutView(); });
    $('#cs') && ($('#cs').onchange = e => { state.useStamp = e.target.checked; checkoutView(); });
    $('#eco').onchange = e => { state.ecoBag = e.target.checked; };
    $('#payBtn').onclick = () => pay({ firstOrder, canStamp });
  }

  async function pay({ firstOrder, canStamp }) {
    if (!state.name.trim()) { toast(L('픽업할 이름을 적어 주세요', 'Please enter a pickup name')); $('#nm').focus(); return; }
    const brand = { card: [L('카드 결제', 'Card payment'), '#33405a', '#eef1f6'], kakao: [L('카카오페이', 'Kakao Pay'), '#191600', '#fee500'], toss: [L('토스페이', 'Toss Pay'), '#fff', '#0064ff'] }[state.payment];
    const ov = document.createElement('div'); ov.className = 'payflow';
    ov.innerHTML = `<div class="box"><span class="paybrand" style="color:${brand[1]};background:${brand[2]}">${brand[0]}</span>
      <div style="height:20px"></div><div class="spinner"></div><h3>${L('결제 승인 중…', 'Approving payment…')}</h3><p>${L('데모 결제라 실제로 청구되지 않아요', 'Demo payment — nothing is charged')}</p></div>`;
    document.body.appendChild(ov);
    const coupons = [];
    if (firstOrder && state.useWelcome) coupons.push('welcome');
    if (canStamp && state.useStamp) coupons.push('stamp');
    try {
      const [res] = await Promise.all([
        fetch('/api/orders', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({
          items: state.cart, pickup: { date: state.pickupDate, time: state.pickupTime }, customer: { name: state.name.trim() },
          payment: state.payment, ecoBag: state.ecoBag, coupons,
        }) }),
        new Promise(r => setTimeout(r, 1400)),
      ]);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || L('주문 실패', 'Order failed'));
      // stamps
      let st = state.stamps;
      if (coupons.includes('stamp')) st -= C.rules.stampGoal;
      st += 1 + (state.ecoBag ? 1 : 0);
      state.stamps = st; LS.set('stamps', st);
      state.orders.unshift(data); LS.set('orders', state.orders.slice(0, 30));
      state.cart = []; saveCart(); state.useStamp = false;
      delete state.kitStock[state.pickupDate];
      ov.querySelector('.box').innerHTML = `<div class="done-hero" style="padding:0"><div class="ok">✓</div><h3>${L('결제 완료', 'Payment complete')}</h3><p>${won(data.total)} · ${L('픽업 코드', 'Pickup code')} ${data.code}</p></div>`;
      setTimeout(() => { ov.remove(); location.hash = '#/order/' + data.id; }, 900);
    } catch (e) {
      ov.querySelector('.box').innerHTML = `<h3>${L('주문하지 못했어요', "We couldn't place your order")}</h3><p>${esc(e.message)}</p><div style="height:14px"></div><button class="btn sm">${L('확인', 'OK')}</button>`;
      ov.querySelector('button').onclick = () => { ov.remove(); };
    }
  }

  // fake QR (decorative) from pickup code
  function qrSvg(seed) {
    let x = [...String(seed)].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) >>> 0;
    const rnd = () => ((x = (x * 1103515245 + 12345) >>> 0) / 2 ** 32);
    const N = 21; let r = '';
    const corners = [[0, 0], [0, N - 7], [N - 7, 0]];
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const f = corners.find(([a, b]) => i >= a && i < a + 7 && j >= b && j < b + 7);
      let on;
      if (f) { const ii = i - f[0], jj = j - f[1]; on = ii === 0 || ii === 6 || jj === 0 || jj === 6 || (ii >= 2 && ii <= 4 && jj >= 2 && jj <= 4); }
      else if ((i < 8 && (j < 8 || j >= N - 8)) || (i >= N - 8 && j < 8)) on = false;
      else on = rnd() > 0.5;
      if (on) r += `<rect x="${j}" y="${i}" width="1" height="1"/>`;
    }
    return `<svg class="qr" viewBox="0 0 ${N} ${N}" fill="#1c261e" shape-rendering="crispEdges">${r}</svg>`;
  }

  const statusOf = s => ({
    paid: [L('결제 완료 · 포장 대기', 'Paid · waiting to pack'), 'paid'],
    ready: [L('픽업 준비 완료', 'Ready for pickup'), 'ready'],
    done: [L('픽업 완료', 'Picked up'), 'done'],
  }[s] || [L('결제 완료 · 포장 대기', 'Paid · waiting to pack'), 'paid']);
  const payNameOf = p => ({ card: L('카드', 'Card'), kakao: L('카카오페이', 'Kakao Pay'), toss: L('토스페이', 'Toss Pay') }[p] || p);

  async function orderView(id) {
    let o = state.orders.find(o => o.id === id);
    try { const r = await fetch('/api/orders/' + id); if (r.ok) { o = await r.json(); const i = state.orders.findIndex(x => x.id === id); if (i >= 0) { state.orders[i] = o; LS.set('orders', state.orders); } } } catch {}
    if (!o) { view.innerHTML = `<div class="empty">${L('주문을 찾을 수 없어요.', "We couldn't find that order.")}<br><br><a class="btn sm" href="#/orders">${L('주문 내역', 'Orders')}</a></div>`; return; }
    const [dl, md, far] = dateLabel(o.pickup.date);
    const st = statusOf(o.status);
    const when = `${far === 0 ? L('오늘', 'today') : md} ${o.pickup.time}`;
    view.innerHTML = `
      <div class="done-hero"><div class="ok">✓</div><h2>${L('주문이 접수됐어요', 'Order received')}</h2><p>${L(`${when}까지 픽업 선반에 준비해 둘게요`, `It will be on the pickup shelf by ${when}`)}</p></div>
      <div class="ticket">
        <div class="top"><div><small>${L('픽업 코드', 'Pickup code')}</small><div class="code">${o.code}</div><small>${L(`${esc(o.customer.name)} 님`, esc(o.customer.name))} · ${far === 2 ? md : dl} ${o.pickup.time}</small></div>${qrSvg(o.code)}</div>
        <div class="bot">
          <div class="r"><span>${L('상태', 'Status')}</span><span class="pill ${st[1]}">${st[0]}</span></div>
          ${o.lines.map(l => `<div class="r"><span>${esc(lineName(l))} · ${esc(lineQty(l))}</span><b>${won(l.price)}</b></div>`).join('')}
          ${o.discount ? `<div class="r" style="color:var(--tomato)"><span>${L('할인', 'Discount')} (${o.coupons.map(couponName).join(', ')})</span><span>−${won(o.discount)}</span></div>` : ''}
          <div class="r" style="border-top:1px solid var(--line);margin-top:6px;padding-top:10px"><span>${L('결제', 'Paid')} (${payNameOf(o.payment)}, ${L('데모', 'demo')})</span><b style="font-size:17px">${won(o.total)}</b></div>
        </div>
      </div>
      <div class="card"><h3>${L('스탬프 카드', 'Stamp card')} <small>${L(`${C.rules.stampGoal}개 모으면 ${won(C.rules.stampReward)} 할인`, `Collect ${C.rules.stampGoal} for ${won(C.rules.stampReward)} off`)}</small></h3>
        <div class="stamps">${Array.from({ length: C.rules.stampGoal }, (_, i) => `<span class="${i < Math.min(state.stamps, C.rules.stampGoal) ? 'on' : ''}">${i < state.stamps ? `<img src="${P.broccoli.img}" alt="">` : ''}</span>`).join('')}</div>
        <p class="muted" style="margin:10px 0 0">${L('픽업할 때 매장 셀프 계산대 옆 <b>픽업 선반</b>에서 이름표와 코드를 확인하세요.', 'At pickup, find your name tag and code on the <b>pickup shelf</b> next to the self-checkout.')}</p></div>
      <div style="display:flex;gap:8px;margin-top:16px"><button class="btn line block" id="refresh">${L('상태 새로고침', 'Refresh status')}</button><a class="btn ghost block" href="#/">${L('계속 장보기', 'Keep shopping')}</a></div>`;
    $('#refresh').onclick = () => orderView(id);
  }

  function ordersView() {
    view.innerHTML = `
      <div class="section-title"><h2>${L('주문 내역', 'Orders')}</h2><span>${L('스탬프', 'Stamps')} ${Math.min(state.stamps, C.rules.stampGoal)}/${C.rules.stampGoal}</span></div>
      ${state.orders.length ? `<div class="olist">${state.orders.map(o => {
        const st = statusOf(o.status); const [, md] = dateLabel(o.pickup.date);
        const more = o.lines.length > 3 ? L(` 외 ${o.lines.length - 3}`, ` +${o.lines.length - 3} more`) : '';
        return `<a class="o" href="#/order/${o.id}"><div class="t"><b>#${o.code} · ${won(o.total)}</b><span class="pill ${st[1]}">${st[0]}</span></div>
          <div class="d">${md} ${o.pickup.time} ${L('픽업', 'pickup')} · ${o.lines.map(l => esc(lineName(l))).slice(0, 3).join(', ')}${more}</div></a>`;
      }).join('')}</div>` : `<div class="empty"><img src="${P.onion.img}" alt="">${L('아직 주문이 없어요', 'No orders yet')}<br><br><a class="btn sm" href="#/">${L(`첫 주문하고 ${won(C.rules.welcomeCoupon)} 할인받기`, `Get ${won(C.rules.welcomeCoupon)} off your first order`)}</a></div>`}`;
  }

  // ---------- router ----------
  function route(keepScroll) {
    closeSheet();
    const h = location.hash.replace(/^#/, '') || '/';
    const [, a, b] = h.split('/');
    const tab = { '': 'shop', kits: 'kits', cart: 'cart', checkout: 'cart', orders: 'orders', order: 'orders' }[a || ''] || 'shop';
    document.querySelectorAll('.tabbar a').forEach(x => x.classList.toggle('on', x.dataset.tab === tab));
    if (keepScroll !== true) window.scrollTo(0, 0);
    if (a === 'kits') kitsView();
    else if (a === 'cart') cartView();
    else if (a === 'checkout') checkoutView();
    else if (a === 'orders') ordersView();
    else if (a === 'order' && b) orderView(b);
    else shopView();
  }
  window.addEventListener('hashchange', () => route());
  applyLang();
  setInterval(() => ($('#storeStatus').innerHTML = storeStatus()), 60000);
  renderBadge();
  route();
})();
