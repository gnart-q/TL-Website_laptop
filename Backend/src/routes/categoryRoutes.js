// Định tuyến API Danh mục laptop (/api/categories)
const express = require('express');
const router = express.Router();

const {
  getAllCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
  uploadCategoryImage,
} = require('../controllers/categoryController');
const { verifyToken, requireStaff } = require('../middlewares/authMiddleware');

router.get('/', getAllCategories);
router.get('/:id', getCategoryById);
router.post('/upload-image', verifyToken, requireStaff, uploadCategoryImage);
router.post('/', verifyToken, requireStaff, createCategory);
router.put('/:id', verifyToken, requireStaff, updateCategory);
router.delete('/:id', verifyToken, requireStaff, deleteCategory);

module.exports = router;
