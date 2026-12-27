// Định tuyến các API quản lý Giỏ hàng (/api/cart)

const express = require('express');
const router = express.Router();

const {
  getCart,
  calculateSelectedCart,
  addToCart,
  updateCartItem,
  removeFromCart,
  clearCart,
} = require('../controllers/cartController');

const { verifyToken, requireCustomer } = require('../middlewares/authMiddleware');

router.use(verifyToken, requireCustomer);

router.get('/', getCart);
router.post('/calculate', calculateSelectedCart);
router.post('/', addToCart);
router.put('/:productId', updateCartItem);
router.delete('/:productId', removeFromCart);
router.delete('/', clearCart);

module.exports = router;
