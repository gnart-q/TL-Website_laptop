// Điểm khởi chạy chính của máy chủ Backend (Node.js + ExpressJS)

require('dotenv').config();
const path = require('path');
const express = require('express');
const cors = require('cors');

const { testConnection } = require('./src/config/db');
const { ensureCatalogImageColumns } = require('./src/utils/ensureSchema');
const { notFoundHandler, errorHandler } = require('./src/middlewares/errorHandler');

// Import các module định tuyến (Routes)
const authRoutes = require('./src/routes/authRoutes');
const brandRoutes = require('./src/routes/brandRoutes');
const categoryRoutes = require('./src/routes/categoryRoutes');
const productRoutes = require('./src/routes/productRoutes');
const cartRoutes = require('./src/routes/cartRoutes');
const orderRoutes = require('./src/routes/orderRoutes');
const userRoutes = require('./src/routes/userRoutes');
const staffRoutes = require('./src/routes/staffRoutes');
const supplierRoutes = require('./src/routes/supplierRoutes');
const importRoutes = require('./src/routes/importRoutes');
const feedbackRoutes = require('./src/routes/feedbackRoutes');
const paymentRoutes = require('./src/routes/paymentRoutes');
const chatbotRoutes = require('./src/routes/chatbotRoutes');
const statsRoutes = require('./src/routes/statsRoutes');

const app = express();
const PORT = Number(process.env.PORT) || 5000;

// 1. CẤU HÌNH MIDDLEWARE TOÀN CỤC
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// 2. ROUTE KIỂM TRA TRẠNG THÁI SERVER (HEALTH CHECK)
app.get('/api/health', (req, res) => {
  res.status(200).json({
    success: true,
    message: 'Laptop Store Backend API đang hoạt động bình thường.',
    timestamp: new Date().toISOString(),
  });
});

// 3. ĐĂNG KÝ CÁC TUYẾN ĐƯỜNG RESTFUL API THEO MODULE
app.use('/api/auth', authRoutes);
app.use('/api/brands', brandRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/products', productRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/orders', orderRoutes);
app.use('/api/customers', userRoutes);
app.use('/api/users', userRoutes);
app.use('/api/staffs', staffRoutes);
app.use('/api/suppliers', supplierRoutes);
app.use('/api/imports', importRoutes);
app.use('/api/import-receipts', importRoutes);
app.use('/api/feedback', feedbackRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/chatbot', chatbotRoutes);
app.use('/api/stats', statsRoutes);

// 4. MIDDLEWARE XỬ LÝ ROUTE KHÔNG TỒN TẠI (404) & LỖI TẬP TRUNG
app.use(notFoundHandler);
app.use(errorHandler);

// 5. KHỞI ĐỘNG SERVER & KIỂM TRA KẾT NỐI MYSQL
const startServer = async () => {
  try {
    await testConnection();
    await ensureCatalogImageColumns();

    app.listen(PORT, () => {
      console.log(`Server Backend đang chạy tại: http://localhost:${PORT}`);
    });
  } catch (err) {
    console.error('Không thể khởi động server do lỗi kết nối MySQL:', err.message);
    process.exit(1);
  }
};

startServer();
