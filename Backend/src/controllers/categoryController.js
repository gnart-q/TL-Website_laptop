// Xử lý nghiệp vụ quản lý Danh mục laptop (/api/categories)

const pool = require('../config/db');
const { AppError } = require('../middlewares/errorHandler');
const { normalizeImgUrl, saveBase64Image } = require('../utils/imageUpload');

// LẤY DANH SÁCH TẤT CẢ DANH MỤC
const getAllCategories = async (req, res, next) => {
  try {
    const [rows] = await pool.query(
      `SELECT 
         c.id,
         c.name,
         c.\`desc\`,
         c.img,
         COUNT(CASE WHEN p.is_active = TRUE THEN 1 END) AS product_count
       FROM categories c
       LEFT JOIN products p ON c.id = p.category_id
       GROUP BY c.id, c.name, c.\`desc\`, c.img
       ORDER BY c.id ASC`
    );

    return res.status(200).json({
      success: true,
      categories: rows.map((c) => ({
        ...c,
        product_count: Number(c.product_count),
      })),
    });
  } catch (err) {
    next(err);
  }
};

// LẤY CHI TIẾT MỘT DANH MỤC THEO ID
const getCategoryById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const [rows] = await pool.query(
      'SELECT id, name, `desc`, img FROM categories WHERE id = ?',
      [id]
    );

    if (rows.length === 0) {
      throw new AppError('Không tìm thấy danh mục.', 404);
    }

    return res.status(200).json({
      success: true,
      category: rows[0],
    });
  } catch (err) {
    next(err);
  }
};

// THÊM DANH MỤC MỚI
const createCategory = async (req, res, next) => {
  try {
    const rawName = req.body.name ?? req.body.ten;
    const rawDesc = req.body.desc !== undefined ? req.body.desc : req.body.mota;
    const normalizedImg = normalizeImgUrl(req.body.img);

    if (!rawName || !String(rawName).trim()) {
      throw new AppError('Vui lòng nhập tên danh mục.', 400);
    }

    const trimmedName = String(rawName).trim();
    if (trimmedName.length > 100) {
      throw new AppError('Tên danh mục không được vượt quá 100 ký tự.', 400);
    }

    const trimmedDesc = rawDesc !== undefined && rawDesc !== null && String(rawDesc).trim() !== ''
      ? String(rawDesc).trim()
      : null;

    const [existing] = await pool.query(
      'SELECT id FROM categories WHERE name = ?',
      [trimmedName]
    );

    if (existing.length > 0) {
      throw new AppError('Tên danh mục này đã tồn tại.', 409);
    }

    const [result] = await pool.query(
      'INSERT INTO categories (name, `desc`, img) VALUES (?, ?, ?)',
      [trimmedName, trimmedDesc, normalizedImg]
    );

    const [newRows] = await pool.query(
      'SELECT id, name, `desc`, img FROM categories WHERE id = ?',
      [result.insertId]
    );

    return res.status(201).json({
      success: true,
      message: 'Thêm danh mục thành công.',
      category: newRows[0],
    });
  } catch (err) {
    next(err);
  }
};

// CẬP NHẬT THÔNG TIN DANH MỤC
const updateCategory = async (req, res, next) => {
  try {
    const { id } = req.params;
    const rawName = req.body.name ?? req.body.ten;
    const rawDesc = req.body.desc !== undefined ? req.body.desc : req.body.mota;
    const normalizedImg = normalizeImgUrl(req.body.img);

    const [existingCategory] = await pool.query('SELECT id FROM categories WHERE id = ?', [id]);
    if (existingCategory.length === 0) {
      throw new AppError('Không tìm thấy danh mục cần cập nhật.', 404);
    }

    if (!rawName || !String(rawName).trim()) {
      throw new AppError('Tên danh mục không được để trống.', 400);
    }

    const trimmedName = String(rawName).trim();
    if (trimmedName.length > 100) {
      throw new AppError('Tên danh mục không được vượt quá 100 ký tự.', 400);
    }

    const trimmedDesc = rawDesc !== undefined && rawDesc !== null && String(rawDesc).trim() !== ''
      ? String(rawDesc).trim()
      : null;

    const [duplicate] = await pool.query(
      'SELECT id FROM categories WHERE name = ? AND id <> ?',
      [trimmedName, id]
    );

    if (duplicate.length > 0) {
      throw new AppError('Tên danh mục này đã được sử dụng bởi danh mục khác.', 409);
    }

    await pool.query(
      'UPDATE categories SET name = ?, `desc` = ?, img = ? WHERE id = ?',
      [trimmedName, trimmedDesc, normalizedImg, id]
    );

    const [updatedRows] = await pool.query(
      'SELECT id, name, `desc`, img FROM categories WHERE id = ?',
      [id]
    );

    return res.status(200).json({
      success: true,
      message: 'Cập nhật danh mục thành công.',
      category: updatedRows[0],
    });
  } catch (err) {
    next(err);
  }
};

// XÓA DANH MỤC
const deleteCategory = async (req, res, next) => {
  try {
    const { id } = req.params;

    const [existingCategory] = await pool.query('SELECT id FROM categories WHERE id = ?', [id]);
    if (existingCategory.length === 0) {
      throw new AppError('Không tìm thấy danh mục cần xóa.', 404);
    }

    const [productCountRows] = await pool.query(
      'SELECT COUNT(*) AS total FROM products WHERE category_id = ?',
      [id]
    );

    if (productCountRows[0].total > 0) {
      throw new AppError(
        'Không thể xóa danh mục vì vẫn còn sản phẩm thuộc danh mục này.',
        400
      );
    }

    await pool.query('DELETE FROM categories WHERE id = ?', [id]);

    return res.status(200).json({
      success: true,
      message: 'Xóa danh mục thành công.',
    });
  } catch (err) {
    next(err);
  }
};

// TẢI ẢNH DANH MỤC LÊN MÁY CHỦ
const uploadCategoryImage = async (req, res, next) => {
  try {
    const imageUrl = await saveBase64Image(req.body?.dataUrl, 'categories', 'category', req);
    return res.status(201).json({
      success: true,
      message: 'Tải ảnh danh mục lên thành công.',
      image_url: imageUrl,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getAllCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
  uploadCategoryImage,
};
