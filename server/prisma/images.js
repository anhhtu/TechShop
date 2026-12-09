const fs = require('fs');
const path = require('path');

const IMG_DIR = path.join(__dirname, '..', 'public', 'images', 'products');

// Biểu tượng vẽ trong khung 200x200
const ICONS = {
  laptop: '<rect x="30" y="45" width="140" height="95" rx="8"/><path d="M12 150h176l-12 14H24z"/>',
  phone: '<rect x="62" y="20" width="76" height="160" rx="14"/><path d="M88 36h24"/><circle cx="100" cy="164" r="4"/>',
  tablet: '<rect x="35" y="25" width="130" height="150" rx="14"/><circle cx="100" cy="160" r="4"/>',
  headphones: '<path d="M35 120v-20a65 65 0 0 1 130 0v20"/><rect x="25" y="110" width="30" height="55" rx="12"/><rect x="145" y="110" width="30" height="55" rx="12"/>',
  watch: '<rect x="62" y="55" width="76" height="90" rx="20"/><path d="M78 55l6-35h32l6 35M78 145l6 35h32l6-35"/><path d="M100 82v18l12 8"/>',
  speaker: '<rect x="55" y="30" width="90" height="140" rx="22"/><circle cx="100" cy="115" r="28"/><circle cx="100" cy="115" r="9"/><circle cx="100" cy="62" r="7"/>',
  monitor: '<rect x="20" y="35" width="160" height="105" rx="8"/><path d="M100 140v28M65 168h70"/>',
  mouse: '<rect x="65" y="25" width="70" height="120" rx="35"/><path d="M100 25v45M65 70h70"/>',
  keyboard: '<rect x="15" y="60" width="170" height="85" rx="10"/><path d="M35 82h10M60 82h10M85 82h10M110 82h10M135 82h10M160 82h10M35 102h10M60 102h10M85 102h10M110 102h10M135 102h10M160 102h10M55 125h90"/>',
  charger: '<rect x="40" y="55" width="110" height="90" rx="12"/><rect x="150" y="85" width="16" height="30" rx="4"/><path d="M95 75l-14 28h20l-12 28"/>',
  drive: '<rect x="40" y="45" width="120" height="110" rx="16"/><circle cx="100" cy="95" r="24"/><circle cx="100" cy="95" r="4"/><path d="M60 135h40"/>',
};

function iconFor(cat, name) {
  const n = name.toLowerCase();
  if (cat === 'phu-kien') {
    if (n.includes('chuột')) return 'mouse';
    if (n.includes('bàn phím')) return 'keyboard';
    if (/sạc|pin|cáp/.test(n)) return 'charger';
    return 'drive';
  }
  return {
    laptop: 'laptop', 'dien-thoai': 'phone', 'may-tinh-bang': 'tablet', 'tai-nghe': 'headphones',
    'dong-ho-thong-minh': 'watch', loa: 'speaker', 'man-hinh': 'monitor',
  }[cat] || 'drive';
}

const hue = (s) => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) % 360, 7);
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

function wrap(text, max = 24, maxLines = 3) {
  const lines = [];
  let cur = '';
  for (const w of text.split(' ')) {
    if ((cur + ' ' + w).trim().length > max) { lines.push(cur); cur = w; }
    else cur = (cur + ' ' + w).trim();
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    lines.length = maxLines;
    lines[maxLines - 1] += '…';
  }
  return lines;
}

function makeSvg({ name, brand, cat }) {
  const h = hue(brand);
  const dark = `hsl(${h},45%,32%)`;
  const lines = wrap(name);
  const text = lines.map((l, i) =>
    `<text x="300" y="${470 + i * 38}" text-anchor="middle" font-family="Helvetica, Arial, sans-serif" font-size="30" font-weight="600" fill="#1f2937">${esc(l)}</text>`).join('');
  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 600" width="600" height="600">
<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${h},70%,96%)"/><stop offset="1" stop-color="hsl(${h},60%,84%)"/></linearGradient></defs>
<rect width="600" height="600" fill="url(#g)"/>
<circle cx="300" cy="250" r="190" fill="#ffffff" fill-opacity="0.55"/>
<g transform="translate(150 100) scale(1.5)" fill="none" stroke="${dark}" stroke-width="7" stroke-linecap="round" stroke-linejoin="round">${ICONS[iconFor(cat, name)]}</g>
<text x="32" y="56" font-family="Helvetica, Arial, sans-serif" font-size="26" font-weight="700" letter-spacing="2" fill="${dark}">${esc(brand.toUpperCase())}</text>
${text}
</svg>`;
}

// Nếu có sẵn ảnh thật <slug>.jpg|png|webp trong thư mục thì dùng ảnh thật, không thì vẽ ảnh minh họa
function makeImage({ slug, name, brand, cat }) {
  fs.mkdirSync(IMG_DIR, { recursive: true });
  const real = ['jpg', 'jpeg', 'png', 'webp'].find((e) => fs.existsSync(path.join(IMG_DIR, `${slug}.${e}`)));
  if (real) return `/api/images/products/${slug}.${real}`;
  fs.writeFileSync(path.join(IMG_DIR, `${slug}.svg`), makeSvg({ name, brand, cat }));
  return `/api/images/products/${slug}.svg`;
}

module.exports = { makeImage };