// HVM catalog — shared by the browser (window.CATALOG) and the server (require).
// Prices are MVP estimates: average ~₩1,000 per 100 g (business plan 6-3),
// Today's Kit ₩6,000 (Team Assumption Worksheet 1.4). Prices follow the daily market price.
(function (root) {
  const IMG = (folder, file) =>
    'https://cdn.jsdelivr.net/gh/microsoft/fluentui-emoji@main/assets/' +
    encodeURIComponent(folder) + '/3D/' + file + '_3d.png';

  const categories = [
    { id: 'all', name: '전체', en: 'All' },
    { id: 'leaf', name: '잎채소', en: 'Leafy' },
    { id: 'root', name: '뿌리채소', en: 'Root' },
    { id: 'fruit', name: '열매채소', en: 'Fruit veg' },
    { id: 'mushroom', name: '버섯', en: 'Mushroom' },
    { id: 'herb', name: '양념·허브', en: 'Herbs & spice' },
    { id: 'global', name: '글로벌 식재료', en: 'Global' },
  ];

  // p100 = price per 100 g (₩). bundle = sold as a pack/piece.
  // filter = CSS filter to recolour a shared illustration.
  const products = [
    { id: 'carrot', name: '당근', en: 'Carrot', cat: 'root', img: IMG('Carrot', 'carrot'), p100: 500, bundle: { label: '1개', g: 200, price: 1000 }, origin: '경북 포항 흥해', tip: '랩에 싸서 냉장 2주' },
    { id: 'potato', name: '감자', en: 'Potato', cat: 'root', img: IMG('Potato', 'potato'), p100: 450, bundle: { label: '1개', g: 180, price: 800 }, origin: '경북 포항 기계', tip: '서늘하고 어두운 곳 3주' },
    { id: 'sweetpotato', name: '고구마', en: 'Sweet potato', cat: 'root', img: IMG('Roasted sweet potato', 'roasted_sweet_potato'), p100: 600, bundle: { label: '1개', g: 200, price: 1200 }, origin: '경북 영천', tip: '상온 보관, 냉장 금지' },
    { id: 'onion', name: '양파', en: 'Onion', cat: 'root', img: IMG('Onion', 'onion'), p100: 350, bundle: { label: '1개', g: 250, price: 900 }, origin: '경북 포항 흥해', tip: '통풍되는 그늘 2주' },
    { id: 'radish', name: '무', en: 'Korean radish', cat: 'root', img: IMG('Carrot', 'carrot'), filter: 'grayscale(1) brightness(1.55) contrast(.9)', p100: 250, bundle: { label: '1/4토막', g: 400, price: 1000 }, origin: '경북 포항 기계', tip: '자른 면 랩 후 냉장 1주' },
    { id: 'ginger', name: '생강', en: 'Ginger', cat: 'herb', img: IMG('Ginger root', 'ginger_root'), p100: 1500, bundle: { label: '1톨', g: 50, price: 750 }, origin: '충남 서산', tip: '키친타월로 싸서 냉장' },
    { id: 'garlic', name: '깐마늘', en: 'Peeled garlic', cat: 'herb', img: IMG('Garlic', 'garlic'), p100: 1400, bundle: { label: '1봉', g: 100, price: 1400 }, origin: '경북 의성', tip: '밀폐 냉장 1주, 다져서 냉동 OK' },
    { id: 'greenonion', name: '대파', en: 'Green onion', cat: 'herb', img: IMG('Herb', 'herb'), filter: 'hue-rotate(-12deg) saturate(1.2)', p100: 500, bundle: { label: '1대', g: 150, price: 750 }, origin: '경북 포항 흥해', tip: '송송 썰어 냉동하면 한 달' },
    { id: 'chili', name: '청양고추', en: 'Cheongyang chili', cat: 'herb', img: IMG('Hot pepper', 'hot_pepper'), filter: 'hue-rotate(95deg) saturate(1.1)', p100: 1800, bundle: { label: '1줌(약 10개)', g: 50, price: 900 }, origin: '경북 영양', tip: '꼭지 떼고 냉동 보관 가능' },
    { id: 'redchili', name: '홍고추', en: 'Red chili', cat: 'herb', img: IMG('Hot pepper', 'hot_pepper'), p100: 2000, bundle: { label: '3개', g: 45, price: 900 }, origin: '경북 영양', tip: '냉장 1주' },
    { id: 'lettuce', name: '상추', en: 'Lettuce', cat: 'leaf', img: IMG('Leafy green', 'leafy_green'), p100: 1300, bundle: { label: '1줌', g: 100, price: 1300 }, origin: '경북 포항 연일', tip: '젖은 키친타월 + 밀폐용기' },
    { id: 'spinach', name: '시금치', en: 'Spinach', cat: 'leaf', img: IMG('Leafy green', 'leafy_green'), filter: 'hue-rotate(15deg) brightness(.85) saturate(1.3)', p100: 1100, bundle: { label: '1줌', g: 150, price: 1600 }, origin: '경북 포항 (포항초)', tip: '데쳐서 냉동하면 2주' },
    { id: 'perilla', name: '깻잎', en: 'Perilla leaves', cat: 'leaf', img: IMG('Leafy green', 'leafy_green'), filter: 'hue-rotate(-20deg) brightness(.9)', p100: 2500, bundle: { label: '1묶음(20장)', g: 30, price: 800 }, origin: '경북 포항 연일', tip: '물 묻히지 말고 냉장' },
    { id: 'bokchoy', name: '청경채', en: 'Bok choy', cat: 'leaf', img: IMG('Leafy green', 'leafy_green'), filter: 'brightness(1.12) saturate(.85)', p100: 900, bundle: { label: '3포기', g: 200, price: 1800 }, origin: '경북 경산', tip: '세워서 냉장 5일' },
    { id: 'napa', name: '알배추', en: 'Baby napa cabbage', cat: 'leaf', img: IMG('Leafy green', 'leafy_green'), filter: 'brightness(1.35) saturate(.55)', p100: 400, bundle: { label: '1/2통', g: 500, price: 2000 }, origin: '강원 평창', tip: '신문지로 싸서 냉장' },
    { id: 'cabbage', name: '양배추', en: 'Cabbage', cat: 'leaf', img: IMG('Leafy green', 'leafy_green'), filter: 'brightness(1.25) saturate(.7) hue-rotate(20deg)', p100: 300, bundle: { label: '1/4통', g: 500, price: 1500 }, origin: '제주', tip: '심지 제거 후 젖은 타월' },
    { id: 'sprout', name: '숙주', en: 'Mung bean sprouts', cat: 'leaf', img: IMG('Seedling', 'seedling'), p100: 500, bundle: { label: '1봉', g: 200, price: 1000 }, origin: '경북 경주', tip: '물에 담가 냉장, 2일 내' },
    { id: 'broccoli', name: '브로콜리', en: 'Broccoli', cat: 'fruit', img: IMG('Broccoli', 'broccoli'), p100: 900, bundle: { label: '1송이', g: 300, price: 2500 }, origin: '제주', tip: '데쳐서 소분 냉동' },
    { id: 'cucumber', name: '오이', en: 'Cucumber', cat: 'fruit', img: IMG('Cucumber', 'cucumber'), p100: 700, bundle: { label: '1개', g: 200, price: 1300 }, origin: '경북 상주', tip: '세워서 냉장 1주' },
    { id: 'zucchini', name: '애호박', en: 'Korean zucchini', cat: 'fruit', img: IMG('Cucumber', 'cucumber'), filter: 'brightness(1.3) saturate(.75)', p100: 600, bundle: { label: '1개', g: 300, price: 1700 }, origin: '경북 포항 흥해', tip: '랩 씌워 냉장 1주' },
    { id: 'eggplant', name: '가지', en: 'Eggplant', cat: 'fruit', img: IMG('Eggplant', 'eggplant'), p100: 700, bundle: { label: '1개', g: 150, price: 1000 }, origin: '경북 칠곡', tip: '상온 2일, 냉장 5일' },
    { id: 'tomato', name: '토마토', en: 'Tomato', cat: 'fruit', img: IMG('Tomato', 'tomato'), p100: 800, bundle: { label: '1개', g: 200, price: 1500 }, origin: '경북 포항 기계', tip: '꼭지 아래로 상온 후숙' },
    { id: 'cherrytomato', name: '방울토마토', en: 'Cherry tomato', cat: 'fruit', img: IMG('Tomato', 'tomato'), filter: 'saturate(1.25) hue-rotate(-5deg)', small: true, p100: 1200, bundle: { label: '1컵', g: 250, price: 2900 }, origin: '경북 포항 기계', tip: '씻지 말고 냉장' },
    { id: 'paprika', name: '파프리카', en: 'Paprika', cat: 'fruit', img: IMG('Bell pepper', 'bell_pepper'), filter: 'hue-rotate(-75deg) saturate(1.6)', p100: 1000, bundle: { label: '1개', g: 200, price: 1900 }, origin: '경남 진주', tip: '냉장 1주' },
    { id: 'pepper', name: '피망', en: 'Green bell pepper', cat: 'fruit', img: IMG('Bell pepper', 'bell_pepper'), p100: 900, bundle: { label: '2개', g: 200, price: 1700 }, origin: '경남 진주', tip: '냉장 1주' },
    { id: 'corn', name: '옥수수', en: 'Corn', cat: 'fruit', img: IMG('Ear of corn', 'ear_of_corn'), p100: 500, bundle: { label: '1개', g: 300, price: 1500 }, origin: '강원 홍천', tip: '삶아서 냉동 한 달' },
    { id: 'peapod', name: '깍지콩', en: 'Green beans', cat: 'fruit', img: IMG('Pea pod', 'pea_pod'), p100: 1500, bundle: { label: '1팩', g: 100, price: 1500 }, origin: '경북 경산', tip: '데쳐서 냉동 OK' },
    { id: 'shiitake', name: '표고버섯', en: 'Shiitake', cat: 'mushroom', img: IMG('Brown mushroom', 'brown_mushroom'), p100: 2000, bundle: { label: '1팩', g: 100, price: 2000 }, origin: '경북 청송', tip: '종이봉투에 냉장' },
    { id: 'kingoyster', name: '새송이버섯', en: 'King oyster mushroom', cat: 'mushroom', img: IMG('Brown mushroom', 'brown_mushroom'), filter: 'brightness(1.3) saturate(.6)', p100: 900, bundle: { label: '2개', g: 200, price: 1700 }, origin: '경북 경산', tip: '키친타월에 싸서 냉장' },
    { id: 'enoki', name: '팽이버섯', en: 'Enoki', cat: 'mushroom', img: IMG('Brown mushroom', 'brown_mushroom'), filter: 'grayscale(1) brightness(1.5)', p100: 600, bundle: { label: '1봉', g: 150, price: 900 }, origin: '경북 경산', tip: '개봉 전 냉장 1주' },
    { id: 'cilantro', name: '고수', en: 'Cilantro', cat: 'global', img: IMG('Herb', 'herb'), filter: 'saturate(1.3) brightness(1.05)', p100: 3000, bundle: { label: '1묶음', g: 50, price: 1500 }, origin: '경북 포항 흥해', tip: '물컵에 꽂아 냉장' },
    { id: 'basil', name: '바질', en: 'Basil', cat: 'global', img: IMG('Herb', 'herb'), filter: 'hue-rotate(-18deg) saturate(1.4) brightness(.92)', p100: 4500, bundle: { label: '1팩', g: 20, price: 900 }, origin: '경북 포항 (스마트팜)', tip: '상온 물꽂이, 냉장 금지' },
    { id: 'avocado', name: '아보카도', en: 'Avocado', cat: 'global', img: IMG('Avocado', 'avocado'), p100: 1100, bundle: { label: '1개', g: 170, price: 1800 }, origin: '수입 (멕시코)', tip: '상온 후숙 후 냉장' },
    { id: 'lemon', name: '레몬', en: 'Lemon', cat: 'global', img: IMG('Lemon', 'lemon'), p100: 1000, bundle: { label: '1개', g: 120, price: 1200 }, origin: '수입 (미국)', tip: '밀폐 냉장 2주' },
    { id: 'beans', name: '병아리콩(불린)', en: 'Chickpeas (soaked)', cat: 'global', img: IMG('Beans', 'beans'), filter: 'hue-rotate(15deg) brightness(1.3) saturate(.6)', p100: 800, bundle: { label: '1컵', g: 200, price: 1500 }, origin: '수입 (캐나다)', tip: '냉장 3일, 냉동 한 달' },
  ];

  // Today's Kit: ONE kit a day — a few of that morning's fresh vegetables, a little of each.
  // ₩6,000, packed at 8 AM, limited per day (first-come-first-served). items[].id -> products.
  const kits = [
    {
      id: 'kit-today', name: '오늘의 키트', en: "Today's Kit", img: IMG('Basket', 'basket'), price: 6000, dailyStock: 30,
      items: [
        { id: 'lettuce', qty: '1줌', qtyEn: '1 handful' },
        { id: 'cucumber', qty: '1개', qtyEn: '1 pc' },
        { id: 'carrot', qty: '1개', qtyEn: '1 pc' },
        { id: 'onion', qty: '1개', qtyEn: '1 pc' },
        { id: 'zucchini', qty: '1/2개', qtyEn: '1/2 pc' },
        { id: 'cherrytomato', qty: '10알', qtyEn: '10 pcs' },
      ],
    },
  ];

  // English text for the KO/EN toggle: id -> [bundle label, origin, storage tip]
  const EN = {
    carrot: ['1 pc', 'Heunghae, Pohang', 'Wrap and refrigerate, 2 weeks'],
    potato: ['1 pc', 'Gigye, Pohang', 'Cool dark place, 3 weeks'],
    sweetpotato: ['1 pc', 'Yeongcheon, Gyeongbuk', 'Room temperature, do not refrigerate'],
    onion: ['1 pc', 'Heunghae, Pohang', 'Airy shade, 2 weeks'],
    radish: ['1/4 piece', 'Gigye, Pohang', 'Wrap the cut side, refrigerate 1 week'],
    ginger: ['1 knob', 'Seosan, Chungnam', 'Wrap in paper towel, refrigerate'],
    garlic: ['1 bag', 'Uiseong, Gyeongbuk', 'Sealed in fridge 1 week, or mince and freeze'],
    greenonion: ['1 stalk', 'Heunghae, Pohang', 'Slice and freeze, keeps a month'],
    chili: ['1 handful (~10)', 'Yeongyang, Gyeongbuk', 'Remove stems, can be frozen'],
    redchili: ['3 pcs', 'Yeongyang, Gyeongbuk', 'Refrigerate 1 week'],
    lettuce: ['1 handful', 'Yeonil, Pohang', 'Damp paper towel + sealed container'],
    spinach: ['1 handful', 'Pohang (Pohang-cho)', 'Blanch and freeze, 2 weeks'],
    perilla: ['1 bunch (20 leaves)', 'Yeonil, Pohang', 'Keep dry, refrigerate'],
    bokchoy: ['3 heads', 'Gyeongsan, Gyeongbuk', 'Stand upright in fridge, 5 days'],
    napa: ['1/2 head', 'Pyeongchang, Gangwon', 'Wrap in newspaper, refrigerate'],
    cabbage: ['1/4 head', 'Jeju', 'Remove core, cover with damp towel'],
    sprout: ['1 bag', 'Gyeongju, Gyeongbuk', 'Keep in water in fridge, use in 2 days'],
    broccoli: ['1 head', 'Jeju', 'Blanch, portion and freeze'],
    cucumber: ['1 pc', 'Sangju, Gyeongbuk', 'Stand upright in fridge, 1 week'],
    zucchini: ['1 pc', 'Heunghae, Pohang', 'Wrap and refrigerate, 1 week'],
    eggplant: ['1 pc', 'Chilgok, Gyeongbuk', 'Room temp 2 days, fridge 5 days'],
    tomato: ['1 pc', 'Gigye, Pohang', 'Ripen stem-side down at room temp'],
    cherrytomato: ['1 cup', 'Gigye, Pohang', 'Refrigerate unwashed'],
    paprika: ['1 pc', 'Jinju, Gyeongnam', 'Refrigerate 1 week'],
    pepper: ['2 pcs', 'Jinju, Gyeongnam', 'Refrigerate 1 week'],
    corn: ['1 pc', 'Hongcheon, Gangwon', 'Boil and freeze, keeps a month'],
    peapod: ['1 pack', 'Gyeongsan, Gyeongbuk', 'Blanch and freeze'],
    shiitake: ['1 pack', 'Cheongsong, Gyeongbuk', 'Paper bag in fridge'],
    kingoyster: ['2 pcs', 'Gyeongsan, Gyeongbuk', 'Wrap in paper towel, refrigerate'],
    enoki: ['1 bag', 'Gyeongsan, Gyeongbuk', 'Unopened in fridge, 1 week'],
    cilantro: ['1 bunch', 'Heunghae, Pohang', 'Stand in a cup of water in fridge'],
    basil: ['1 pack', 'Pohang (smart farm)', 'Stems in water at room temp, do not refrigerate'],
    avocado: ['1 pc', 'Imported (Mexico)', 'Ripen at room temp, then refrigerate'],
    lemon: ['1 pc', 'Imported (USA)', 'Sealed in fridge, 2 weeks'],
    beans: ['1 cup', 'Imported (Canada)', 'Fridge 3 days, freezer 1 month'],
  };
  for (const p of products) {
    const e = EN[p.id] || [p.bundle.label, p.origin, p.tip];
    p.bundle.en = e[0]; p.originEn = e[1]; p.tipEn = e[2];
  }

  const store = {
    name: 'HVM',
    tagline: '기숙사 앞 3분, 오늘 들어온 채소를 필요한 만큼',
    open: 9, close: 20, // 09:00–20:00, Mon–Sun
    arrival: '07:30',
    timeSale: '19:45',
    location: '한동대학교 캠퍼스 (i-House · 교수 아파트 인근)',
    locationEn: 'Handong Global University campus (near i-House & faculty apartments)',
  };

  const rules = {
    gramStep: 50, gramMin: 50, gramMax: 2000,
    welcomeCoupon: 1000, // first order
    stampGoal: 5, stampReward: 2000,
  };

  // price of one cart line (₩, rounded to ₩10)
  function linePrice(product, mode, qty) {
    if (mode === 'bundle') return product.bundle.price * qty;
    return Math.round((product.p100 * qty) / 100 / 10) * 10;
  }

  const api = { categories, products, kits, store, rules, linePrice };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.CATALOG = api;
})(typeof window !== 'undefined' ? window : globalThis);
