const router = require('express').Router();
const prisma = require('../prisma');
const { auth, admin } = require('../middleware/auth');
const { slugify } = require('../utils');

const withCount = { _count: { select: { products: true } } };

// Công khai: danh sách danh mục (kèm số sản phẩm)
router.get('/', async (_req, res) => {
  res.json(await prisma.category.findMany({ orderBy: { id: 'asc' }, include: withCount }));
});

router.post('/', auth, admin, async (req, res) => {
  const name = String(req.body.name || '').trim();
  if (!name) return res.status(400).json({ message: 'Vui lòng nhập tên danh mục' });
  const slug = slugify(name);
  if (!slug) return res.status(400).json({ message: 'Tên danh mục không hợp lệ' });
  if (await prisma.category.findUnique({ where: { slug } }))
    return res.status(409).json({ message: 'Danh mục này đã tồn tại' });
  const category = await prisma.category.create({ data: { name, slug }, include: withCount });
  res.status(201).json(category);
});

// Đổi tên: giữ nguyên slug
router.put('/:id', auth, admin, async (req, res) => {
  const id = Number(req.params.id);
  const name = String(req.body.name || '').trim();
  if (!name) return res.status(400).json({ message: 'Vui lòng nhập tên danh mục' });
  const clash = await prisma.category.findFirst({ where: { slug: slugify(name), NOT: { id } } });
  if (clash) return res.status(409).json({ message: 'Đã có danh mục khác trùng tên' });
  try {
    res.json(await prisma.category.update({ where: { id }, data: { name }, include: withCount }));
  } catch (e) {
    if (e.code === 'P2025') return res.status(404).json({ message: 'Không tìm thấy danh mục' });
    throw e;
  }
});

router.delete('/:id', auth, admin, async (req, res) => {
  const id = Number(req.params.id);
  const count = await prisma.product.count({ where: { categoryId: id } });
  if (count > 0)
    return res.status(409).json({
      message: `Danh mục đang có ${count} sản phẩm. Hãy chuyển hoặc xóa các sản phẩm đó trước.`,
    });
  try {
    await prisma.category.delete({ where: { id } });
    res.json({ ok: true });
  } catch (e) {
    if (e.code === 'P2025') return res.status(404).json({ message: 'Không tìm thấy danh mục' });
    throw e;
  }
});

module.exports = router;