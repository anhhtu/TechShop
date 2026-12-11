const fs = require('fs');
const path = require('path');
const prisma = require('../prisma');
const { makeImage } = require('../../prisma/images');

const UPLOAD_PREFIX = '/api/images/uploads/';
const UPLOAD_DIR = path.join(__dirname, '..', '..', 'public', 'images', 'uploads');

// Xóa file ảnh đã tải lên khi không còn sản phẩm nào dùng nó (gọi SAU khi đã cập nhật hoặc xóa trong database)
async function removeUploadedImage(url) {
  if (!url || !url.startsWith(UPLOAD_PREFIX)) return;
  if (await prisma.product.count({ where: { imageUrl: url } })) return;
  fs.promises.unlink(path.join(UPLOAD_DIR, path.basename(url))).catch(() => {});
}

// Ảnh mẫu vẽ sẵn (không cần internet) cho sản phẩm chưa có ảnh
async function placeholderImage(slug, data) {
  const cat = await prisma.category.findUnique({ where: { id: data.categoryId } });
  return makeImage({ slug, name: data.name, brand: data.brand, cat: cat?.slug });
}

module.exports = { UPLOAD_DIR, UPLOAD_PREFIX, removeUploadedImage, placeholderImage };