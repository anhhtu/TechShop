const router = require('express').Router();
const prisma = require('../prisma');

router.get('/', async (req, res) => {
  const { category, q, minPrice, maxPrice, sort = 'newest', page = 1, limit = 12 } = req.query;
  const where = {};
  if (category) where.category = { slug: category };
  if (q) where.OR = [
    { name: { contains: q, mode: 'insensitive' } },
    { brand: { contains: q, mode: 'insensitive' } },
  ];
  if (minPrice || maxPrice) {
    where.price = {};
    if (minPrice) where.price.gte = Number(minPrice);
    if (maxPrice) where.price.lte = Number(maxPrice);
  }
  const orderBy =
    sort === 'price_asc' ? { price: 'asc' } : sort === 'price_desc' ? { price: 'desc' } : { createdAt: 'desc' };
  const take = Number(limit);
  const skip = (Number(page) - 1) * take;

  const [items, total] = await Promise.all([
    prisma.product.findMany({ where, orderBy, take, skip, include: { category: true } }),
    prisma.product.count({ where }),
  ]);
  res.json({ items, total, page: Number(page), totalPages: Math.ceil(total / take) });
});

router.get('/:slug', async (req, res) => {
  const product = await prisma.product.findUnique({
    where: { slug: req.params.slug },
    include: { category: true },
  });
  if (!product) return res.status(404).json({ message: 'Không tìm thấy sản phẩm' });
  res.json(product);
});

module.exports = router;