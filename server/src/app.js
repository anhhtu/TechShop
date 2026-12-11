require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');
const prisma = require('./prisma');

const app = express();
app.use(cors({ origin: 'http://localhost:5173' }));
app.use(express.json());

app.use('/api/images', express.static(path.join(__dirname, '..', 'public', 'images')));
app.use('/api/categories', require('./routes/categories'));
app.use('/api/auth', require('./routes/auth'));
app.use('/api/products', require('./routes/products'));
app.use('/api/orders', require('./routes/orders'));
app.use('/api/chat', require('./routes/chat'));
app.use('/api/users', require('./routes/users'));
app.use('/api/stats', require('./routes/stats'));
app.use('/api/uploads', require('./routes/uploads'));

app.use((err, _req, res, _next) => {
  console.error(err);
  res.status(500).json({ message: 'Lỗi máy chủ' });
});

app.listen(process.env.PORT || 4000, () =>
  console.log(`API chạy tại http://localhost:${process.env.PORT || 4000}`));