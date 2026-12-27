// Định tuyến các API Quản lý Nhà cung cấp (/api/suppliers)

const express = require('express');
const router = express.Router();

const {
  getAllSuppliers,
  getSupplierById,
  createSupplier,
  updateSupplier,
  updateSupplierStatus,
  softDeleteSupplier,
} = require('../controllers/supplierController');

const { verifyToken, requireStaff } = require('../middlewares/authMiddleware');

router.use(verifyToken, requireStaff);

router.get('/', getAllSuppliers);
router.get('/:id', getSupplierById);
router.post('/', createSupplier);
router.put('/:id', updateSupplier);
router.patch('/:id/status', updateSupplierStatus);
router.delete('/:id', softDeleteSupplier);

module.exports = router;
