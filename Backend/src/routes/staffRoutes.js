// Định tuyến các API Quản lý Nhân viên (/api/staffs)

const express = require('express');
const router = express.Router();

const {
  getAllStaffs,
  getStaffById,
  createStaff,
  updateStaff,
} = require('../controllers/staffController');

const { verifyToken, requireStaff } = require('../middlewares/authMiddleware');

router.use(verifyToken, requireStaff);

router.get('/', getAllStaffs);
router.get('/:id', getStaffById);
router.post('/', createStaff);
router.put('/:id', updateStaff);

module.exports = router;
