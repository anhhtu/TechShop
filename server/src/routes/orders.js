const router = require('express').Router();
const prisma = require('../prisma');
const { auth, admin } = require('../middleware/auth');
const { norm } = require('../services/nlu');

const STATUSES = ['PENDING', 'CONFIRMED', 'SHIPPING', 'DELIVERED', 'CANCELLED'];
const LABEL = {
  PENDING: 'Chờ xác nhận', CONFIRMED: 'Đã xác nhận', SHIPPING: 'Đang giao',
  DELIVERED: 'Đã giao', CANCELLED: 'Đã hủy',
};
// Quy tắc chuyển trạng thái: chỉ đi tiếp theo quy trình, đơn đã giao hoặc đã hủy là trạng thái cuối
const NEXT = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['SHIPPING', 'CANCELLED'],
  SHIPPING: ['DELIVERED', 'CANCELLED'],
  DELIVERED: [],
  CANCELLED: [],
};
const ORDER_BY = {
  newest: { createdAt: 'desc' }, oldest: { createdAt: 'asc' },
  total_desc: { total: 'desc' }, total_asc: { total: 'asc' },
};
const itemInclude = {
  user: { select: { name: true, email: true } },
  items: { include: { product: { select: { id: true, name: true, slug: true, imageUrl: true } } } },
};
const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');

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

// Quản trị: danh sách đơn có tìm kiếm, lọc, phân trang
// GET /api/orders?q=&status=&payment=&from=&to=&sort=&page=&limit=
router.get('/', auth, admin, async (req, res) => {
  const { q = '', status, payment, from, to, sort = 'newest', page = 1, limit = 10 } = req.query;

  // base: điều kiện chung, không gồm trạng thái (dùng để đếm số đơn theo từng trạng thái)
  const base = {};
  const search = String(q).trim().replace(/^#/, '');
  if (search) {
    const or = [];
    if (/^\d{1,9}$/.test(search)) or.push({ id: Number(search) }); // theo mã đơn
    // Theo tên sản phẩm, không phân biệt hoa thường và dấu
    const key = norm(search);
    const products = await prisma.product.findMany({ select: { id: true, name: true } });
    const ids = products.filter((p) => norm(p.name).includes(key)).map((p) => p.id);
    if (ids.length) or.push({ items: { some: { productId: { in: ids } } } });
    base.OR = or.length ? or : [{ id: -1 }]; // không khớp gì thì trả về rỗng
  }
  if (payment === 'PAID' || payment === 'UNPAID') base.paymentStatus = payment;
  if (isDate(from) || isDate(to)) {
    const range = {};
    const start = isDate(from) ? new Date(`${from}T00:00:00+07:00`) : null;
    const end = isDate(to) ? new Date(`${to}T23:59:59.999+07:00`) : null;
    if (start && !isNaN(start)) range.gte = start;
    if (end && !isNaN(end)) range.lte = end;
    if (Object.keys(range).length) base.createdAt = range;
  }
  const where = STATUSES.includes(status) ? { ...base, status } : base;

  const take = Math.min(Number(limit) || 10, 50);
  const pageNo = Math.max(Number(page) || 1, 1);

  const [items, total, grouped] = await Promise.all([
    prisma.order.findMany({
      where, orderBy: ORDER_BY[sort] || ORDER_BY.newest,
      take, skip: (pageNo - 1) * take, include: itemInclude,
    }),
    prisma.order.count({ where }),
    prisma.order.groupBy({ by: ['status'], where: base, _count: { _all: true } }),
  ]);

  const counts = { ALL: 0, ...Object.fromEntries(STATUSES.map((s) => [s, 0])) };
  for (const g of grouped) { counts[g.status] = g._count._all; counts.ALL += g._count._all; }

  res.json({ items, total, page: pageNo, totalPages: Math.max(1, Math.ceil(total / take)), counts });
});

// Xem một đơn: khách chỉ xem đơn của mình, admin xem được mọi đơn. Phải đặt SAU '/me'.
router.get('/:id', auth, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(404).json({ message: 'Không tìm thấy đơn hàng' });
  const where = { id };
  if (req.user.role !== 'ADMIN') where.userId = req.user.id;
  const order = await prisma.order.findFirst({ where, include: itemInclude });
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

// Khách tự hủy đơn khi đơn còn "Chờ xác nhận"
router.post('/:id/cancel', auth, async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(404).json({ message: 'Không tìm thấy đơn hàng' });
  try {
    const order = await prisma.$transaction(async (tx) => {
      const mine = await tx.order.findFirst({ where: { id, userId: req.user.id }, include: { items: true } });
      if (!mine) throw Object.assign(new Error('Không tìm thấy đơn hàng'), { http: 404 });
      if (mine.status === 'CANCELLED')
        throw Object.assign(new Error('Đơn hàng đã được hủy trước đó'), { http: 400 });

      // Cập nhật có điều kiện: chỉ thành công nếu đơn VẪN đang "Chờ xác nhận"
      // (tránh trùng với lúc cửa hàng vừa xác nhận đơn)
      const r = await tx.order.updateMany({
        where: { id, userId: req.user.id, status: 'PENDING' },
        data: { status: 'CANCELLED' },
      });
      if (r.count === 0)
        throw Object.assign(
          new Error('Đơn hàng đã được cửa hàng xác nhận nên không thể tự hủy. Vui lòng liên hệ cửa hàng.'),
          { http: 409 },
        );

      for (const i of mine.items)
        await tx.product.update({ where: { id: i.productId }, data: { stock: { increment: i.quantity } } });
      return tx.order.findUnique({ where: { id } });
    });
    res.json(order);
  } catch (e) {
    res.status(e.http || 400).json({ message: e.message });
  }
});

// Quản trị: đổi trạng thái theo quy trình. Giao thành công thì coi như đã thu tiền; hủy thì hoàn tồn kho.
router.patch('/:id/status', auth, admin, async (req, res) => {
  const { status } = req.body;
  if (!STATUSES.includes(status)) return res.status(400).json({ message: 'Trạng thái không hợp lệ' });
  try {
    const updated = await prisma.$transaction(async (tx) => {
      const current = await tx.order.findUnique({
        where: { id: Number(req.params.id) }, include: { items: true },
      });
      if (!current) throw Object.assign(new Error('Không tìm thấy đơn hàng'), { http: 404 });
      if (!NEXT[current.status].includes(status))
        throw Object.assign(
          new Error(`Không thể chuyển đơn từ "${LABEL[current.status]}" sang "${LABEL[status]}"`),
          { http: 400 },
        );

      const data = { status };
      if (status === 'DELIVERED') data.paymentStatus = 'PAID';

      // Chỉ ghi nếu đơn vẫn ở trạng thái vừa đọc (khách có thể vừa tự hủy)
      const r = await tx.order.updateMany({ where: { id: current.id, status: current.status }, data });
      if (r.count === 0)
        throw Object.assign(
          new Error('Đơn hàng vừa được thay đổi (có thể khách vừa hủy). Vui lòng tải lại danh sách.'),
          { http: 409 },
        );

      if (status === 'CANCELLED') {
        for (const i of current.items)
          await tx.product.update({ where: { id: i.productId }, data: { stock: { increment: i.quantity } } });
      }
      return tx.order.findUnique({ where: { id: current.id } });
    });
    res.json(updated);
  } catch (e) {
    res.status(e.http || 400).json({ message: e.message });
  }
});

module.exports = router;