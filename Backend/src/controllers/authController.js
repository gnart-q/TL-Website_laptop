// Xử lý nghiệp vụ Đăng ký, Đăng nhập và Quản lý hồ sơ cá nhân (/api/auth)

const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const pool = require('../config/db');
const { AppError } = require('../middlewares/errorHandler');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Tạo JWT chứa id, email, role và userType (tuyệt đối không lưu password trong payload).
const generateToken = (user) => {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new AppError('Thiếu cấu hình JWT_SECRET trên máy chủ.', 500);
  }

  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      userType: user.userType,
    },
    secret,
    {
      expiresIn: process.env.JWT_EXPIRES_IN || '7d',
    }
  );
};

// ĐĂNG KÝ TÀI KHOẢN KHÁCH HÀNG
const register = async (req, res, next) => {
  try {
    const {
      name,
      hoten,
      email,
      password,
      phone = null,
      sdt = null,
      address = null,
      diachi = null,
    } = req.body;

    const finalName = name ?? hoten;
    const finalPhone = phone ?? sdt;
    const finalAddress = address ?? diachi;

    if (!finalName || !String(finalName).trim()) {
      throw new AppError('Vui lòng nhập họ và tên.', 400);
    }

    const trimmedName = String(finalName).trim();
    if (trimmedName.length > 100) {
      throw new AppError('Họ và tên không được vượt quá 100 ký tự.', 400);
    }

    if (!email || !EMAIL_REGEX.test(String(email).trim())) {
      throw new AppError('Địa chỉ email không hợp lệ.', 400);
    }

    if (!password || String(password).length < 6) {
      throw new AppError('Mật khẩu phải có ít nhất 6 ký tự.', 400);
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const trimmedPhone = finalPhone !== null && finalPhone !== undefined && String(finalPhone).trim() !== ''
      ? String(finalPhone).trim()
      : null;
    const trimmedAddress = finalAddress !== null && finalAddress !== undefined && String(finalAddress).trim() !== ''
      ? String(finalAddress).trim()
      : null;

    if (trimmedPhone && trimmedPhone.length > 15) {
      throw new AppError('Số điện thoại không được vượt quá 15 ký tự.', 400);
    }

    // Kiểm tra email đã tồn tại trong cả customers và staffs chưa
    const [existingCustomers] = await pool.query(
      'SELECT id FROM customers WHERE email = ?',
      [normalizedEmail]
    );
    const [existingStaffs] = await pool.query(
      'SELECT id FROM staffs WHERE email = ?',
      [normalizedEmail]
    );

    if (existingCustomers.length > 0 || existingStaffs.length > 0) {
      throw new AppError('Email này đã được sử dụng. Vui lòng chọn email khác.', 409);
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(String(password), salt);

    const [result] = await pool.query(
      `INSERT INTO customers (name, email, password, phone, address)
       VALUES (?, ?, ?, ?, ?)`,
      [trimmedName, normalizedEmail, hashedPassword, trimmedPhone, trimmedAddress]
    );

    const [newRows] = await pool.query(
      'SELECT id, name, email, phone, address, is_active, created_at FROM customers WHERE id = ?',
      [result.insertId]
    );

    const newUser = {
      ...newRows[0],
      is_active: Boolean(newRows[0].is_active),
      role: 'customer',
      userType: 'customer',
    };
    const token = generateToken(newUser);

    return res.status(201).json({
      success: true,
      message: 'Đăng ký tài khoản thành công.',
      token,
      user: newUser,
    });
  } catch (err) {
    next(err);
  }
};

// ĐĂNG NHẬP HỆ THỐNG (Khách hàng & Nhân viên/Quản trị viên)
const login = async (req, res, next) => {
  try {
    const { email, password, account_type } = req.body;

    if (!email || !password) {
      throw new AppError('Vui lòng nhập đầy đủ email và mật khẩu.', 400);
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    let foundUser = null;

    // Nếu không chỉ định account_type: kiểm tra staffs trước, sau đó kiểm tra customers
    if (!account_type || account_type === 'staff') {
      const [staffRows] = await pool.query(
        'SELECT id, name, email, password, phone, address, created_at FROM staffs WHERE email = ?',
        [normalizedEmail]
      );
      if (staffRows.length > 0) {
        foundUser = { ...staffRows[0], role: 'staff', userType: 'staff' };
      }
    }

    if (!foundUser && (!account_type || account_type === 'customer')) {
      const [customerRows] = await pool.query(
        'SELECT id, name, email, password, phone, address, is_active, created_at FROM customers WHERE email = ?',
        [normalizedEmail]
      );
      if (customerRows.length > 0) {
        foundUser = {
          ...customerRows[0],
          is_active: Boolean(customerRows[0].is_active),
          role: 'customer',
          userType: 'customer',
        };
      }
    }

    if (!foundUser) {
      throw new AppError('Email hoặc mật khẩu không chính xác.', 401);
    }

    const isMatch = await bcrypt.compare(String(password), foundUser.password);
    if (!isMatch) {
      throw new AppError('Email hoặc mật khẩu không chính xác.', 401);
    }

    if (foundUser.role === 'customer' && !foundUser.is_active) {
      throw new AppError('Tài khoản của bạn đã bị khóa. Vui lòng liên hệ nhân viên quản trị.', 403);
    }

    const token = generateToken(foundUser);
    const { password: _, ...safeUser } = foundUser;

    return res.status(200).json({
      success: true,
      message: 'Đăng nhập thành công.',
      token,
      user: safeUser,
    });
  } catch (err) {
    next(err);
  }
};

// LẤY THÔNG TIN HỒ SƠ CÁ NHÂN
const getProfile = async (req, res, next) => {
  try {
    const isStaff = req.user.userType === 'staff';
    const table = isStaff ? 'staffs' : 'customers';
    const selectColumns = isStaff
      ? 'id, name, email, phone, address, created_at'
      : 'id, name, email, phone, address, is_active, created_at';

    const [rows] = await pool.query(
      `SELECT ${selectColumns} FROM ${table} WHERE id = ?`,
      [req.user.id]
    );

    if (rows.length === 0) {
      throw new AppError('Không tìm thấy thông tin người dùng.', 404);
    }

    return res.status(200).json({
      success: true,
      user: {
        ...rows[0],
        ...(isStaff ? {} : { is_active: Boolean(rows[0].is_active) }),
        role: req.user.role,
        userType: req.user.userType,
      },
    });
  } catch (err) {
    next(err);
  }
};

// CẬP NHẬT THÔNG TIN CÁ NHÂN
const updateProfile = async (req, res, next) => {
  try {
    const {
      name,
      hoten,
      phone,
      sdt,
      address,
      diachi,
    } = req.body;

    const finalName = name ?? hoten;
    const finalPhone = phone !== undefined ? phone : sdt;
    const finalAddress = address !== undefined ? address : diachi;

    if (!finalName || !String(finalName).trim()) {
      throw new AppError('Họ và tên không được để trống.', 400);
    }

    const trimmedName = String(finalName).trim();
    if (trimmedName.length > 100) {
      throw new AppError('Họ và tên không được vượt quá 100 ký tự.', 400);
    }

    const trimmedPhone = finalPhone !== undefined && finalPhone !== null && String(finalPhone).trim() !== ''
      ? String(finalPhone).trim()
      : null;
    const trimmedAddress = finalAddress !== undefined && finalAddress !== null && String(finalAddress).trim() !== ''
      ? String(finalAddress).trim()
      : null;

    if (trimmedPhone && trimmedPhone.length > 15) {
      throw new AppError('Số điện thoại không được vượt quá 15 ký tự.', 400);
    }

    const isStaff = req.user.userType === 'staff';
    const table = isStaff ? 'staffs' : 'customers';
    const selectColumns = isStaff
      ? 'id, name, email, phone, address, created_at'
      : 'id, name, email, phone, address, is_active, created_at';

    await pool.query(
      `UPDATE ${table} SET name = ?, phone = ?, address = ? WHERE id = ?`,
      [trimmedName, trimmedPhone, trimmedAddress, req.user.id]
    );

    const [updatedRows] = await pool.query(
      `SELECT ${selectColumns} FROM ${table} WHERE id = ?`,
      [req.user.id]
    );

    return res.status(200).json({
      success: true,
      message: 'Cập nhật thông tin tài khoản thành công.',
      user: {
        ...updatedRows[0],
        ...(isStaff ? {} : { is_active: Boolean(updatedRows[0].is_active) }),
        role: req.user.role,
        userType: req.user.userType,
      },
    });
  } catch (err) {
    next(err);
  }
};

// ĐỔI MẬT KHẨU TÀI KHOẢN HIỆN TẠI
const changePassword = async (req, res, next) => {
  try {
    const { current_password, new_password } = req.body;

    if (!current_password || !new_password) {
      throw new AppError('Vui lòng nhập đầy đủ mật khẩu hiện tại và mật khẩu mới.', 400);
    }

    if (String(new_password).length < 6) {
      throw new AppError('Mật khẩu mới phải có ít nhất 6 ký tự.', 400);
    }

    const table = req.user.userType === 'staff' ? 'staffs' : 'customers';

    const [rows] = await pool.query(
      `SELECT id, password FROM ${table} WHERE id = ?`,
      [req.user.id]
    );

    if (rows.length === 0) {
      throw new AppError('Không tìm thấy tài khoản.', 404);
    }

    const isMatch = await bcrypt.compare(String(current_password), rows[0].password);
    if (!isMatch) {
      throw new AppError('Mật khẩu hiện tại không chính xác.', 400);
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(String(new_password), salt);

    await pool.query(`UPDATE ${table} SET password = ? WHERE id = ?`, [hashedPassword, req.user.id]);

    return res.status(200).json({
      success: true,
      message: 'Đổi mật khẩu thành công.',
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  register,
  login,
  getProfile,
  updateProfile,
  changePassword,
};
