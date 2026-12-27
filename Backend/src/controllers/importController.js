// Xử lý nghiệp vụ Lập phiếu nhập kho & Tra cứu lịch sử nhập (/api/imports)

const pool = require('../config/db');
const { AppError } = require('../middlewares/errorHandler');

// LẬP PHIẾU NHẬP KHO MỚI (Cộng tồn kho tự động trong MySQL Transaction)
const createImportReceipt = async (req, res, next) => {
  const connection = await pool.getConnection();

  try {
    const { supplier_id, note = null, items } = req.body;

    const parsedSupplierId = Number(supplier_id);
    if (!Number.isInteger(parsedSupplierId) || parsedSupplierId <= 0) {
      throw new AppError('Vui lòng chọn nhà cung cấp hợp lệ.', 400);
    }

    if (!Array.isArray(items) || items.length === 0) {
      throw new AppError('Danh sách sản phẩm nhập kho không được để trống.', 400);
    }

    // Kiểm tra và chuẩn hóa từng dòng sản phẩm nhập
    const normalizedItems = [];
    const productIdSet = new Set();

    for (const item of items) {
      const productId = Number(item.product_id);
      const quantity = Number(item.quantity);
      const unitCost = Number(item.unit_cost);

      if (!Number.isInteger(productId) || productId <= 0) {
        throw new AppError('Mã sản phẩm trong chi tiết phiếu nhập không hợp lệ.', 400);
      }
      if (!Number.isInteger(quantity) || quantity <= 0) {
        throw new AppError('Số lượng nhập của từng sản phẩm phải là số nguyên dương (> 0).', 400);
      }
      if (Number.isNaN(unitCost) || unitCost <= 0) {
        throw new AppError('Đơn giá nhập của từng sản phẩm phải lớn hơn 0.', 400);
      }
      if (productIdSet.has(productId)) {
        throw new AppError(`Sản phẩm #${productId} bị trùng lặp nhiều dòng trong cùng phiếu nhập.`, 400);
      }

      productIdSet.add(productId);
      normalizedItems.push({ product_id: productId, quantity, unit_cost: unitCost });
    }

    await connection.beginTransaction();

    // Kiểm tra nhà cung cấp tồn tại và đang hợp tác
    const [supplierRows] = await connection.query(
      'SELECT id, name, is_active FROM suppliers WHERE id = ?',
      [parsedSupplierId]
    );

    if (supplierRows.length === 0) {
      throw new AppError('Nhà cung cấp đã chọn không tồn tại.', 404);
    }
    if (!supplierRows[0].is_active) {
      throw new AppError('Nhà cung cấp đã ngừng hợp tác, không thể lập phiếu nhập.', 400);
    }

    // Khóa và xác minh toàn bộ sản phẩm nhập tồn tại trong DB
    const productIds = [...productIdSet];
    const placeholders = productIds.map(() => '?').join(', ');
    const [productRows] = await connection.query(
      `SELECT id, name, stock_quantity FROM products WHERE id IN (${placeholders}) FOR UPDATE`,
      productIds
    );

    if (productRows.length !== productIds.length) {
      throw new AppError('Một số sản phẩm trong phiếu nhập không tồn tại.', 400);
    }

    const totalAmount = normalizedItems.reduce(
      (sum, item) => sum + item.quantity * item.unit_cost,
      0
    );

    const trimmedNote = note !== null && note !== undefined && String(note).trim() !== ''
      ? String(note).trim()
      : null;

    // Tạo bản ghi phiếu nhập kho (gắn staff_id của nhân viên đang đăng nhập)
    const [receiptResult] = await connection.query(
      `INSERT INTO import_receipts (supplier_id, staff_id, total_amount, note)
       VALUES (?, ?, ?, ?)`,
      [parsedSupplierId, req.user.id, totalAmount, trimmedNote]
    );
    const receiptId = receiptResult.insertId;

    // Lưu từng dòng chi tiết vào import_details (cột receipts_id) và cộng dồn stock_quantity
    for (const item of normalizedItems) {
      await connection.query(
        `INSERT INTO import_details (product_id, receipts_id, quantity, unit_cost)
         VALUES (?, ?, ?, ?)`,
        [item.product_id, receiptId, item.quantity, item.unit_cost]
      );

      await connection.query(
        'UPDATE products SET stock_quantity = stock_quantity + ? WHERE id = ?',
        [item.quantity, item.product_id]
      );
    }

    await connection.commit();

    const [createdRows] = await pool.query(
      `SELECT ir.id, ir.supplier_id, s.name AS supplier_name,
              ir.staff_id, st.name AS staff_name,
              ir.import_date, ir.total_amount, ir.note
       FROM import_receipts ir
       INNER JOIN suppliers s ON ir.supplier_id = s.id
       INNER JOIN staffs st ON ir.staff_id = st.id
       WHERE ir.id = ?`,
      [receiptId]
    );

    return res.status(201).json({
      success: true,
      message: 'Lập phiếu nhập kho và cập nhật tồn kho thành công.',
      import_receipt: {
        ...createdRows[0],
        total_amount: Number(createdRows[0].total_amount),
        items: normalizedItems,
      },
    });
  } catch (err) {
    await connection.rollback();
    next(err);
  } finally {
    connection.release();
  }
};

// TRA CỨU DANH SÁCH PHIẾU NHẬP KHO
const getAllImportReceipts = async (req, res, next) => {
  try {
    const { supplier_id, staff_id, from, to, search } = req.query;
    const conditions = [];
    const params = [];

    if (supplier_id) {
      conditions.push('ir.supplier_id = ?');
      params.push(Number(supplier_id));
    }

    if (staff_id) {
      conditions.push('ir.staff_id = ?');
      params.push(Number(staff_id));
    }

    if (from && /^\d{4}-\d{2}-\d{2}$/.test(String(from).trim())) {
      conditions.push('DATE(ir.import_date) >= ?');
      params.push(String(from).trim());
    }

    if (to && /^\d{4}-\d{2}-\d{2}$/.test(String(to).trim())) {
      conditions.push('DATE(ir.import_date) <= ?');
      params.push(String(to).trim());
    }

    if (search && String(search).trim()) {
      const keyword = `%${String(search).trim()}%`;
      conditions.push('(CAST(ir.id AS CHAR) LIKE ? OR s.name LIKE ? OR st.name LIKE ? OR ir.note LIKE ?)');
      params.push(keyword, keyword, keyword, keyword);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [rows] = await pool.query(
      `SELECT
         ir.id,
         ir.supplier_id,
         s.name AS supplier_name,
         ir.staff_id,
         st.name AS staff_name,
         ir.import_date,
         ir.total_amount,
         ir.note,
         COUNT(id_det.id) AS item_count,
         COALESCE(SUM(id_det.quantity), 0) AS total_quantity
       FROM import_receipts ir
       INNER JOIN suppliers s ON ir.supplier_id = s.id
       INNER JOIN staffs st ON ir.staff_id = st.id
       LEFT JOIN import_details id_det ON ir.id = id_det.receipts_id
       ${whereClause}
       GROUP BY ir.id, ir.supplier_id, s.name, ir.staff_id, st.name, ir.import_date, ir.total_amount, ir.note
       ORDER BY ir.import_date DESC, ir.id DESC`,
      params
    );

    return res.status(200).json({
      success: true,
      import_receipts: rows.map((r) => ({
        ...r,
        total_amount: Number(r.total_amount),
        item_count: Number(r.item_count),
        total_quantity: Number(r.total_quantity),
      })),
    });
  } catch (err) {
    next(err);
  }
};

// XEM CHI TIẾT MỘT PHIẾU NHẬP KHO
const getImportReceiptById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const [receiptRows] = await pool.query(
      `SELECT
         ir.id,
         ir.supplier_id,
         s.name AS supplier_name,
         s.phone AS supplier_phone,
         s.email AS supplier_email,
         ir.staff_id,
         st.name AS staff_name,
         st.email AS staff_email,
         ir.import_date,
         ir.total_amount,
         ir.note
       FROM import_receipts ir
       INNER JOIN suppliers s ON ir.supplier_id = s.id
       INNER JOIN staffs st ON ir.staff_id = st.id
       WHERE ir.id = ?`,
      [id]
    );

    if (receiptRows.length === 0) {
      throw new AppError('Không tìm thấy phiếu nhập kho.', 404);
    }

    const [details] = await pool.query(
      `SELECT
         d.id,
         d.product_id,
         d.receipts_id,
         d.quantity,
         d.unit_cost,
         p.name AS product_name,
         p.image_url,
         b.name AS brand_name
       FROM import_details d
       INNER JOIN products p ON d.product_id = p.id
       LEFT JOIN brands b ON p.brand_id = b.id
       WHERE d.receipts_id = ?`,
      [id]
    );

    return res.status(200).json({
      success: true,
      import_receipt: {
        ...receiptRows[0],
        total_amount: Number(receiptRows[0].total_amount),
        details: details.map((d) => ({
          ...d,
          unit_cost: Number(d.unit_cost),
          subtotal: Number(d.unit_cost) * d.quantity,
        })),
      },
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  createImportReceipt,
  getAllImportReceipts,
  getImportReceiptById,
};
