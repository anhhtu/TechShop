const norm = (s) =>
  String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const hasWord = (n, w) => new RegExp(`(^|[^a-z0-9])${esc(w)}($|[^a-z0-9])`).test(n);

// Thứ tự quan trọng: loại cụ thể xét trước, điện thoại xét sau cùng vì "galaxy" xuất hiện ở nhiều loại
const CATEGORY_RULES = [
  ['tai-nghe', /tai nghe|airpods|headphone|earphone|buds/],
  ['loa', /(^|[^a-z])loa([^a-z]|$)|speaker|soundbar/],
  ['dong-ho-thong-minh', /dong ho|smartwatch|apple watch|galaxy watch|vong tay|smart band/],
  ['may-tinh-bang', /may tinh bang|tablet|ipad|(^|[^a-z])tab([^a-z]|$)/],
  ['man-hinh', /man hinh|monitor/],
  ['phu-kien', /chuot|ban phim|(^|[^a-z])sac([^a-z]|$)|o cung|(^|[^a-z])ssd([^a-z]|$)|pin du phong|usb|(^|[^a-z])hub([^a-z]|$)|phu kien|keyboard/],
  ['laptop', /laptop|macbook|may tinh xach tay|notebook/],
  ['dien-thoai', /dien thoai|smartphone|iphone|galaxy|redmi|(^|[^a-z])dt([^a-z]|$)/],
];
const PRODUCT_WORDS = ['iphone', 'ipad', 'macbook', 'airpods', 'galaxy', 'redmi', 'keychron'];

const findCategory = (n, cats = []) =>
  (CATEGORY_RULES.find(([, re]) => re.test(n)) || [])[0]
  || (cats.find((c) => n.includes(norm(c.name))) || {}).slug
  || null;

function findKeyword(n, brands) {
  for (const b of brands) if (hasWord(n, norm(b))) return b;
  return PRODUCT_WORDS.find((w) => hasWord(n, w)) || null;
}

const UNIT = '(trieu|tr|cu|nghin|ngan|k)';
function toVnd(num, unit) {
  const v = parseFloat(String(num).replace(',', '.'));
  return /^(trieu|tr|cu)$/.test(unit) ? Math.round(v * 1e6) : Math.round(v * 1e3);
}

// "dưới 10 triệu", "từ 15 triệu", "15-20 triệu", "khoảng 20 triệu", "500k"
function parsePrice(n) {
  const range = n.match(new RegExp(`(\\d+(?:[.,]\\d+)?)\\s*(?:-|den|toi)\\s*(\\d+(?:[.,]\\d+)?)\\s*${UNIT}\\b`));
  if (range) {
    const a = toVnd(range[1], range[3]);
    const b = toVnd(range[2], range[3]);
    return { minPrice: Math.min(a, b), maxPrice: Math.max(a, b) };
  }
  const found = [...n.matchAll(new RegExp(`(\\d+(?:[.,]\\d+)?)\\s*${UNIT}\\b`, 'g'))]
    .filter((f) => !(f[2] === 'k' && parseFloat(f[1]) < 50)); // "4K" là độ phân giải, không phải giá
  if (!found.length) return {};
  if (found.length >= 2) {
    const a = toVnd(found[0][1], found[0][2]);
    const b = toVnd(found[1][1], found[1][2]);
    return { minPrice: Math.min(a, b), maxPrice: Math.max(a, b) };
  }
  const f = found[0];
  const amount = toVnd(f[1], f[2]);
  const before = n.slice(0, f.index);
  if (/(duoi|toi da|khong qua|nho hon|re hon)\s*$/.test(before)) return { maxPrice: amount };
  if (/(tren|tu|it nhat|lon hon)\s*$/.test(before)) return { minPrice: amount };
  return { minPrice: Math.round(amount * 0.7), maxPrice: Math.round(amount * 1.15) }; // "khoảng/tầm"
}

// ---- Tiêu chí kỹ thuật và nhu cầu: kích thước, độ phân giải, tần số quét, RAM/ổ cứng, chip, mục đích dùng ----
// [regex trên câu hỏi, nhãn hiển thị, regex trên dữ liệu sản phẩm]
const USE_RULES = [
  [/choi game|gaming|(^|[^a-z])game([^a-z]|$)/, 'chơi game', /choi game|gaming/],
  [/do hoa|thiet ke|dung video|edit video/, 'đồ họa', /do hoa|thiet ke|dung video|sang tao/],
  [/lap trinh|cntt|cong nghe thong tin|developer|sinh vien it([^a-z]|$)|(^|[^a-z])dev([^a-z]|$)/, 'lập trình', /lap trinh/],
  [/van phong|doanh nhan/, 'văn phòng', /van phong|doanh nhan/],
  [/hoc tap|sinh vien|hoc sinh/, 'học tập', /hoc tap|sinh vien|hoc sinh/],
  [/chong on|(^|[^a-z])anc([^a-z]|$)/, 'chống ồn', /chong on chu dong/],
  [/chong nuoc|ip67|ipx7/, 'chống nước', /ip67|ipx7|chong nuoc/],
  [/the thao|chay bo/, 'thể thao', /the thao|chay bo/],
  [/(^|[^a-z])gps([^a-z]|$)/, 'GPS', /gps/],
  [/oled|amoled/, 'OLED', /oled/],
  [/(^|[^a-z])5g([^a-z]|$)/, '5G', /5g/],
];

function extractTerms(n) {
  const terms = [];
  const add = (label, weight, test) => terms.push({ label, weight, test });

  // Kích thước màn hình: "27 inch", 15.6"
  const size = n.match(/(\d{1,2}(?:[.,]\d)?)\s*(?:inch|")/);
  if (size) {
    const num = size[1].replace(',', '.');
    const re = new RegExp(`(^|[^0-9.])${esc(num)}(\\.\\d)?\\s*inch`);
    add(`${num} inch`, 2, (text) => re.test(text));
  }

  // Độ phân giải
  const res = n.match(/(^|[^a-z0-9])(4k|uhd|2k|qhd|full hd|fhd)([^a-z0-9]|$)/);
  if (res) {
    const k = res[2];
    if (k === '4k' || k === 'uhd') add('4K', 2, (t) => /(^|[^a-z0-9])(4k|uhd)([^a-z0-9]|$)/.test(t));
    else if (k === '2k' || k === 'qhd') add('2K', 2, (t) => /(^|[^a-z0-9])(2k|qhd)([^a-z0-9]|$)/.test(t));
    else add('Full HD', 2, (t) => /full hd|fhd/.test(t));
  }

  // Tần số quét: "144Hz"
  const hz = n.match(/(\d{2,3})\s*hz/);
  if (hz) {
    const re = new RegExp(`(^|[^0-9])${hz[1]}\\s*hz`);
    add(`${hz[1]}Hz`, 2, (t) => re.test(t));
  }

  // RAM / ổ cứng: "16GB", "1TB"
  for (const m of n.matchAll(/(\d{1,4})\s*(gb|tb)\b/g)) {
    const re = new RegExp(`(^|[^0-9])${m[1]}\\s*${m[2]}`);
    add(`${m[1]}${m[2].toUpperCase()}`, 1, (t) => re.test(t));
  }

  // Chip / card đồ họa: RTX 4060, Ryzen 5, i5, M2
  for (const m of n.matchAll(/(rtx|gtx)\s*(\d{4})|ryzen\s*([3579])|(^|[^a-z0-9])(i[3579]|m[1-4])(?![a-z0-9])/g)) {
    const token = m[1] ? m[1] + m[2] : m[3] ? `ryzen${m[3]}` : m[5];
    add(token.toUpperCase(), 2, (_t, compact) => compact.includes(token));
  }

  // Nhu cầu sử dụng và tính năng
  for (const [qre, label, pre] of USE_RULES) if (qre.test(n)) add(label, 1, (t) => pre.test(t));
  return terms;
}

function parseMessage(message, history = [], brands = [], categories = []) {
  const n = norm(message);
  const out = { intent: 'other', category: null, keyword: null, minPrice: null, maxPrice: null, promo: false, orderId: null, terms: [] };

  // Tra cứu đơn hàng
  const om = n.match(/don(?:\s*hang)?\s*(?:so|ma)?\s*#?\s*(\d+)/);
  if (om || /(don hang|van don|trang thai don|tra cuu don)/.test(n)) {
    out.intent = 'order_status';
    out.orderId = om ? Number(om[1]) : null;
    return out;
  }

  out.category = findCategory(n, categories);
  out.keyword = findKeyword(n, brands);
  const price = parsePrice(n);
  out.minPrice = price.minPrice ?? null;
  out.maxPrice = price.maxPrice ?? null;
  out.promo = /khuyen mai|giam gia|(^|[^a-z])sale([^a-z]|$)|uu dai/.test(n);
  const hasPrice = out.minPrice !== null || out.maxPrice !== null;

  // Câu hỏi nối tiếp ("còn loại dưới 10 triệu?") -> lấy danh mục/hãng từ câu trước của khách
  if (!out.category && !out.keyword && hasPrice) {
    for (const prev of history.filter((h) => h.role === 'user').map((h) => norm(h.text)).reverse()) {
      const cat = findCategory(prev, categories);
      const kw = findKeyword(prev, brands);
      if (cat || kw) { out.category = cat; out.keyword = kw; break; }
    }
  }

  out.terms = extractTerms(n);
  if (out.category || out.keyword || hasPrice || out.promo || out.terms.length) out.intent = 'search_products';
  else if (/bao hanh|doi tra|hoan tien|van chuyen|giao hang|(^|[^a-z])ship([^a-z]|$)|thanh toan|tra gop|chinh sach/.test(n))
    out.intent = 'policy';
  return out;
}

module.exports = { parseMessage, norm };