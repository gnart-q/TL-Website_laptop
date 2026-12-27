// Xử lý nghiệp vụ Quản lý Nhà cung cấp (/api/suppliers)

const pool = require('../config/db');
const { AppError } = require('../middlewares/errorHandler');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Chuẩn hóa và kiểm tra dữ liệu đầu vào cho Nhà cung cấp.
const validateSupplierInput = (body) => {
  const { name, email = null, phone = null, address = null, is_active = true } = body;

  if (!name || !String(name).trim()) {
    throw new AppError('Vui lòng nhập tên nhà cung cấp.', 400);
  }

  const trimmedName = String(name).trim();
  if (trimmedName.length > 150) {
    throw new AppError('Tên nhà cung cấp không được vượt quá 150 ký tự.', 400);
  }

  const trimmedEmail = email !== null && email !== undefined && String(email).trim() !== ''
    ? String(email).trim().toLowerCase()
    : null;
  if (trimmedEmail && (!EMAIL_REGEX.test(trimmedEmail) || trimmedEmail.length > 150)) {
    throw new AppError('Địa chỉ email nhà cung cấp không hợp lệ.', 400);
  }

  const trimmedPhone = phone !== null && phone !== undefined && String(phone).trim() !== ''
    ? String(phone).trim()
    : null;
  if (trimmedPhone && trimmedPhone.length > 15) {
    throw new AppError('Số điện thoại nhà cung cấp không được vượt quá 15 ký tự.', 400);
  }

  const trimmedAddress = address !== null && address !== undefined && String(address).trim() !== ''
    ? String(address).trim()
    : null;

  return {
    name: trimmedName,
    email: trimmedEmail,
    phone: trimmedPhone,
    address: trimmedAddress,
    is_active: Boolean(is_active),
  };
};

// LẤY DANH SÁCH NHÀ CUNG CẤP
const getAllSuppliers = async (req, res, next) => {
  try {
    const { is_active, search } = req.query;
    const conditions = [];
    const params = [];

    if (is_active === 'true' || is_active === '1') {
      conditions.push('s.is_active = TRUE');
    } else if (is_active === 'false' || is_active === '0') {
      conditions.push('s.is_active = FALSE');
    }

    if (search && String(search).trim()) {
      const keyword = `%${String(search).trim()}%`;
      conditions.push('(s.name LIKE ? OR s.email LIKE ? OR s.phone LIKE ?)');
      params.push(keyword, keyword, keyword);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [rows] = await pool.query(
      `SELECT
         s.id, s.name, s.email, s.phone, s.address, s.is_active,
         COUNT(ir.id) AS total_receipts,
         COALESCE(SUM(ir.total_amount), 0) AS total_import_value
       FROM suppliers s
       LEFT JOIN import_receipts ir ON s.id = ir.supplier_id
       ${whereClause}
       GROUP BY s.id, s.name, s.email, s.phone, s.address, s.is_active
       ORDER BY s.id DESC`,
      params
    );

    return res.status(200).json({
      success: true,
      suppliers: rows.map((s) => ({
        ...s,
        is_active: Boolean(s.is_active),
        total_receipts: Number(s.total_receipts),
        total_import_value: Number(s.total_import_value),
      })),
    });
  } catch (err) {
    next(err);
  }
};

// LẤY CHI TIẾT MỘT NHÀ CUNG CẤP
const getSupplierById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const [rows] = await pool.query(
      'SELECT id, name, email, phone, address, is_active FROM suppliers WHERE id = ?',
      [id]
    );

    if (rows.length === 0) {
      throw new AppError('Không tìm thấy nhà cung cấp.', 404);
    }

    const [receipts] = await pool.query(
      `SELECT ir.id, ir.staff_id, st.name AS staff_name, ir.import_date, ir.total_amount, ir.note
       FROM import_receipts ir
       INNER JOIN staffs st ON ir.staff_id = st.id
       WHERE ir.supplier_id = ?
       ORDER BY ir.import_date DESC, ir.id DESC`,
      [id]
    );

    return res.status(200).json({
      success: true,
      supplier: {
        ...rows[0],
        is_active: Boolean(rows[0].is_active),
      },
      import_receipts: receipts.map((r) => ({
        ...r,
        total_amount: Number(r.total_amount),
      })),
    });
  } catch (err) {
    next(err);
  }
};

// THÊM NHÀ CUNG CẤP MỚI
const createSupplier = async (req, res, next) => {
  try {
    const data = validateSupplierInput(req.body);

    const [result] = await pool.query(
      'INSERT INTO suppliers (name, email, phone, address, is_active) VALUES (?, ?, ?, ?, ?)',
      [data.name, data.email, data.phone, data.address, data.is_active]
    );

    const [newRows] = await pool.query(
      'SELECT id, name, email, phone, address, is_active FROM suppliers WHERE id = ?',
      [result.insertId]
    );

    return res.status(201).json({
      success: true,
      message: 'Thêm nhà cung cấp thành công.',
      supplier: {
        ...newRows[0],
        is_active: Boolean(newRows[0].is_active),
      },
    });
  } catch (err) {
    next(err);
  }
};

// CẬP NHẬT THÔNG TIN NHÀ CUNG CẤP
const updateSupplier = async (req, res, next) => {
  try {
    const { id } = req.params;

    const [existing] = await pool.query('SELECT id FROM suppliers WHERE id = ?', [id]);
    if (existing.length === 0) {
      throw new AppError('Không tìm thấy nhà cung cấp cần cập nhật.', 404);
    }

    const data = validateSupplierInput(req.body);

    await pool.query(
      'UPDATE suppliers SET name = ?, email = ?, phone = ?, address = ?, is_active = ? WHERE id = ?',
      [data.name, data.email, data.phone, data.address, data.is_active, id]
    );

    const [updatedRows] = await pool.query(
      'SELECT id, name, email, phone, address, is_active FROM suppliers WHERE id = ?',
      [id]
    );

    return res.status(200).json({
      success: true,
      message: 'Cập nhật nhà cung cấp thành công.',
      supplier: {
        ...updatedRows[0],
        is_active: Boolean(updatedRows[0].is_active),
      },
    });
  } catch (err) {
    next(err);
  }
};

// CẬP NHẬT TRẠNG THÁI HỢP TÁC CỦA NHÀ CUNG CẤP (Ẩn / Kích hoạt lại)
const updateSupplierStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { is_active } = req.body;

    if (typeof is_active !== 'boolean') {
      throw new AppError('Giá trị is_active phải là boolean (true hoặc false).', 400);
    }

    const [existing] = await pool.query('SELECT id FROM suppliers WHERE id = ?', [id]);
    if (existing.length === 0) {
      throw new AppError('Không tìm thấy nhà cung cấp.', 404);
    }

    await pool.query('UPDATE suppliers SET is_active = ? WHERE id = ?', [is_active, id]);

    return res.status(200).json({
      success: true,
      message: is_active
        ? 'Đã kích hoạt lại nhà cung cấp.'
        : 'Đã ngừng hợp tác (ẩn) nhà cung cấp.',
    });
  } catch (err) {
    next(err);
  }
};

// NGỪNG HỢP TÁC NHÀ CUNG CẤP (Xóa mềm)
const softDeleteSupplier = async (req, res, next) => {
  try {
    const { id } = req.params;

    const [existing] = await pool.query('SELECT id FROM suppliers WHERE id = ?', [id]);
    if (existing.length === 0) {
      throw new AppError('Không tìm thấy nhà cung cấp.', 404);
    }

    await pool.query('UPDATE suppliers SET is_active = FALSE WHERE id = ?', [id]);

    return res.status(200).json({
      success: true,
      message: 'Đã ngừng hợp tác (ẩn) nhà cung cấp thành công.',
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getAllSuppliers,
  getSupplierById,
  createSupplier,
  updateSupplier,
  updateSupplierStatus,
  softDeleteSupplier,
};
