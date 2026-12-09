const jwt = require('jsonwebtoken');
const prisma = require('../prisma');

// Đọc token rồi lấy vai trò/trạng thái MỚI NHẤT từ database:
// khóa tài khoản hoặc đổi vai trò có hiệu lực ngay, không phải chờ token hết hạn
async function loadUser(req) {
  const h = req.headers.authorization || '';
  if (!h.startsWith('Bearer ')) return null;
  let payload;
  try {
    payload = jwt.verify(h.slice(7), process.env.JWT_SECRET);
  } catch {
    return null;
  }
  const user = await prisma.user.findUnique({
    where: { id: payload.id },
    select: { id: true, name: true, role: true, isActive: true },
  });
  return user && user.isActive ? user : null;
}

exports.auth = async (req, res, next) => {
  const user = await loadUser(req);
  if (!user) return res.status(401).json({ message: 'Phiên đăng nhập không hợp lệ hoặc tài khoản đã bị khóa' });
  req.user = user;
  next();
};

exports.optionalAuth = async (req, _res, next) => {
  req.user = (await loadUser(req)) || undefined;
  next();
};

exports.admin = (req, res, next) =>
  req.user?.role === 'ADMIN' ? next() : res.status(403).json({ message: 'Không có quyền' });