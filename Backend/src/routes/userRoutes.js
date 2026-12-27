// Định tuyến API Quản lý Khách hàng cho Nhân viên (/api/customers, /api/users)

const express = require('express');
const router = express.Router();

const {
  getAllCustomers,
  getCustomerById,
  updateCustomer,
  updateCustomerStatus,
} = require('../controllers/userController');

const { verifyToken, requireStaff } = require('../middlewares/authMiddleware');

router.use(verifyToken, requireStaff);

router.get('/', getAllCustomers);
router.get('/:id', getCustomerById);
router.put('/:id', updateCustomer);
router.patch('/:id/status', updateCustomerStatus);

module.exports = router;
