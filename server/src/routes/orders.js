const router = require('express').Router();
const prisma = require('../prisma');
const { auth, admin } = require('../middleware/auth');

const STATUSES = ['PENDING', 'CONFIRMED', 'SHIPPING', 'DELIVERED', 'CANCELLED'];

// Khách đặt hàng: items = [{ productId, quantity }], paymentMethod = COD | BANK_QR
router.post('/', auth, async (req, res) => {
  const { items, receiver, phone, address, paymentMethod = 'COD' } = req.body;
  if (!Array.isArray(items) || !items.length || !receiver || !phone || !address)
    return res.status(400).json({ message: 'Thiếu thông tin đặt hàng' });
  if (!['COD', 'BANK_QR'].includes(paymentMethod))
    return res.status(400).json({ message: 'Phương thức thanh toán không hợp lệ' });
  try {
    const order = await prisma.$transaction(async (tx) => {
      let total = 0;
      const orderItems = [];
      for (const it of items) {
        const p = await tx.product.findUnique({ where: { id: Number(it.productId) } });
        if (!p) throw new Error('Sản phẩm không tồn tại');
        if (p.stock < it.quantity) throw new Error(`${p.name} không đủ hàng`);
        const price = p.salePrice ?? p.price;
        await tx.product.update({ where: { id: p.id }, data: { stock: { decrement: it.quantity } } });
        total += price * it.quantity;
        orderItems.push({ productId: p.id, price, quantity: it.quantity });
      }
      return tx.order.create({
        data: {
          userId: req.user.id, receiver, phone, address, total, paymentMethod,
          items: { create: orderItems },
        },
        include: { items: { include: { product: true } } },
      });
    });
    res.status(201).json(order);
  } catch (e) {
    res.status(400).json({ message: e.message });
  }
});

router.get('/me', auth, async (req, res) => {
  const orders = await prisma.order.findMany({
    where: { userId: req.user.id },
    orderBy: { createdAt: 'desc' },
    include: { items: { include: { product: true } } },
  });
  res.json(orders);
});

// Quản trị: xem tất cả đơn
router.get('/', auth, admin, async (_req, res) => {
  const orders = await prisma.order.findMany({
    orderBy: { createdAt: 'desc' },
    include: { user: { select: { name: true, email: true } }, items: { include: { product: true } } },
  });
  res.json(orders);
});

// Khách xem một đơn của mình (trang thanh toán dùng route này). Phải đặt SAU '/me'.
router.get('/:id', auth, async (req, res) => {
  const order = await prisma.order.findFirst({
    where: { id: Number(req.params.id), userId: req.user.id },
    include: { items: { include: { product: true } } },
  });
  if (!order) return res.status(404).json({ message: 'Không tìm thấy đơn hàng' });
  res.json(order);
});

// Thanh toán giả lập
router.post('/:id/pay', auth, async (req, res) => {
  const order = await prisma.order.findFirst({
    where: { id: Number(req.params.id), userId: req.user.id },
  });
  if (!order) return res.status(404).json({ message: 'Không tìm thấy đơn hàng' });
  if (order.paymentMethod !== 'BANK_QR')
    return res.status(400).json({ message: 'Đơn hàng này thanh toán khi nhận hàng' });
  if (order.status === 'CANCELLED') return res.status(400).json({ message: 'Đơn hàng đã bị hủy' });
  if (order.paymentStatus === 'PAID') return res.json(order);

  const updated = await prisma.order.update({
    where: { id: order.id },
    data: { paymentStatus: 'PAID', status: 'CONFIRMED' },
  });
  res.json(updated);
});

// Quản trị: đổi trạng thái đơn (giao thành công thì coi như đã thu tiền)
router.patch('/:id/status', auth, admin, async (req, res) => {
  const { status } = req.body;
  if (!STATUSES.includes(status)) return res.status(400).json({ message: 'Trạng thái không hợp lệ' });
  const current = await prisma.order.findUnique({ where: { id: Number(req.params.id) } });
  if (!current) return res.status(404).json({ message: 'Không tìm thấy đơn hàng' });

  const data = { status };
  if (status === 'DELIVERED') data.paymentStatus = 'PAID';
  res.json(await prisma.order.update({ where: { id: current.id }, data }));
});

module.exports = router;