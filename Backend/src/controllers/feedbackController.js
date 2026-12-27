// Xử lý nghiệp vụ Đánh giá sản phẩm (/api/feedback)

const pool = require('../config/db');
const { AppError } = require('../middlewares/errorHandler');

// LẤY DANH SÁCH ĐÁNH GIÁ CỦA MỘT SẢN PHẨM (kèm thống kê điểm trung bình)
const getProductFeedback = async (req, res, next) => {
  try {
    const rawProductId = req.params.productId ?? req.query.product_id;
    const productId = Number(rawProductId);

    if (!Number.isInteger(productId) || productId <= 0) {
      throw new AppError('Mã sản phẩm không hợp lệ.', 400);
    }

    const [productRows] = await pool.query('SELECT id, name FROM products WHERE id = ?', [productId]);
    if (productRows.length === 0) {
      throw new AppError('Không tìm thấy sản phẩm.', 404);
    }

    const [reviews] = await pool.query(
      `SELECT f.id, f.customer_id, f.product_id, f.rating, f.comment, f.created_at,
              c.name AS customer_name
       FROM feedback f
       INNER JOIN customers c ON f.customer_id = c.id
       WHERE f.product_id = ?
       ORDER BY f.created_at DESC, f.id DESC`,
      [productId]
    );

    const totalReviews = reviews.length;
    const breakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
    let sumRating = 0;

    for (const r of reviews) {
      const star = Number(r.rating);
      sumRating += star;
      if (breakdown[star] !== undefined) {
        breakdown[star] += 1;
      }
    }

    const avgRating = totalReviews > 0 ? Number((sumRating / totalReviews).toFixed(1)) : 0;

    return res.status(200).json({
      success: true,
      product: productRows[0],
      summary: {
        avg_rating: avgRating,
        total_reviews: totalReviews,
        rating_breakdown: breakdown,
      },
      feedback: reviews,
    });
  } catch (err) {
    next(err);
  }
};

// GỬI ĐÁNH GIÁ SẢN PHẨM MỚI
const createFeedback = async (req, res, next) => {
  try {
    const rawProductId = req.params.productId ?? req.body.product_id;
    const productId = Number(rawProductId);
    const rating = Number(req.body.rating);
    const comment = req.body.comment;

    if (!Number.isInteger(productId) || productId <= 0) {
      throw new AppError('Mã sản phẩm không hợp lệ.', 400);
    }

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      throw new AppError('Điểm đánh giá (rating) phải là số nguyên từ 1 đến 5 sao.', 400);
    }

    if (!comment || !String(comment).trim()) {
      throw new AppError('Vui lòng nhập nội dung nhận xét về sản phẩm.', 400);
    }

    const [productRows] = await pool.query(
      'SELECT id, is_active FROM products WHERE id = ?',
      [productId]
    );

    if (productRows.length === 0 || !productRows[0].is_active) {
      throw new AppError('Sản phẩm không tồn tại hoặc đã ngừng kinh doanh.', 404);
    }

    const trimmedComment = String(comment).trim();

    const [result] = await pool.query(
      'INSERT INTO feedback (customer_id, product_id, rating, comment) VALUES (?, ?, ?, ?)',
      [req.user.id, productId, rating, trimmedComment]
    );

    const [newRows] = await pool.query(
      `SELECT f.id, f.customer_id, f.product_id, f.rating, f.comment, f.created_at,
              c.name AS customer_name
       FROM feedback f
       INNER JOIN customers c ON f.customer_id = c.id
       WHERE f.id = ?`,
      [result.insertId]
    );

    return res.status(201).json({
      success: true,
      message: 'Cảm ơn bạn đã gửi đánh giá sản phẩm.',
      feedback: newRows[0],
    });
  } catch (err) {
    next(err);
  }
};

// LẤY TẤT CẢ ĐÁNH GIÁ (Dành cho Nhân viên/Admin kiểm duyệt)
const getAllFeedbackAdmin = async (req, res, next) => {
  try {
    const { product_id, rating } = req.query;
    const conditions = [];
    const params = [];

    if (product_id) {
      conditions.push('f.product_id = ?');
      params.push(Number(product_id));
    }

    if (rating && [1, 2, 3, 4, 5].includes(Number(rating))) {
      conditions.push('f.rating = ?');
      params.push(Number(rating));
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [rows] = await pool.query(
      `SELECT f.id, f.customer_id, f.product_id, f.rating, f.comment, f.created_at,
              c.name AS customer_name, c.email AS customer_email,
              p.name AS product_name
       FROM feedback f
       INNER JOIN customers c ON f.customer_id = c.id
       INNER JOIN products p ON f.product_id = p.id
       ${whereClause}
       ORDER BY f.created_at DESC, f.id DESC`,
      params
    );

    return res.status(200).json({
      success: true,
      feedback: rows,
    });
  } catch (err) {
    next(err);
  }
};

// XÓA ĐÁNH GIÁ
const deleteFeedback = async (req, res, next) => {
  try {
    const { id } = req.params;

    const [rows] = await pool.query('SELECT id, customer_id FROM feedback WHERE id = ?', [id]);
    if (rows.length === 0) {
      throw new AppError('Không tìm thấy đánh giá.', 404);
    }

    const isStaff = req.user.role === 'staff';
    if (!isStaff && rows[0].customer_id !== req.user.id) {
      throw new AppError('Bạn không có quyền xóa đánh giá này.', 403);
    }

    await pool.query('DELETE FROM feedback WHERE id = ?', [id]);

    return res.status(200).json({
      success: true,
      message: 'Đã xóa đánh giá thành công.',
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getProductFeedback,
  createFeedback,
  getAllFeedbackAdmin,
  deleteFeedback,
};
