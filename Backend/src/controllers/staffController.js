// Xử lý nghiệp vụ Quản lý Nhân viên (/api/staffs)

const bcrypt = require('bcryptjs');
const pool = require('../config/db');
const { AppError } = require('../middlewares/errorHandler');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// LẤY DANH SÁCH NHÂN VIÊN (kèm số đơn đã xử lý & số phiếu nhập đã lập)
const getAllStaffs = async (req, res, next) => {
  try {
    const { search } = req.query;
    const conditions = [];
    const params = [];

    if (search && String(search).trim()) {
      const keyword = `%${String(search).trim()}%`;
      conditions.push('(s.name LIKE ? OR s.email LIKE ? OR s.phone LIKE ?)');
      params.push(keyword, keyword, keyword);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [rows] = await pool.query(
      `SELECT
         s.id,
         s.name,
         s.email,
         s.phone,
         s.address,
         s.created_at,
         (SELECT COUNT(*) FROM orders o WHERE o.staff_id = s.id) AS processed_orders,
         (SELECT COUNT(*) FROM import_receipts ir WHERE ir.staff_id = s.id) AS created_imports
       FROM staffs s
       ${whereClause}
       ORDER BY s.created_at DESC, s.id DESC`,
      params
    );

    return res.status(200).json({
      success: true,
      staffs: rows.map((s) => ({
        ...s,
        role: 'staff',
        processed_orders: Number(s.processed_orders),
        created_imports: Number(s.created_imports),
      })),
    });
  } catch (err) {
    next(err);
  }
};

// XEM CHI TIẾT NHÂN VIÊN VÀ LỊCH SỬ THAO TÁC NGHIỆP VỤ (Đơn hàng & Phiếu nhập)
const getStaffById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const [staffRows] = await pool.query(
      'SELECT id, name, email, phone, address, created_at FROM staffs WHERE id = ?',
      [id]
    );

    if (staffRows.length === 0) {
      throw new AppError('Không tìm thấy nhân viên.', 404);
    }

    // Lịch sử xử lý đơn hàng của nhân viên
    const [handledOrders] = await pool.query(
      `SELECT o.id, o.customer_id, c.name AS customer_name, o.total_amount,
              o.payment_method, o.payment_status, o.status, o.order_date
       FROM orders o
       INNER JOIN customers c ON o.customer_id = c.id
       WHERE o.staff_id = ?
       ORDER BY o.order_date DESC, o.id DESC`,
      [id]
    );

    // Lịch sử lập phiếu nhập kho của nhân viên
    const [createdImports] = await pool.query(
      `SELECT ir.id, ir.supplier_id, sup.name AS supplier_name,
              ir.import_date, ir.total_amount, ir.note
       FROM import_receipts ir
       INNER JOIN suppliers sup ON ir.supplier_id = sup.id
       WHERE ir.staff_id = ?
       ORDER BY ir.import_date DESC, ir.id DESC`,
      [id]
    );

    return res.status(200).json({
      success: true,
      staff: { ...staffRows[0], role: 'staff' },
      history: {
        orders: handledOrders.map((o) => ({
          ...o,
          total_amount: Number(o.total_amount),
        })),
        import_receipts: createdImports.map((ir) => ({
          ...ir,
          total_amount: Number(ir.total_amount),
        })),
      },
    });
  } catch (err) {
    next(err);
  }
};

// THÊM TÀI KHOẢN NHÂN VIÊN MỚI
const createStaff = async (req, res, next) => {
  try {
    const { name, email, password, phone = null, address = null } = req.body;

    if (!name || !String(name).trim()) {
      throw new AppError('Vui lòng nhập họ và tên nhân viên.', 400);
    }

    const trimmedName = String(name).trim();
    if (trimmedName.length > 100) {
      throw new AppError('Tên nhân viên không được vượt quá 100 ký tự.', 400);
    }

    if (!email || !EMAIL_REGEX.test(String(email).trim())) {
      throw new AppError('Địa chỉ email không hợp lệ.', 400);
    }

    if (!password || String(password).length < 6) {
      throw new AppError('Mật khẩu phải có ít nhất 6 ký tự.', 400);
    }

    const normalizedEmail = String(email).trim().toLowerCase();
    const trimmedPhone = phone !== null && phone !== undefined && String(phone).trim() !== ''
      ? String(phone).trim()
      : null;
    const trimmedAddress = address !== null && address !== undefined && String(address).trim() !== ''
      ? String(address).trim()
      : null;

    if (trimmedPhone && trimmedPhone.length > 15) {
      throw new AppError('Số điện thoại không được vượt quá 15 ký tự.', 400);
    }

    const [existingStaffs] = await pool.query('SELECT id FROM staffs WHERE email = ?', [normalizedEmail]);
    const [existingCustomers] = await pool.query('SELECT id FROM customers WHERE email = ?', [normalizedEmail]);

    if (existingStaffs.length > 0 || existingCustomers.length > 0) {
      throw new AppError('Email này đã được sử dụng trong hệ thống.', 409);
    }

    const salt = await bcrypt.genSalt(10);
    const hashedPassword = await bcrypt.hash(String(password), salt);

    const [result] = await pool.query(
      'INSERT INTO staffs (name, email, password, phone, address) VALUES (?, ?, ?, ?, ?)',
      [trimmedName, normalizedEmail, hashedPassword, trimmedPhone, trimmedAddress]
    );

    const [newRows] = await pool.query(
      'SELECT id, name, email, phone, address, created_at FROM staffs WHERE id = ?',
      [result.insertId]
    );

    return res.status(201).json({
      success: true,
      message: 'Thêm tài khoản nhân viên thành công.',
      staff: { ...newRows[0], role: 'staff' },
    });
  } catch (err) {
    next(err);
  }
};

// CẬP NHẬT THÔNG TIN NHÂN VIÊN
const updateStaff = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, phone = null, address = null } = req.body;

    const [existing] = await pool.query('SELECT id FROM staffs WHERE id = ?', [id]);
    if (existing.length === 0) {
      throw new AppError('Không tìm thấy nhân viên cần cập nhật.', 404);
    }

    if (!name || !String(name).trim()) {
      throw new AppError('Họ và tên nhân viên không được để trống.', 400);
    }

    const trimmedName = String(name).trim();
    if (trimmedName.length > 100) {
      throw new AppError('Tên nhân viên không được vượt quá 100 ký tự.', 400);
    }

    const trimmedPhone = phone !== null && phone !== undefined && String(phone).trim() !== ''
      ? String(phone).trim()
      : null;
    const trimmedAddress = address !== null && address !== undefined && String(address).trim() !== ''
      ? String(address).trim()
      : null;

    if (trimmedPhone && trimmedPhone.length > 15) {
      throw new AppError('Số điện thoại không được vượt quá 15 ký tự.', 400);
    }

    await pool.query(
      'UPDATE staffs SET name = ?, phone = ?, address = ? WHERE id = ?',
      [trimmedName, trimmedPhone, trimmedAddress, id]
    );

    const [updatedRows] = await pool.query(
      'SELECT id, name, email, phone, address, created_at FROM staffs WHERE id = ?',
      [id]
    );

    return res.status(200).json({
      success: true,
      message: 'Cập nhật thông tin nhân viên thành công.',
      staff: { ...updatedRows[0], role: 'staff' },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getAllStaffs,
  getStaffById,
  createStaff,
  updateStaff,
};
