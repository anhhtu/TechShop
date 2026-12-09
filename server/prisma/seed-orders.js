const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();

// Bộ sinh số ngẫu nhiên có hạt giống: chạy lại luôn ra cùng một bộ dữ liệu
function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(20261208);
const int = (a, b) => a + Math.floor(rand() * (b - a + 1));
const pick = (arr) => arr[Math.floor(rand() * arr.length)];
const DAY = 864e5;

const NAMES = ['Nguyễn Minh Anh', 'Trần Quốc Bảo', 'Lê Thị Cẩm Tú', 'Phạm Hoàng Dũng', 'Vũ Thu Hà',
  'Đặng Gia Huy', 'Bùi Ngọc Lan', 'Hoàng Đức Long', 'Ngô Thanh Mai', 'Đỗ Anh Khoa',
  'Dương Tuấn Kiệt', 'Lý Hải Yến', 'Phan Văn Nam', 'Trịnh Bảo Ngọc', 'Mai Quang Vinh'];
const ADDRESSES = ['12 Lê Lợi, Quận 1, TP.HCM', '45 Nguyễn Trãi, Thanh Xuân, Hà Nội',
  '78 Trần Phú, Hải Châu, Đà Nẵng', '9 Lý Thường Kiệt, Ninh Kiều, Cần Thơ',
  '56 Điện Biên Phủ, Bình Thạnh, TP.HCM', '31 Hai Bà Trưng, Hoàn Kiếm, Hà Nội',
  '27 Lạch Tray, Ngô Quyền, Hải Phòng'];
const WEIGHT = { 'phu-kien': 3, 'dien-thoai': 3, 'tai-nghe': 2, laptop: 2 }; // mặc định 1.5

function randomDate() {
  const daysAgo = Math.floor(Math.pow(rand(), 1.4) * 90); // gần đây nhiều đơn hơn
  const hour = int(8, 22);
  const dayStartUtc = Math.floor((Date.now() - daysAgo * DAY) / DAY) * DAY;
  let t = dayStartUtc + (hour - 7) * 3600e3 + int(0, 59) * 60e3; // giờ Việt Nam
  if (t > Date.now()) t -= DAY;
  return { date: new Date(t), daysAgo };
}

function pickStatus(daysAgo) {
  const r = rand();
  if (daysAgo > 7) return r < 0.86 ? 'DELIVERED' : 'CANCELLED';
  if (r < 0.22) return 'PENDING';
  if (r < 0.45) return 'CONFIRMED';
  if (r < 0.7) return 'SHIPPING';
  if (r < 0.95) return 'DELIVERED';
  return 'CANCELLED';
}

async function main() {
  const products = await prisma.product.findMany({ include: { category: true } });
  if (!products.length) throw new Error('Chưa có sản phẩm. Hãy chạy npm run seed trước.');

  const weights = products.map((p) => WEIGHT[p.category.slug] ?? 1.5);
  const sum = weights.reduce((a, b) => a + b, 0);
  const pickProduct = () => {
    let r = rand() * sum;
    for (let i = 0; i < products.length; i++) { r -= weights[i]; if (r <= 0) return products[i]; }
    return products[products.length - 1];
  };

  // Xóa dữ liệu mẫu cũ để chạy lại nhiều lần được (chỉ động đến tài khoản @example.com)
  const oldIds = (await prisma.user.findMany({
    where: { email: { endsWith: '@example.com' } }, select: { id: true },
  })).map((u) => u.id);
  await prisma.order.deleteMany({ where: { userId: { in: oldIds } } });
  await prisma.user.deleteMany({ where: { id: { in: oldIds } } });

  const hash = await bcrypt.hash('user123', 10);
  const customers = [];
  for (let i = 0; i < NAMES.length; i++) {
    customers.push(await prisma.user.create({
      data: {
        name: NAMES[i], email: `khach${i + 1}@example.com`, passwordHash: hash,
        isActive: i !== NAMES.length - 1, // khach15 bị khóa sẵn để demo
        createdAt: new Date(Date.now() - int(5, 120) * DAY),
      },
    }));
  }

  let count = 0;
  for (let n = 0; n < 220; n++) {
    const { date, daysAgo } = randomDate();
    const eligible = customers.filter((c) => c.createdAt <= date); // khách chỉ đặt hàng sau khi đã đăng ký
    const customer = pick(eligible.length ? eligible : customers);

    const chosen = new Map();
    for (let k = int(1, 3); k > 0; k--) { const p = pickProduct(); chosen.set(p.id, p); }
    const items = [...chosen.values()].map((p) => {
      const price = p.salePrice ?? p.price;
      return { productId: p.id, price, quantity: price > 10_000_000 ? 1 : int(1, 2) };
    });
    const total = items.reduce((s, i) => s + i.price * i.quantity, 0);

    const status = pickStatus(daysAgo);
    const method = rand() < 0.45 ? 'BANK_QR' : 'COD';
    let pay = 'UNPAID';
    if (status === 'DELIVERED') pay = 'PAID';
    else if (method === 'BANK_QR' && (status === 'CONFIRMED' || status === 'SHIPPING')) pay = 'PAID';

    await prisma.order.create({
      data: {
        userId: customer.id, receiver: customer.name,
        phone: '09' + String(int(0, 99999999)).padStart(8, '0'),
        address: pick(ADDRESSES), total, status,
        paymentMethod: method, paymentStatus: pay, createdAt: date,
        items: { create: items },
      },
    });
    count++;
  }
  console.log(`Đã tạo ${customers.length} khách hàng mẫu và ${count} đơn hàng mẫu`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());