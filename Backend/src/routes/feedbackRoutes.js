// Định tuyến các API Đánh giá sản phẩm (/api/feedback)

const express = require('express');
const router = express.Router();

const {
  getProductFeedback,
  createFeedback,
  getAllFeedbackAdmin,
  deleteFeedback,
} = require('../controllers/feedbackController');

const { verifyToken, requireStaff, requireCustomer } = require('../middlewares/authMiddleware');

router.get('/admin', verifyToken, requireStaff, getAllFeedbackAdmin);
router.get('/product/:productId', getProductFeedback);
router.get('/', getProductFeedback);
router.post('/', verifyToken, requireCustomer, createFeedback);
router.delete('/:id', verifyToken, deleteFeedback);

module.exports = router;
