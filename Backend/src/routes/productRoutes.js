// Định tuyến các API quản lý và tra cứu Sản phẩm (/api/products)

const express = require('express');
const router = express.Router();

const {
  getProducts,
  getAdminProducts,
  getProductById,
  createProduct,
  updateProduct,
  updateProductStatus,
  softDeleteProduct,
  uploadProductImage,
} = require('../controllers/productController');

const {
  getProductFeedback,
  createFeedback,
} = require('../controllers/feedbackController');

const { verifyToken, requireStaff, requireCustomer } = require('../middlewares/authMiddleware');

router.get('/', getProducts);
router.get('/admin', verifyToken, requireStaff, getAdminProducts);
router.post('/upload-image', verifyToken, requireStaff, uploadProductImage);
router.get('/:productId/feedback', getProductFeedback);
router.post('/:productId/feedback', verifyToken, requireCustomer, createFeedback);
router.get('/:id', getProductById);
router.post('/', verifyToken, requireStaff, createProduct);
router.put('/:id', verifyToken, requireStaff, updateProduct);
router.patch('/:id/status', verifyToken, requireStaff, updateProductStatus);
router.delete('/:id', verifyToken, requireStaff, softDeleteProduct);

module.exports = router;
