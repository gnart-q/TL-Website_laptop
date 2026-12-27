// Định tuyến các API Quản lý Nhập kho (/api/imports)

const express = require('express');
const router = express.Router();

const {
  createImportReceipt,
  getAllImportReceipts,
  getImportReceiptById,
} = require('../controllers/importController');

const { verifyToken, requireStaff } = require('../middlewares/authMiddleware');

router.use(verifyToken, requireStaff);

router.get('/', getAllImportReceipts);
router.get('/:id', getImportReceiptById);
router.post('/', createImportReceipt);

module.exports = router;
