// Xử lý nghiệp vụ Quản lý Khách hàng dành cho Nhân viên (/api/customers, /api/users)

const pool = require('../config/db');
const { AppError } = require('../middlewares/errorHandler');

// LẤY DANH SÁCH KHÁCH HÀNG
const getAllCustomers = async (req, res, next) => {
  try {
    const { search, is_active } = req.query;
    const conditions = [];
    const params = [];

    if (is_active === 'true' || is_active === '1') {
      conditions.push('c.is_active = TRUE');
    } else if (is_active === 'false' || is_active === '0') {
      conditions.push('c.is_active = FALSE');
    }

    if (search && String(search).trim()) {
      const keyword = `%${String(search).trim()}%`;
      conditions.push('(c.name LIKE ? OR c.email LIKE ? OR c.phone LIKE ?)');
      params.push(keyword, keyword, keyword);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [rows] = await pool.query(
      `SELECT
         c.id,
         c.name,
         c.email,
         c.phone,
         c.address,
         c.is_active,
         c.created_at,
         COUNT(o.id) AS total_orders,
         COALESCE(SUM(CASE WHEN o.status = 'confirmed' THEN o.total_amount ELSE 0 END), 0) AS total_spent
       FROM customers c
       LEFT JOIN orders o ON c.id = o.customer_id
       ${whereClause}
       GROUP BY c.id, c.name, c.email, c.phone, c.address, c.is_active, c.created_at
       ORDER BY c.created_at DESC, c.id DESC`,
      params
    );

    const customers = rows.map((c) => ({
      ...c,
      is_active: Boolean(c.is_active),
      role: 'customer',
      total_orders: Number(c.total_orders),
      total_spent: Number(c.total_spent),
    }));

    return res.status(200).json({
      success: true,
      customers,
      users: customers,
    });
  } catch (err) {
    next(err);
  }
};

// XEM CHI TIẾT MỘT KHÁCH HÀNG VÀ LỊCH SỬ ĐƠN HÀNG
const getCustomerById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const [customerRows] = await pool.query(
      `SELECT id, name, email, phone, address, is_active, created_at
       FROM customers
       WHERE id = ?`,
      [id]
    );

    if (customerRows.length === 0) {
      throw new AppError('Không tìm thấy khách hàng.', 404);
    }

    const [orders] = await pool.query(
      `SELECT id, staff_id, total_amount, payment_method, payment_status,
              transaction_id, shipping_address, recipient_phone, status, order_date
       FROM orders
       WHERE customer_id = ?
       ORDER BY order_date DESC, id DESC`,
      [id]
    );

    const customer = {
      ...customerRows[0],
      is_active: Boolean(customerRows[0].is_active),
      role: 'customer',
    };

    return res.status(200).json({
      success: true,
      customer,
      user: customer,
      orders: orders.map((o) => ({
        ...o,
        total_amount: Number(o.total_amount),
      })),
    });
  } catch (err) {
    next(err);
  }
};

// CẬP NHẬT THÔNG TIN KHÁCH HÀNG
const updateCustomer = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, phone = null, address = null, is_active } = req.body;

    const [existing] = await pool.query(
      'SELECT id, is_active FROM customers WHERE id = ?',
      [id]
    );
    if (existing.length === 0) {
      throw new AppError('Không tìm thấy khách hàng cần cập nhật.', 404);
    }

    if (!name || !String(name).trim()) {
      throw new AppError('Tên khách hàng không được để trống.', 400);
    }

    const trimmedName = String(name).trim();
    if (trimmedName.length > 100) {
      throw new AppError('Tên khách hàng không được vượt quá 100 ký tự.', 400);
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

    if (is_active !== undefined && typeof is_active !== 'boolean') {
      throw new AppError('Giá trị is_active phải là boolean (true hoặc false).', 400);
    }

    const nextIsActive = is_active !== undefined ? is_active : Boolean(existing[0].is_active);

    await pool.query(
      'UPDATE customers SET name = ?, phone = ?, address = ?, is_active = ? WHERE id = ?',
      [trimmedName, trimmedPhone, trimmedAddress, nextIsActive, id]
    );

    const [updatedRows] = await pool.query(
      'SELECT id, name, email, phone, address, is_active, created_at FROM customers WHERE id = ?',
      [id]
    );

    const customer = {
      ...updatedRows[0],
      is_active: Boolean(updatedRows[0].is_active),
      role: 'customer',
    };

    return res.status(200).json({
      success: true,
      message: 'Cập nhật thông tin khách hàng thành công.',
      customer,
      user: customer,
    });
  } catch (err) {
    next(err);
  }
};

// KHÓA / MỞ KHÓA TÀI KHOẢN KHÁCH HÀNG
const updateCustomerStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { is_active } = req.body;

    if (typeof is_active !== 'boolean') {
      throw new AppError('Giá trị is_active phải là boolean (true hoặc false).', 400);
    }

    const [existing] = await pool.query('SELECT id FROM customers WHERE id = ?', [id]);
    if (existing.length === 0) {
      throw new AppError('Không tìm thấy khách hàng.', 404);
    }

    await pool.query('UPDATE customers SET is_active = ? WHERE id = ?', [is_active, id]);

    const [updatedRows] = await pool.query(
      'SELECT id, name, email, phone, address, is_active, created_at FROM customers WHERE id = ?',
      [id]
    );

    const customer = {
      ...updatedRows[0],
      is_active: Boolean(updatedRows[0].is_active),
      role: 'customer',
    };

    return res.status(200).json({
      success: true,
      message: is_active
        ? 'Đã mở khóa tài khoản khách hàng.'
        : 'Đã khóa tài khoản khách hàng.',
      customer,
      user: customer,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getAllCustomers,
  getCustomerById,
  updateCustomer,
  updateCustomerStatus,
  getAllUsers: getAllCustomers,
  getUserById: getCustomerById,
};
