const router = require('express').Router();
const prisma = require('../prisma');
const { optionalAuth } = require('../middleware/auth');
const { generate } = require('../services/llm');
const { parseMessage, norm } = require('../services/nlu');

const POLICY = `- Bảo hành chính hãng 12 tháng cho hầu hết sản phẩm.
- Đổi trả trong 7 ngày nếu lỗi do nhà sản xuất.
- Miễn phí vận chuyển cho đơn từ 500.000đ, giao hàng trong 1-3 ngày.
- Thanh toán: nhận hàng trả tiền (COD) hoặc chuyển khoản QR.`;

const ANSWER_SYSTEM = `Bạn là trợ lý tư vấn của cửa hàng công nghệ TechShop.
- Chỉ dùng thông tin trong mục DỮ LIỆU và CHÍNH SÁCH, tuyệt đối không bịa sản phẩm, giá hay thông số.
- Trả lời bằng tiếng Việt, thân thiện, ngắn gọn (tối đa khoảng 120 từ); giá viết dạng 19.990.000đ.
- Nếu có sản phẩm, nêu tối đa 3 sản phẩm phù hợp nhất(tạm thời phá bỏ giới hạn này nếu khách yêu cầu số lượng lớn hơn) và giải thích ngắn gọn vì sao phù hợp với nhu cầu của khách.
- Mỗi sản phẩm có trường khớpTiêuChí (các tiêu chí khách yêu cầu mà sản phẩm đáp ứng). Ưu tiên sản phẩm khớp nhiều tiêu chí nhất; nếu không sản phẩm nào khớp đủ, nói rõ tiêu chí nào chưa đáp ứng.
- Chỉ nói "không có" khi DỮ LIỆU thật sự không có sản phẩm nào; nếu có sản phẩm khớp một phần thì vẫn giới thiệu.
- Cuối câu trả lời, thêm đúng một dòng riêng theo mẫu [[SP: id1, id2]] gồm id (trường id trong DỮ LIỆU) của các sản phẩm bạn đã nêu tên trong câu trả lời. Nếu không nêu sản phẩm nào thì viết [[SP:]]. Không giải thích dòng này.
- Nếu không có sản phẩm phù hợp, nói rõ và gợi ý khách thay đổi tiêu chí.
- Câu hỏi ngoài phạm vi cửa hàng: từ chối lịch sự và hướng khách về chủ đề mua sắm.`;

const STATUS_VI = {
  PENDING: 'chờ xác nhận', CONFIRMED: 'đã xác nhận', SHIPPING: 'đang giao',
  DELIVERED: 'đã giao', CANCELLED: 'đã hủy',
};
const money = (n) => new Intl.NumberFormat('vi-VN').format(n) + 'đ';
const toText = (history = []) =>
  history.slice(-6).map((h) => `${h.role === 'user' ? 'Khách' : 'Bot'}: ${h.text}`).join('\n');

// ---- Cache câu trả lời (khóa gồm cả dữ liệu DB nên sửa sản phẩm là tự làm mới) ----
const cache = new Map();
const TTL = 30 * 60 * 1000;
const cacheGet = (k) => {
  const e = cache.get(k);
  if (!e) return null;
  if (Date.now() - e.t > TTL) { cache.delete(k); return null; }
  return e.v;
};
const cacheSet = (k, v) => {
  if (cache.size > 200) cache.clear();
  cache.set(k, { v, t: Date.now() });
};

// ---- Danh sách hãng (để nhận diện tên hãng trong câu hỏi) ----
let brandCache = { t: 0, v: [] };
async function getBrands() {
  if (Date.now() - brandCache.t > 60000) {
    const rows = await prisma.product.findMany({ distinct: ['brand'], select: { brand: true } });
    brandCache = { t: Date.now(), v: rows.map((r) => r.brand) };
  }
  return brandCache.v;
}

function buildWhere(i) {
  const where = { stock: { gt: 0 } };
  if (i.category) where.category = { slug: i.category };
  if (i.promo) where.salePrice = { not: null };
  const range = {};
  if (i.minPrice) range.gte = i.minPrice;
  if (i.maxPrice) range.lte = i.maxPrice;
  // Lọc theo giá khách thực trả (giá khuyến mãi nếu có)
  if (Object.keys(range).length)
    where.AND = [{ OR: [{ salePrice: range }, { salePrice: null, price: range }] }];
  if (i.keyword) where.OR = [
    { name: { contains: i.keyword, mode: 'insensitive' } },
    { brand: { contains: i.keyword, mode: 'insensitive' } },
  ];
  return where;
}

// ---- Xếp hạng sản phẩm theo tiêu chí khách yêu cầu ----
const productText = (p) => norm(`${p.name} ${p.brand} ${Object.values(p.specs || {}).join(' ')}`);

// Khi khách hỏi chung chung: chọn k sản phẩm trải đều từ rẻ đến đắt
function pickSpread(sorted, k) {
  if (sorted.length <= k) return sorted;
  const idx = new Set(Array.from({ length: k }, (_, i) => Math.round((i * (sorted.length - 1)) / (k - 1))));
  return [...idx].map((i) => sorted[i]);
}

function rank(products, terms, k = 5) {
  if (!terms.length) return pickSpread(products, k).map((p) => ({ p, matched: [], score: 0 }));
  const scored = products.map((p) => {
    const text = productText(p);
    const compact = text.replace(/\s+/g, '');
    const hit = terms.filter((t) => t.test(text, compact));
    return { p, matched: hit.map((t) => t.label), score: hit.reduce((s, t) => s + t.weight, 0) };
  });
  const matched = scored.filter((s) => s.score > 0);
  const pool = matched.length ? matched : scored;
  const price = (p) => p.salePrice ?? p.price;
  return pool.sort((a, b) => b.score - a.score || price(a.p) - price(b.p)).slice(0, k);
}

// Tách thẻ [[SP: ...]] khỏi câu trả lời và chọn đúng các sản phẩm bot đã nhắc đến để hiện dạng thẻ
function finalize(reply, products, isFallback) {
  const tag = /\[\[\s*SP\s*:([^\]]*)\]\]/i;
  const m = reply.match(tag);
  const text = reply.replace(/\s*\[\[\s*SP\s*:[^\]]*\]\]\s*/gi, '').trim();
  let cards;
  if (isFallback) {
    cards = products.slice(0, 3); // câu trả lời dự phòng luôn liệt kê 3 sản phẩm đầu
  } else if (m) {
    const ids = [...new Set(m[1].split(',').map((s) => Number(s.trim())).filter(Boolean))];
    cards = ids.map((id) => products.find((p) => p.id === id)).filter(Boolean);
  } else {
    // Model quên gắn thẻ: đoán theo tên sản phẩm xuất hiện trong câu trả lời
    const n = norm(text);
    cards = products.filter((p) => n.includes(norm(p.name)));
    if (!cards.length) cards = products.slice(0, 3);
  }
  return { text, cards: cards.slice(0, 3) };
}

// Câu trả lời dự phòng khi Gemini không phản hồi (vẫn dùng dữ liệu thật)
function fallbackReply(intent, products) {
  if (intent.intent === 'search_products') {
    if (!products.length)
      return 'Hiện mình chưa tìm thấy sản phẩm phù hợp với tiêu chí này. Bạn thử đổi mức giá hoặc hãng khác nhé.';
    const lines = products.slice(0, 3).map((p) => `- ${p.name}: ${money(p.salePrice ?? p.price)}`);
    return `Mình gợi ý một số sản phẩm phù hợp:\n${lines.join('\n')}\nBấm vào thẻ bên dưới để xem chi tiết nhé.`;
  }
  if (intent.intent === 'policy') return `Chính sách của TechShop:\n${POLICY}`;
  return 'Mình là trợ lý tư vấn của TechShop. Bạn có thể hỏi về laptop, điện thoại, tai nghe, phụ kiện, màn hình hoặc chính sách bảo hành, giao hàng nhé!';
}

router.post('/', optionalAuth, async (req, res) => {
  const t0 = Date.now();
  try {
    const { message, history = [] } = req.body;
    if (!message || !message.trim()) return res.status(400).json({ message: 'Tin nhắn trống' });
    const ctx = toText(history);
    const categories = await prisma.category.findMany({ select: { name: true, slug: true } });
    const intent = parseMessage(message, history, await getBrands(), categories);

    let data = 'Không có dữ liệu.';
    let fallbackText = null;
    let products = [];

    if (intent.intent === 'search_products') {
      const candidates = await prisma.product.findMany({
        where: buildWhere(intent), orderBy: { price: 'asc' }, take: 300, include: { category: true },
      });
      const wanted = (intent.terms || []).map((t) => t.label);
      const ranked = rank(candidates, intent.terms || []);
      products = ranked.map((r) => r.p);
      data = ranked.length
        ? JSON.stringify({
            tiêuChíKháchYêuCầu: wanted,
            ghiChú: wanted.length && ranked[0].score === 0
              ? 'Không có sản phẩm nào khớp các tiêu chí kỹ thuật/nhu cầu này; danh sách chỉ khớp danh mục và giá.'
              : undefined,
            sảnPhẩm: ranked.map(({ p, matched }) => ({
              id: p.id, tên: p.name, hãng: p.brand, danhMục: p.category.name,
              giá: p.price, giáKhuyếnMãi: p.salePrice, tồnKho: p.stock,
              khớpTiêuChí: matched, thôngSố: p.specs,
            })),
          })
        : 'Không tìm thấy sản phẩm phù hợp tiêu chí.';
    } else if (intent.intent === 'order_status') {
      if (!req.user) {
        data = 'Khách chưa đăng nhập. Hãy yêu cầu khách đăng nhập để tra cứu đơn hàng.';
        fallbackText = 'Bạn vui lòng đăng nhập để mình tra cứu đơn hàng nhé.';
      } else {
        // Không nêu mã đơn thì lấy đơn mới nhất của khách
        const order = await prisma.order.findFirst({
          where: { userId: req.user.id, ...(intent.orderId && { id: intent.orderId }) },
          orderBy: { createdAt: 'desc' },
          include: { items: { include: { product: true } } },
        });
        if (order) {
          const pay = order.paymentStatus === 'PAID' ? 'đã thanh toán'
            : order.paymentMethod === 'COD' ? 'thanh toán khi nhận hàng' : 'chưa thanh toán';
          data = JSON.stringify({
            mãĐơn: order.id, trạngThái: STATUS_VI[order.status], thanhToán: pay, tổngTiền: order.total,
            sảnPhẩm: order.items.map((i) => `${i.product.name} x${i.quantity}`),
          });
          fallbackText = `Đơn hàng #${order.id} đang ở trạng thái "${STATUS_VI[order.status]}" (${pay}), tổng tiền ${money(order.total)}.`;
        } else {
          data = 'Không tìm thấy đơn hàng của khách.';
          fallbackText = 'Mình không tìm thấy đơn hàng này trong tài khoản của bạn. Bạn kiểm tra lại mã đơn giúp mình nhé.';
        }
      }
    }

    // Chỉ cache câu hỏi đầu tiên của phiên (chưa có ngữ cảnh) và không cache tra cứu đơn hàng
    const cacheKey = intent.intent !== 'order_status' && history.length <= 1 ? `${norm(message)}|${data}` : null;
    let reply = cacheKey ? cacheGet(cacheKey) : null;
    let source = 'cache';

    if (!reply) {
      try {
        const out = await generate(
          `CHÍNH SÁCH:\n${POLICY}\n\nDỮ LIỆU:\n${data}\n\nLịch sử:\n${ctx}\n\nKhách: ${message}`,
          ANSWER_SYSTEM,
        );
        reply = out.text;
        source = out.provider; // 'gemini' hoặc 'backup'
        if (cacheKey) cacheSet(cacheKey, reply);
      } catch (e) {
        console.error('[chat] Gemini lỗi, dùng câu trả lời dự phòng:', String(e.message).slice(0, 200));
        reply = fallbackText || fallbackReply(intent, products);
        source = 'fallback';
      }
    }

    console.log(`[chat] ${intent.intent} | ${source} | ${Date.now() - t0}ms | tiêu chí: ${(intent.terms || []).map((t) => t.label).join(', ') || '-'}`);
    const { text, cards } = finalize(reply, products, source === 'fallback');
    res.json({
      reply: text,
      products: cards.map(({ id, name, slug, price, salePrice, imageUrl }) =>
        ({ id, name, slug, price, salePrice, imageUrl })),
    });
  } catch (e) {
    console.error('Lỗi chatbot:', e);
    res.status(500).json({ message: 'Chatbot đang bận, vui lòng thử lại sau ít phút.' });
  }
});

module.exports = router;