// Xử lý nghiệp vụ quản lý Thương hiệu laptop (/api/brands)

const pool = require('../config/db');
const { AppError } = require('../middlewares/errorHandler');
const { normalizeImgUrl, saveBase64Image } = require('../utils/imageUpload');

// LẤY DANH SÁCH TẤT CẢ THƯƠNG HIỆU
const getAllBrands = async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT 
         b.id,
         b.name,
         b.\`desc\`,
         b.img,
         COUNT(CASE WHEN p.is_active = TRUE THEN 1 END) AS product_count
       FROM brands b
       LEFT JOIN products p ON b.id = p.brand_id
       GROUP BY b.id, b.name, b.\`desc\`, b.img
       ORDER BY b.id ASC`
    );

    return res.status(200).json({
      success: true,
      brands: rows.map((b) => ({
        ...b,
        product_count: Number(b.product_count),
      })),
    });
  } catch (err) {
    next(err);
  }
};

// LẤY CHI TIẾT MỘT THƯƠNG HIỆU THEO ID
const getBrandById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const [rows] = await pool.query(
      'SELECT id, name, `desc`, img FROM brands WHERE id = ?',
      [id]
    );

    if (rows.length === 0) {
      throw new AppError('Không tìm thấy thương hiệu.', 404);
    }

    return res.status(200).json({
      success: true,
      brand: rows[0],
    });
  } catch (err) {
    next(err);
  }
};

// THÊM THƯƠNG HIỆU MỚI
const createBrand = async (req, res, next) => {
  try {
    const rawName = req.body.name ?? req.body.ten;
    const rawDesc = req.body.desc !== undefined ? req.body.desc : req.body.mota;
    const normalizedImg = normalizeImgUrl(req.body.img);

    if (!rawName || !String(rawName).trim()) {
      throw new AppError('Vui lòng nhập tên thương hiệu.', 400);
    }

    const trimmedName = String(rawName).trim();
    if (trimmedName.length > 100) {
      throw new AppError('Tên thương hiệu không được vượt quá 100 ký tự.', 400);
    }

    const trimmedDesc = rawDesc !== undefined && rawDesc !== null && String(rawDesc).trim() !== ''
      ? String(rawDesc).trim()
      : null;

    const [existing] = await pool.query(
      'SELECT id FROM brands WHERE name = ?',
      [trimmedName]
    );

    if (existing.length > 0) {
      throw new AppError('Tên thương hiệu này đã tồn tại.', 409);
    }

    const [result] = await pool.query(
      'INSERT INTO brands (name, `desc`, img) VALUES (?, ?, ?)',
      [trimmedName, trimmedDesc, normalizedImg]
    );

    const [newRows] = await pool.query(
      'SELECT id, name, `desc`, img FROM brands WHERE id = ?',
      [result.insertId]
    );

    return res.status(201).json({
      success: true,
      message: 'Thêm thương hiệu thành công.',
      brand: newRows[0],
    });
  } catch (err) {
    next(err);
  }
};

// CẬP NHẬT THÔNG TIN THƯƠNG HIỆU
const updateBrand = async (req, res, next) => {
  try {
    const { id } = req.params;
    const rawName = req.body.name ?? req.body.ten;
    const rawDesc = req.body.desc !== undefined ? req.body.desc : req.body.mota;
    const normalizedImg = normalizeImgUrl(req.body.img);

    const [existingBrand] = await pool.query('SELECT id FROM brands WHERE id = ?', [id]);
    if (existingBrand.length === 0) {
      throw new AppError('Không tìm thấy thương hiệu cần cập nhật.', 404);
    }

    if (!rawName || !String(rawName).trim()) {
      throw new AppError('Tên thương hiệu không được để trống.', 400);
    }

    const trimmedName = String(rawName).trim();
    if (trimmedName.length > 100) {
      throw new AppError('Tên thương hiệu không được vượt quá 100 ký tự.', 400);
    }

    const trimmedDesc = rawDesc !== undefined && rawDesc !== null && String(rawDesc).trim() !== ''
      ? String(rawDesc).trim()
      : null;

    const [duplicate] = await pool.query(
      'SELECT id FROM brands WHERE name = ? AND id <> ?',
      [trimmedName, id]
    );

    if (duplicate.length > 0) {
      throw new AppError('Tên thương hiệu này đã được sử dụng bởi thương hiệu khác.', 409);
    }

    await pool.query(
      'UPDATE brands SET name = ?, `desc` = ?, img = ? WHERE id = ?',
      [trimmedName, trimmedDesc, normalizedImg, id]
    );

    const [updatedRows] = await pool.query(
      'SELECT id, name, `desc`, img FROM brands WHERE id = ?',
      [id]
    );

    return res.status(200).json({
      success: true,
      message: 'Cập nhật thương hiệu thành công.',
      brand: updatedRows[0],
    });
  } catch (err) {
    next(err);
  }
};

// XÓA THƯƠNG HIỆU
const deleteBrand = async (req, res, next) => {
  try {
    const { id } = req.params;

    const [existingBrand] = await pool.query('SELECT id FROM brands WHERE id = ?', [id]);
    if (existingBrand.length === 0) {
      throw new AppError('Không tìm thấy thương hiệu cần xóa.', 404);
    }

    const [productCountRows] = await pool.query(
      'SELECT COUNT(*) AS total FROM products WHERE brand_id = ?',
      [id]
    );

    if (productCountRows[0].total > 0) {
      throw new AppError(
        'Không thể xóa thương hiệu vì vẫn còn sản phẩm thuộc thương hiệu này.',
        400
      );
    }

    await pool.query('DELETE FROM brands WHERE id = ?', [id]);

    return res.status(200).json({
      success: true,
      message: 'Xóa thương hiệu thành công.',
    });
  } catch (err) {
    next(err);
  }
};

// TẢI ẢNH THƯƠNG HIỆU LÊN MÁY CHỦ
const uploadBrandImage = async (req, res, next) => {
  try {
    const imageUrl = await saveBase64Image(req.body?.dataUrl, 'brands', 'brand', req);
    return res.status(201).json({
      success: true,
      message: 'Tải ảnh thương hiệu lên thành công.',
      image_url: imageUrl,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getAllBrands,
  getBrandById,
  createBrand,
  updateBrand,
  deleteBrand,
  uploadBrandImage,
};
