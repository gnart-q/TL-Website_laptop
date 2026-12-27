// Middleware xác thực JWT và phân quyền (Customer / Staff)

const jwt = require('jsonwebtoken');
const pool = require('../config/db');

// Truy vấn thông tin người dùng hiện tại từ bảng tương ứng (staffs hoặc customers).
const loadUserFromToken = async (decoded) => {
  const isStaff = decoded.userType === 'staff' || decoded.role === 'staff';
  const table = isStaff ? 'staffs' : 'customers';
  const role = isStaff ? 'staff' : 'customer';
  const userType = isStaff ? 'staff' : 'customer';
  const selectColumns = isStaff
    ? 'id, name, email, phone, address, created_at'
    : 'id, name, email, phone, address, is_active, created_at';

  const [rows] = await pool.query(
    `SELECT ${selectColumns} FROM ${table} WHERE id = ?`,
    [decoded.id]
  );

  if (rows.length === 0) {
    return null;
  }

  return {
    ...rows[0],
    ...(isStaff ? {} : { is_active: Boolean(rows[0].is_active) }),
    role,
    userType,
  };
};

// Middleware 1: verifyToken (Xác thực đăng nhập bắt buộc)
const verifyToken = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({
        success: false,
        message: 'Vui lòng đăng nhập để tiếp tục.',
      });
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Không tìm thấy token xác thực.',
      });
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      return res.status(500).json({
        success: false,
        message: 'Thiếu cấu hình JWT_SECRET trên máy chủ.',
      });
    }

    const decoded = jwt.verify(token, secret);
    const user = await loadUserFromToken(decoded);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Tài khoản không tồn tại hoặc phiên đăng nhập không hợp lệ.',
      });
    }

    if (user.role === 'customer' && user.is_active === false) {
      return res.status(403).json({
        success: false,
        message: 'Tài khoản của bạn đã bị khóa. Vui lòng liên hệ nhân viên quản trị.',
      });
    }

    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
      });
    }

    if (err.name === 'JsonWebTokenError') {
      return res.status(401).json({
        success: false,
        message: 'Token xác thực không hợp lệ.',
      });
    }

    next(err);
  }
};

// Middleware tùy chọn: optionalAuth
const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    const secret = process.env.JWT_SECRET;

    if (!authHeader || !authHeader.startsWith('Bearer ') || !secret) {
      req.user = null;
      return next();
    }

    const token = authHeader.split(' ')[1];
    if (!token) {
      req.user = null;
      return next();
    }

    const decoded = jwt.verify(token, secret);
    const user = await loadUserFromToken(decoded);
    req.user = user && !(user.role === 'customer' && user.is_active === false) ? user : null;
    next();
  } catch {
    req.user = null;
    next();
  }
};

// Middleware 2: requireStaff (Phân quyền Nhân viên quản trị)
const requireStaff = (req, res, next) => {
  if (!req.user || req.user.role !== 'staff') {
    return res.status(403).json({
      success: false,
      message: 'Bạn không có quyền truy cập chức năng quản trị.',
    });
  }
  next();
};

// Middleware 3: requireCustomer (Phân quyền Khách hàng)
const requireCustomer = (req, res, next) => {
  if (!req.user || req.user.role !== 'customer') {
    return res.status(403).json({
      success: false,
      message: 'Chức năng này chỉ dành cho tài khoản khách hàng.',
    });
  }
  next();
};

module.exports = {
  verifyToken,
  optionalAuth,
  requireStaff,
  requireCustomer,
};
