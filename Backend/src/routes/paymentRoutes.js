// Định tuyến các API Thanh toán trực tuyến VNPay / MoMo Sandbox (/api/payments)

const express = require('express');
const router = express.Router();

const {
  createPaymentUrl,
  handleVnpayReturn,
  handleVnpayIpn,
  handleMomoCallback,
  sandboxCheckoutInfo,
  sandboxConfirmPayment,
} = require('../controllers/paymentController');

const { verifyToken, requireCustomer } = require('../middlewares/authMiddleware');

router.post('/create-url', verifyToken, requireCustomer, createPaymentUrl);
router.get('/vnpay-return', handleVnpayReturn);
router.get('/vnpay-ipn', handleVnpayIpn);
router.get('/momo-return', handleMomoCallback);
router.post('/momo-ipn', handleMomoCallback);
router.get('/sandbox-checkout', sandboxCheckoutInfo);
router.post('/sandbox-confirm', verifyToken, requireCustomer, sandboxConfirmPayment);

module.exports = router;
