// Định tuyến các API Đặt hàng, Xem lịch sử và Quản lý đơn hàng (/api/orders)

const express = require('express');
const router = express.Router();

const {
  createOrder,
  switchOrderToCod,
  getMyOrders,
  getOrderById,
  getAllOrders,
  updateOrderStatus,
} = require('../controllers/orderController');

const { verifyToken, requireStaff, requireCustomer } = require('../middlewares/authMiddleware');

router.use(verifyToken);

router.post('/', requireCustomer, createOrder);
router.get('/my-orders', requireCustomer, getMyOrders);
router.get('/', requireStaff, getAllOrders);
router.get('/:id', getOrderById);
router.patch('/:id/payment-method', requireCustomer, switchOrderToCod);
router.patch('/:id/status', requireStaff, updateOrderStatus);

module.exports = router;
