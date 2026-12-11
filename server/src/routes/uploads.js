const router = require('express').Router();
const multer = require('multer');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { auth, admin } = require('../middleware/auth');
const { UPLOAD_DIR, UPLOAD_PREFIX } = require('../services/images');

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
});

// Nhận dạng định dạng ảnh theo nội dung file, không tin đuôi file hay Content-Type do client gửi
function detectType(buf) {
  if (buf.length < 12) return null;
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'jpg';
  if (buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return 'png';
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return 'webp';
  if (['GIF87a', 'GIF89a'].includes(buf.toString('ascii', 0, 6))) return 'gif';
  return null;
}

// POST /api/uploads/product-image  (multipart, trường "image") -> { url }
router.post('/product-image', auth, admin, (req, res) => {
  upload.single('image')(req, res, async (err) => {
    if (err) {
      const tooBig = err.code === 'LIMIT_FILE_SIZE';
      return res.status(tooBig ? 413 : 400).json({ message: tooBig ? 'Ảnh quá lớn (tối đa 5MB)' : 'Tải ảnh thất bại' });
    }
    if (!req.file) return res.status(400).json({ message: 'Chưa chọn ảnh' });
    const ext = detectType(req.file.buffer);
    if (!ext) return res.status(400).json({ message: 'Chỉ chấp nhận ảnh JPG, PNG, WEBP hoặc GIF' });
    try {
      const name = `${Date.now()}-${crypto.randomBytes(5).toString('hex')}.${ext}`;
      await fs.promises.mkdir(UPLOAD_DIR, { recursive: true });
      await fs.promises.writeFile(path.join(UPLOAD_DIR, name), req.file.buffer);
      res.status(201).json({ url: `${UPLOAD_PREFIX}${name}` });
    } catch (e) {
      console.error('Lưu ảnh lỗi:', e);
      res.status(500).json({ message: 'Không lưu được ảnh trên máy chủ' });
    }
  });
});

module.exports = router;