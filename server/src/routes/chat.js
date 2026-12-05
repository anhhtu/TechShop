const router = require('express').Router();
const { GoogleGenAI } = require('@google/genai');
const prisma = require('../prisma');
const { optionalAuth } = require('../middleware/auth');

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
const MODEL = process.env.GEMINI_MODEL || 'gemini-3.6-flash';

const POLICY = `- Bảo hành chính hãng 12 tháng cho hầu hết sản phẩm.
- Đổi trả trong 7 ngày nếu lỗi do nhà sản xuất.
- Miễn phí vận chuyển cho đơn từ 500.000đ, giao hàng trong 1-3 ngày.
- Thanh toán: nhận hàng trả tiền (COD) hoặc chuyển khoản.`;

const INTENT_PROMPT = `Bạn là bộ phân tích tin nhắn của cửa hàng công nghệ TechShop.
Đọc tin nhắn của khách và trả về DUY NHẤT một JSON theo mẫu:
{"intent":"search_products"|"order_status"|"policy"|"other",
 "category":"laptop"|"dien-thoai"|"tai-nghe"|"phu-kien"|"man-hinh"|null,
 "keyword":string|null,"minPrice":number|null,"maxPrice":number|null,"orderId":number|null}
Quy tắc:
- Giá tính bằng VND ("20 triệu" = 20000000, "dưới 10 triệu" -> maxPrice 10000000).
- keyword chỉ là tên hãng hoặc dòng sản phẩm cụ thể (ví dụ "iPhone", "Sony"); nếu khách chỉ mô tả nhu cầu thì để null.
- Hỏi về bảo hành, đổi trả, giao hàng, thanh toán -> "policy".
- Hỏi về trạng thái đơn hàng -> "order_status" và lấy orderId nếu có.
- Các nội dung khác -> "other".`;

const ANSWER_SYSTEM = `Bạn là trợ lý tư vấn của cửa hàng công nghệ TechShop.
- Chỉ dùng thông tin trong mục DỮ LIỆU và CHÍNH SÁCH, tuyệt đối không bịa sản phẩm, giá hay thông số.
- Trả lời bằng tiếng Việt, thân thiện, ngắn gọn; giá viết dạng 19.990.000đ.
- Nếu có sản phẩm, nêu tối đa 3 sản phẩm phù hợp nhất và giải thích ngắn gọn vì sao phù hợp với nhu cầu của khách.
- Nếu không có sản phẩm phù hợp, nói rõ và gợi ý khách thay đổi tiêu chí.
- Câu hỏi ngoài phạm vi cửa hàng: từ chối lịch sự và hướng khách về chủ đề mua sắm.`;

const toText = (history = []) =>
  history.slice(-6).map((h) => `${h.role === 'user' ? 'Khách' : 'Bot'}: ${h.text}`).join('\n');

async function ask(prompt, system, json = false) {
  const r = await ai.models.generateContent({
    model: MODEL,
    contents: prompt,
    config: { systemInstruction: system, ...(json && { responseMimeType: 'application/json' }) },
  });
  return r.text;
}

function buildWhere(i) {
  const where = {};
  if (i.category) where.category = { slug: i.category };
  const price = {};
  if (i.minPrice) price.gte = Number(i.minPrice);
  if (i.maxPrice) price.lte = Number(i.maxPrice);
  if (Object.keys(price).length) where.price = price;
  if (i.keyword) where.OR = [
    { name: { contains: i.keyword, mode: 'insensitive' } },
    { brand: { contains: i.keyword, mode: 'insensitive' } },
  ];
  return where;
}

router.post('/', optionalAuth, async (req, res) => {
  try {
    const { message, history = [] } = req.body;
    if (!message || !message.trim()) return res.status(400).json({ message: 'Tin nhắn trống' });
    const ctx = toText(history);

    let intent = { intent: 'other' };
    try {
      const raw = await ask(`Lịch sử:\n${ctx}\n\nTin nhắn mới: ${message}`, INTENT_PROMPT, true);
      intent = JSON.parse(raw.replace(/```json|```/g, '').trim());
    } catch (e) {
      console.warn('Không phân tích được ý định:', e.message);
    }

    let data = 'Không có dữ liệu.';
    let products = [];

    if (intent.intent === 'search_products') {
      products = await prisma.product.findMany({
        where: buildWhere(intent), orderBy: { price: 'asc' }, take: 5, include: { category: true },
      });
      data = products.length
        ? JSON.stringify(products.map((p) => ({
            tên: p.name, hãng: p.brand, danhMục: p.category.name,
            giá: p.price, giáKhuyếnMãi: p.salePrice, tồnKho: p.stock, thôngSố: p.specs,
          })))
        : 'Không tìm thấy sản phẩm phù hợp tiêu chí.';
    } else if (intent.intent === 'order_status') {
      if (!req.user) {
        data = 'Khách chưa đăng nhập. Hãy yêu cầu khách đăng nhập để tra cứu đơn hàng.';
      } else {
        const order = intent.orderId
          ? await prisma.order.findFirst({
              where: { id: Number(intent.orderId), userId: req.user.id },
              include: { items: { include: { product: true } } },
            })
          : null;
        data = order
          ? JSON.stringify({
              mãĐơn: order.id, trạngThái: order.status, tổngTiền: order.total,
              sảnPhẩm: order.items.map((i) => `${i.product.name} x${i.quantity}`),
            })
          : 'Không tìm thấy đơn hàng này của khách, hoặc khách chưa nêu mã đơn.';
      }
    }

    const reply = await ask(
      `CHÍNH SÁCH:\n${POLICY}\n\nDỮ LIỆU:\n${data}\n\nLịch sử:\n${ctx}\n\nKhách: ${message}`,
      ANSWER_SYSTEM,
    );
    res.json({
      reply,
      products: products.map(({ id, name, slug, price, salePrice, imageUrl }) =>
        ({ id, name, slug, price, salePrice, imageUrl })),
    });
  } catch (e) {
    console.error('Lỗi chatbot:', e);
    res.status(500).json({ message: 'Chatbot đang bận, vui lòng thử lại sau ít phút.' });
  }
});

module.exports = router;