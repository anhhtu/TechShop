const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const prisma = new PrismaClient();

const slugify = (s) =>
  s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');

// [tên, hãng, danh mục, giá, giá khuyến mãi, tồn kho, thông số]
const rows = [
  ['MacBook Air M2 13 inch 8GB/256GB', 'Apple', 'laptop', 22990000, 20990000, 15, { cpu: 'Apple M2', ram: '8GB', storage: '256GB SSD', screen: '13.6 inch', use: 'văn phòng, lập trình nhẹ, di động' }],
  ['ASUS Vivobook 15 X1504', 'ASUS', 'laptop', 15990000, null, 20, { cpu: 'Intel Core i5-1335U', ram: '16GB', storage: '512GB SSD', screen: '15.6 inch FHD', use: 'sinh viên, văn phòng' }],
  ['Lenovo LOQ 15IAX9', 'Lenovo', 'laptop', 19490000, 18490000, 12, { cpu: 'Intel Core i5-12450HX', ram: '16GB', storage: '512GB SSD', gpu: 'RTX 3050 6GB', screen: '15.6 inch 144Hz', use: 'lập trình, đồ họa, chơi game' }],
  ['HP Pavilion 14', 'HP', 'laptop', 14490000, null, 10, { cpu: 'AMD Ryzen 5 7530U', ram: '16GB', storage: '512GB SSD', screen: '14 inch FHD', use: 'sinh viên, văn phòng' }],
  ['MSI Thin 15 B13V', 'MSI', 'laptop', 21990000, 20490000, 8, { cpu: 'Intel Core i5-13420H', ram: '16GB', storage: '512GB SSD', gpu: 'RTX 4050 6GB', use: 'lập trình, đồ họa, chơi game' }],
  ['iPhone 15 128GB', 'Apple', 'dien-thoai', 19990000, 18490000, 30, { chip: 'A16 Bionic', ram: '6GB', storage: '128GB', camera: '48MP', screen: '6.1 inch OLED' }],
  ['Samsung Galaxy S24 8GB/256GB', 'Samsung', 'dien-thoai', 18490000, 16990000, 25, { chip: 'Exynos 2400', ram: '8GB', storage: '256GB', camera: '50MP', screen: '6.2 inch AMOLED 120Hz' }],
  ['Xiaomi Redmi Note 13 8GB/256GB', 'Xiaomi', 'dien-thoai', 5990000, null, 40, { chip: 'Snapdragon 685', ram: '8GB', storage: '256GB', camera: '108MP', screen: '6.67 inch AMOLED' }],
  ['OPPO Reno11 F 5G 8GB/256GB', 'OPPO', 'dien-thoai', 8490000, 7490000, 22, { chip: 'Dimensity 7050', ram: '8GB', storage: '256GB', camera: '64MP', screen: '6.7 inch AMOLED' }],
  ['AirPods Pro 2 USB-C', 'Apple', 'tai-nghe', 5990000, 5490000, 35, { type: 'In-ear', anc: 'Chống ồn chủ động', battery: '6 giờ (30 giờ kèm hộp)' }],
  ['Sony WH-1000XM5', 'Sony', 'tai-nghe', 7490000, 6490000, 18, { type: 'Over-ear', anc: 'Chống ồn chủ động', battery: '30 giờ' }],
  ['JBL Tune 520BT', 'JBL', 'tai-nghe', 990000, null, 50, { type: 'On-ear', anc: 'Không', battery: '57 giờ' }],
  ['Chuột Logitech MX Master 3S', 'Logitech', 'phu-kien', 2290000, null, 25, { connect: 'Bluetooth, USB receiver', dpi: '8000', use: 'văn phòng, lập trình' }],
  ['Bàn phím cơ Keychron K2', 'Keychron', 'phu-kien', 2190000, null, 20, { layout: '75%', connect: 'Bluetooth, USB-C', switch: 'Gateron' }],
  ['Sạc Anker 65W 3 cổng', 'Anker', 'phu-kien', 890000, 790000, 60, { power: '65W', ports: '2 USB-C + 1 USB-A' }],
  ['SSD di động Samsung T7 1TB', 'Samsung', 'phu-kien', 2490000, null, 30, { capacity: '1TB', speed: '1050MB/s', connect: 'USB 3.2' }],
  ['Màn hình LG UltraGear 27 inch 144Hz', 'LG', 'man-hinh', 4990000, null, 14, { size: '27 inch', resolution: 'Full HD', refresh: '144Hz', panel: 'IPS' }],
  ['Màn hình Dell S2425H 24 inch', 'Dell', 'man-hinh', 2990000, null, 25, { size: '24 inch', resolution: 'Full HD', refresh: '100Hz', panel: 'IPS' }],
  ['Màn hình ASUS ProArt 27 inch 4K', 'ASUS', 'man-hinh', 9990000, 8990000, 6, { size: '27 inch', resolution: '4K', refresh: '60Hz', panel: 'IPS', use: 'thiết kế đồ họa' }],
];

async function main() {
  await prisma.orderItem.deleteMany();
  await prisma.order.deleteMany();
  await prisma.product.deleteMany();
  await prisma.category.deleteMany();
  await prisma.user.deleteMany();

  await prisma.user.createMany({
    data: [
      { name: 'Quản trị viên', email: 'admin@techshop.com', passwordHash: await bcrypt.hash('admin123', 10), role: 'ADMIN' },
      { name: 'Nguyễn Văn A', email: 'user@techshop.com', passwordHash: await bcrypt.hash('user123', 10), role: 'USER' },
    ],
  });

  const cats = [['Laptop', 'laptop'], ['Điện thoại', 'dien-thoai'], ['Tai nghe', 'tai-nghe'], ['Phụ kiện', 'phu-kien'], ['Màn hình', 'man-hinh']];
  const catId = {};
  for (const [name, slug] of cats) {
    catId[slug] = (await prisma.category.create({ data: { name, slug } })).id;
  }

  for (const [name, brand, cat, price, salePrice, stock, specs] of rows) {
    await prisma.product.create({
      data: {
        name, brand, price, salePrice, stock, specs,
        slug: slugify(name),
        description: `${name} chính hãng, bảo hành 12 tháng.`,
        imageUrl: `https://placehold.co/600x600/png?text=${encodeURIComponent(name)}`,
        categoryId: catId[cat],
      },
    });
  }
  console.log('Seed xong:', rows.length, 'sản phẩm, 2 tài khoản');
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());