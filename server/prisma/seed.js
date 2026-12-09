const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');
const catalog = require('./data/catalog');
const { makeImage } = require('./images');
const { slugify } = require('../src/utils');

const prisma = new PrismaClient();

// Đổi tên thông số sang tiếng Việt để hiển thị trên website
const KEY_VI = {
  cpu: 'CPU', ram: 'RAM', storage: 'Bộ nhớ', screen: 'Màn hình', gpu: 'Card đồ họa', chip: 'Chip',
  camera: 'Camera', use: 'Phù hợp cho', type: 'Kiểu', anc: 'Chống ồn', battery: 'Pin', connect: 'Kết nối',
  feature: 'Tính năng', power: 'Công suất', waterproof: 'Chống nước', size: 'Kích thước',
  resolution: 'Độ phân giải', refresh: 'Tần số quét', panel: 'Tấm nền', layout: 'Layout',
  switch: 'Switch', capacity: 'Dung lượng', ports: 'Cổng', length: 'Độ dài', dpi: 'DPI',
};
const viSpecs = (s) => Object.fromEntries(Object.entries(s).map(([k, v]) => [KEY_VI[k] || k, v]));

async function main() {
  // Xóa dữ liệu cũ (kể cả đơn hàng) rồi nạp lại từ đầu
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

  const products = [];
  const used = new Set();
  for (const cat of catalog) {
    const category = await prisma.category.create({ data: { name: cat.name, slug: cat.slug } });
    for (const [name, brand, price, salePrice, stock, specs] of cat.items) {
      let slug = slugify(name);
      if (used.has(slug)) slug += `-${used.size}`;
      used.add(slug);
      products.push({
        name, brand, price, salePrice, stock, slug,
        description: `${name} chính hãng, bảo hành 12 tháng.${specs.use ? ` Phù hợp cho: ${specs.use}.` : ''}`,
        imageUrl: makeImage({ slug, name, brand, cat: cat.slug }),
        specs: viSpecs(specs),
        categoryId: category.id,
      });
    }
  }
  await prisma.product.createMany({ data: products });
  console.log(`Seed xong: ${catalog.length} danh mục, ${products.length} sản phẩm, 2 tài khoản`);
}

main().catch((e) => { console.error(e); process.exit(1); }).finally(() => prisma.$disconnect());