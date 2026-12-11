const router = require('express').Router();
const prisma = require('../prisma');
const { auth, admin, optionalAuth } = require('../middleware/auth');
const { slugify } = require('../utils');
const { removeUploadedImage, placeholderImage } = require('../services/images');
const { norm } = require('../services/nlu');

// Danh sách: khách chỉ thấy sản phẩm còn hàng; admin thêm all=1 để xem toàn bộ (trang quản lý)
router.get('/', optionalAuth, async (req, res) => {
  const { category, q, minPrice, maxPrice, brand, onSale, sort = 'newest', page = 1, limit = 12, all } = req.query;
  const where = {};
  if (!(all === '1' && req.user?.role === 'ADMIN')) where.stock = { gt: 0 };
  if (category) where.category = { slug: String(category) };

  const search = String(q || '').trim();
  if (search) {
    // Tìm không phân biệt hoa thường và dấu, mọi từ khóa đều phải xuất hiện (VD: "chuot logitech")
    const tokens = norm(search).split(/\s+/).filter(Boolean);
    const catalog = await prisma.product.findMany({ select: { id: true, name: true, brand: true } });
    const ids = catalog
      .filter((p) => { const t = norm(`${p.name} ${p.brand}`); return tokens.every((k) => t.includes(k)); })
      .map((p) => p.id);
    where.id = { in: ids.length ? ids : [-1] };
  }

  const brands = String(brand || '').split(',').map((s) => s.trim()).filter(Boolean);
  if (brands.length) where.brand = { in: brands };
  if (onSale === '1') where.salePrice = { not: null };

  const range = {};
  if (minPrice) range.gte = Number(minPrice);
  if (maxPrice) range.lte = Number(maxPrice);
  if (Object.keys(range).length)
    where.AND = [{ OR: [{ salePrice: range }, { salePrice: null, price: range }] }];

  const orderBy =
    sort === 'price_asc' ? { price: 'asc' } : sort === 'price_desc' ? { price: 'desc' } : { createdAt: 'desc' };
  const take = Math.min(Number(limit) || 12, 200);
  const skip = (Math.max(Number(page) || 1, 1) - 1) * take;

  const [items, total] = await Promise.all([
    prisma.product.findMany({ where, orderBy, take, skip, include: { category: true } }),
    prisma.product.count({ where }),
  ]);
  res.json({ items, total, page: Number(page) || 1, totalPages: Math.ceil(total / take) });
});

// Danh sách thương hiệu (kèm số sản phẩm còn hàng) cho bộ lọc: GET /api/products/filters?category=slug
router.get('/filters', async (req, res) => {
  const where = { stock: { gt: 0 } };
  if (req.query.category) where.category = { slug: String(req.query.category) };
  const rows = await prisma.product.groupBy({
    by: ['brand'], where, _count: { _all: true }, orderBy: { brand: 'asc' },
  });
  res.json({ brands: rows.map((r) => ({ name: r.brand, count: r._count._all })) });
});

// Kiểm tra nhanh tồn kho và giá hiện tại (giỏ hàng dùng): GET /api/products/stock?ids=1,2,3
router.get('/stock', async (req, res) => {
  const ids = String(req.query.ids || '').split(',').map(Number).filter(Number.isInteger).slice(0, 50);
  res.json(await prisma.product.findMany({
    where: { id: { in: ids } },
    select: { id: true, stock: true, price: true, salePrice: true },
  }));
});

// Chi tiết: sản phẩm hết hàng chỉ admin xem được
router.get('/:slug', optionalAuth, async (req, res) => {
  const product = await prisma.product.findUnique({
    where: { slug: req.params.slug },
    include: { category: true },
  });
  if (!product || (product.stock <= 0 && req.user?.role !== 'ADMIN'))
    return res.status(404).json({ message: 'Sản phẩm không tồn tại hoặc đã hết hàng' });
  res.json(product);
});

// ---------- Quản trị ----------
function parseBody(b) {
  const data = {
    name: String(b.name || '').trim(),
    brand: String(b.brand || '').trim(),
    description: String(b.description || '').trim(),
    price: Number(b.price),
    salePrice: !b.salePrice ? null : Number(b.salePrice),
    stock: Number(b.stock ?? 0),
    imageUrl: String(b.imageUrl || '').trim(),
    specs: b.specs && typeof b.specs === 'object' ? b.specs : {},
    categoryId: Number(b.categoryId),
  };
  if (!data.name || !data.brand || !data.categoryId || !(data.price > 0))
    throw new Error('Vui lòng nhập đủ tên, hãng, danh mục và giá hợp lệ');
  if (data.salePrice !== null && !(data.salePrice > 0 && data.salePrice < data.price))
    throw new Error('Giá khuyến mãi phải nhỏ hơn giá gốc');
  if (!Number.isInteger(data.stock) || data.stock < 0) throw new Error('Tồn kho không hợp lệ');
  if (data.imageUrl && !/^(https?:\/\/|\/api\/images\/)/.test(data.imageUrl))
    throw new Error('Link ảnh không hợp lệ');
  if (!data.description) data.description = `${data.name} chính hãng.`;
  return data; // imageUrl rỗng thì bên dưới sẽ tạo ảnh mẫu
}

router.post('/', auth, admin, async (req, res) => {
  try {
    const data = parseBody(req.body);
    let slug = slugify(data.name);
    if (await prisma.product.findUnique({ where: { slug } })) slug += '-' + Date.now().toString(36);
    if (!data.imageUrl) data.imageUrl = await placeholderImage(slug, data);
    const product = await prisma.product.create({ data: { ...data, slug }, include: { category: true } });
    res.status(201).json(product);
  } catch (e) {
    res.status(400).json({ message: e.message });
  }
});

router.put('/:id', auth, admin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const data = parseBody(req.body);
    const old = await prisma.product.findUnique({ where: { id } });
    if (!old) return res.status(404).json({ message: 'Không tìm thấy sản phẩm' });
    if (!data.imageUrl) data.imageUrl = await placeholderImage(old.slug, data);
    const product = await prisma.product.update({ where: { id }, data, include: { category: true } });
    if (old.imageUrl !== product.imageUrl) await removeUploadedImage(old.imageUrl); // dọn ảnh cũ đã tải lên
    res.json(product);
  } catch (e) {
    if (e.code === 'P2025') return res.status(404).json({ message: 'Không tìm thấy sản phẩm' });
    res.status(400).json({ message: e.message });
  }
});

router.delete('/:id', auth, admin, async (req, res) => {
  try {
    const id = Number(req.params.id);
    const old = await prisma.product.findUnique({ where: { id } });
    await prisma.product.delete({ where: { id } });
    if (old) await removeUploadedImage(old.imageUrl);
    res.json({ ok: true });
  } catch (e) {
    if (e.code === 'P2003')
      return res.status(409).json({ message: 'Sản phẩm đã có trong đơn hàng nên không thể xóa. Hãy đặt tồn kho về 0.' });
    if (e.code === 'P2025') return res.status(404).json({ message: 'Không tìm thấy sản phẩm' });
    res.status(500).json({ message: 'Lỗi máy chủ' });
  }
});

module.exports = router;