// Định tuyến API Thống kê doanh thu & Đơn hàng (/api/stats)
const express = require('express');
const router = express.Router();

const { getDashboardStats } = require('../controllers/statsController');
const { verifyToken, requireStaff } = require('../middlewares/authMiddleware');

router.get('/', verifyToken, requireStaff, getDashboardStats);

module.exports = router;
