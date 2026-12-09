const router = require('express').Router();
const bcrypt = require('bcryptjs');
const crypto = require('crypto');
const prisma = require('../prisma');
const { auth, admin } = require('../middleware/auth');

router.use(auth, admin); // mọi route trong file này chỉ dành cho admin

const baseSelect = { id: true, name: true, email: true, role: true, isActive: true, createdAt: true };

// Danh sách + tìm kiếm + lọc + phân trang
router.get('/', async (req, res) => {
  const { q, role, status, page = 1, limit = 15 } = req.query;
  const where = {};
  if (q) where.OR = [
    { name: { contains: q, mode: 'insensitive' } },
    { email: { contains: q, mode: 'insensitive' } },
  ];
  if (role === 'ADMIN' || role === 'USER') where.role = role;
  if (status === 'active') where.isActive = true;
  if (status === 'locked') where.isActive = false;
  const take = Math.min(Number(limit) || 15, 100);
  const skip = (Math.max(Number(page), 1) - 1) * take;

  const [rows, total] = await Promise.all([
    prisma.user.findMany({
      where, orderBy: { createdAt: 'desc' }, take, skip,
      select: { ...baseSelect, _count: { select: { orders: true } } },
    }),
    prisma.user.count({ where }),
  ]);

  // Tổng chi tiêu (đơn không hủy) của các người dùng trong trang này
  const spent = await prisma.order.groupBy({
    by: ['userId'],
    where: { userId: { in: rows.map((u) => u.id) }, status: { not: 'CANCELLED' } },
    _sum: { total: true },
  });
  const spentMap = Object.fromEntries(spent.map((s) => [s.userId, s._sum.total || 0]));

  res.json({
    items: rows.map((u) => ({ ...u, orderCount: u._count.orders, totalSpent: spentMap[u.id] || 0 })),
    total, page: Number(page), totalPages: Math.ceil(total / take),
  });
});

// Chi tiết một người dùng + 10 đơn gần nhất
router.get('/:id', async (req, res) => {
  const user = await prisma.user.findUnique({
    where: { id: Number(req.params.id) },
    select: {
      ...baseSelect,
      orders: {
        orderBy: { createdAt: 'desc' }, take: 10,
        select: { id: true, total: true, status: true, paymentMethod: true, paymentStatus: true, createdAt: true },
      },
    },
  });
  if (!user) return res.status(404).json({ message: 'Không tìm thấy người dùng' });
  res.json(user);
});

// Đổi vai trò / khóa - mở khóa
router.patch('/:id', async (req, res) => {
  const id = Number(req.params.id);
  if (id === req.user.id)
    return res.status(400).json({ message: 'Bạn không thể đổi vai trò hoặc khóa chính tài khoản của mình' });
  const data = {};
  if (req.body.role !== undefined) {
    if (!['USER', 'ADMIN'].includes(req.body.role)) return res.status(400).json({ message: 'Vai trò không hợp lệ' });
    data.role = req.body.role;
  }
  if (req.body.isActive !== undefined) data.isActive = Boolean(req.body.isActive);
  if (!Object.keys(data).length) return res.status(400).json({ message: 'Không có thay đổi nào' });
  try {
    res.json(await prisma.user.update({ where: { id }, data, select: baseSelect }));
  } catch (e) {
    if (e.code === 'P2025') return res.status(404).json({ message: 'Không tìm thấy người dùng' });
    throw e;
  }
});

// Đặt lại mật khẩu: tạo mật khẩu tạm, chỉ trả về một lần
router.post('/:id/reset-password', async (req, res) => {
  const temp = crypto.randomBytes(6).toString('base64url'); // 8 ký tự
  try {
    await prisma.user.update({
      where: { id: Number(req.params.id) },
      data: { passwordHash: await bcrypt.hash(temp, 10) },
    });
    res.json({ tempPassword: temp });
  } catch (e) {
    if (e.code === 'P2025') return res.status(404).json({ message: 'Không tìm thấy người dùng' });
    throw e;
  }
});

module.exports = router;