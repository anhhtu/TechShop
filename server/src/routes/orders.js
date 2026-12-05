const router = require('express').Router();
const prisma = require('../prisma');
const { auth, admin } = require('../middleware/auth');

// Khách đặt hàng: items = [{ productId, quantity }]
router.post('/', auth, async (req, res) => {
  const { items, receiver, phone, address } = req.body;
  if (!Array.isArray(items) || !items.length || !receiver || !phone || !address)
    return res.status(400).json({ message: 'Thiếu thông tin đặt hàng' });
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
        data: { userId: req.user.id, receiver, phone, address, total, items: { create: orderItems } },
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

// Quản trị
router.get('/', auth, admin, async (_req, res) => {
  const orders = await prisma.order.findMany({
    orderBy: { createdAt: 'desc' },
    include: { user: { select: { name: true, email: true } }, items: { include: { product: true } } },
  });
  res.json(orders);
});

router.patch('/:id/status', auth, admin, async (req, res) => {
  const order = await prisma.order.update({
    where: { id: Number(req.params.id) },
    data: { status: req.body.status },
  });
  res.json(order);
});

module.exports = router;