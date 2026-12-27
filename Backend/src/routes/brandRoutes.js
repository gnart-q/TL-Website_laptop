// Định tuyến API Thương hiệu laptop (/api/brands)
const express = require('express');
const router = express.Router();

const {
  getAllBrands,
  getBrandById,
  createBrand,
  updateBrand,
  deleteBrand,
  uploadBrandImage,
} = require('../controllers/brandController');
const { verifyToken, requireStaff } = require('../middlewares/authMiddleware');

router.get('/', getAllBrands);
router.get('/:id', getBrandById);
router.post('/upload-image', verifyToken, requireStaff, uploadBrandImage);
router.post('/', verifyToken, requireStaff, createBrand);
router.put('/:id', verifyToken, requireStaff, updateBrand);
router.delete('/:id', verifyToken, requireStaff, deleteBrand);

module.exports = router;
