const router = require('express').Router();
const prisma = require('../prisma');
const { auth, admin } = require('../middleware/auth');

const VN = 7 * 3600 * 1000; // múi giờ Việt Nam (UTC+7)
const DAY = 864e5;
const dayKey = (d) => new Date(d.getTime() + VN).toISOString().slice(0, 10); // YYYY-MM-DD theo giờ VN
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const STATUSES = ['PENDING', 'CONFIRMED', 'SHIPPING', 'DELIVERED', 'CANCELLED'];

// GET /api/stats/overview?from=YYYY-MM-DD&to=YYYY-MM-DD&categoryId=
router.get('/overview', auth, admin, async (req, res) => {
  const to = DATE_RE.test(req.query.to) ? req.query.to : dayKey(new Date());
  const from = DATE_RE.test(req.query.from) ? req.query.from : dayKey(new Date(Date.now() - 29 * DAY));
  const start = new Date(`${from}T00:00:00+07:00`);
  const end = new Date(`${to}T23:59:59.999+07:00`);
  if (isNaN(start) || isNaN(end) || start > end)
    return res.status(400).json({ message: 'Khoảng thời gian không hợp lệ' });
  const days = Math.ceil((end - start) / DAY);
  if (days > 366) return res.status(400).json({ message: 'Chỉ thống kê tối đa 366 ngày' });

  const group = days <= 62 ? 'day' : 'month';
  const bucket = (d) => (group === 'day' ? dayKey(d) : dayKey(d).slice(0, 7));
  const catId = Number(req.query.categoryId) || null;

  // Tạo sẵn mọi mốc thời gian (kể cả mốc không có đơn) để biểu đồ liên tục
  const series = new Map();
  for (let t = start.getTime(); t <= end.getTime(); t += DAY) {
    const key = bucket(new Date(t));
    if (!series.has(key)) series.set(key, { key, revenue: 0, orders: 0 });
  }

  const dateWhere = { createdAt: { gte: start, lte: end } };
  const catWhere = catId ? { items: { some: { product: { categoryId: catId } } } } : {};

  const [orders, statusRows, newUsers, lowStock, recentOrders] = await Promise.all([
    prisma.order.findMany({
      where: { ...dateWhere, ...catWhere, status: { not: 'CANCELLED' } },
      include: {
        items: {
          include: {
            product: { select: { id: true, name: true, categoryId: true, category: { select: { name: true } } } },
          },
        },
      },
    }),
    prisma.order.groupBy({ by: ['status'], where: { ...dateWhere, ...catWhere }, _count: { _all: true } }),
    prisma.user.count({ where: { role: 'USER', createdAt: { gte: start, lte: end } } }),
    prisma.product.findMany({
      where: { stock: { lte: 5 } }, orderBy: { stock: 'asc' }, take: 8,
      select: { id: true, name: true, slug: true, stock: true },
    }),
    prisma.order.findMany({
      orderBy: { createdAt: 'desc' }, take: 5,
      select: { id: true, receiver: true, total: true, status: true, createdAt: true },
    }),
  ]);

  let revenue = 0, paidRevenue = 0, itemsSold = 0, orderCount = 0;
  const byCategory = new Map();
  const byProduct = new Map();

  for (const o of orders) {
    // Khi lọc theo danh mục, chỉ tính các dòng hàng thuộc danh mục đó
    const items = catId ? o.items.filter((i) => i.product.categoryId === catId) : o.items;
    if (!items.length) continue;
    const amount = items.reduce((s, i) => s + i.price * i.quantity, 0);
    orderCount += 1;
    revenue += amount;
    if (o.paymentStatus === 'PAID') paidRevenue += amount;

    const b = series.get(bucket(o.createdAt));
    if (b) { b.revenue += amount; b.orders += 1; }

    for (const i of items) {
      const amt = i.price * i.quantity;
      itemsSold += i.quantity;
      const c = byCategory.get(i.product.categoryId) || { name: i.product.category.name, revenue: 0, quantity: 0 };
      c.revenue += amt; c.quantity += i.quantity;
      byCategory.set(i.product.categoryId, c);
      const p = byProduct.get(i.product.id) || { name: i.product.name, revenue: 0, quantity: 0 };
      p.revenue += amt; p.quantity += i.quantity;
      byProduct.set(i.product.id, p);
    }
  }

  const statusCounts = Object.fromEntries(STATUSES.map((s) => [s, 0]));
  for (const r of statusRows) statusCounts[r.status] = r._count._all;

  res.json({
    range: { from, to, group },
    kpi: {
      revenue, paidRevenue, orders: orderCount,
      avgOrder: orderCount ? Math.round(revenue / orderCount) : 0,
      itemsSold, newUsers,
    },
    statusCounts,
    series: [...series.values()],
    byCategory: [...byCategory.values()].sort((a, b) => b.revenue - a.revenue),
    topProducts: [...byProduct.values()].sort((a, b) => b.revenue - a.revenue).slice(0, 5),
    lowStock,
    recentOrders,
  });
});

module.exports = router;