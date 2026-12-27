// Xử lý nghiệp vụ Sản phẩm laptop (/api/products)

const pool = require('../config/db');
const { AppError } = require('../middlewares/errorHandler');
const { normalizeImgUrl, saveBase64Image } = require('../utils/imageUpload');

const SORT_MAP = {
  newest: 'p.id DESC',
  price_asc: 'p.price ASC',
  price_desc: 'p.price DESC',
  name_asc: 'p.name ASC',
};

// Kiểm tra và chuẩn hóa dữ liệu đầu vào khi Thêm / Sửa sản phẩm.
const validateAndNormalizeProduct = async (body) => {
  const name = body.name;
  const brand_id = body.brand_id;
  const category_id = body.category_id;
  const price = body.price !== undefined ? body.price : body.gia;
  const cpu = body.cpu ?? null;
  const ram = body.ram ?? null;
  const storage = body.storage ?? null;
  const gpu = body.gpu ?? null;
  const screen = body.screen ?? null;
  const desc = body.desc !== undefined ? body.desc : (body.mota ?? null);
  const image_url = body.image_url ?? null;
  const is_active = body.is_active !== undefined ? body.is_active : (body.trang_thai ?? true);

  if (!name || !String(name).trim()) {
    throw new AppError('Vui lòng nhập tên sản phẩm.', 400);
  }
  const trimmedName = String(name).trim();
  if (trimmedName.length > 200) {
    throw new AppError('Tên sản phẩm không được vượt quá 200 ký tự.', 400);
  }

  const parsedBrandId = Number(brand_id);
  const parsedCategoryId = Number(category_id);
  if (!Number.isInteger(parsedBrandId) || parsedBrandId <= 0) {
    throw new AppError('Vui lòng chọn thương hiệu hợp lệ.', 400);
  }
  if (!Number.isInteger(parsedCategoryId) || parsedCategoryId <= 0) {
    throw new AppError('Vui lòng chọn danh mục hợp lệ.', 400);
  }

  const parsedPrice = Number(price);
  if (price === undefined || price === null || price === '' || Number.isNaN(parsedPrice) || parsedPrice < 0) {
    throw new AppError('Giá bán phải là số không âm.', 400);
  }

  const [brandRows] = await pool.query('SELECT id FROM brands WHERE id = ?', [parsedBrandId]);
  if (brandRows.length === 0) {
    throw new AppError('Thương hiệu đã chọn không tồn tại.', 400);
  }

  const [categoryRows] = await pool.query('SELECT id FROM categories WHERE id = ?', [parsedCategoryId]);
  if (categoryRows.length === 0) {
    throw new AppError('Danh mục đã chọn không tồn tại.', 400);
  }

  const normalizeText = (val) =>
    val !== undefined && val !== null && String(val).trim() !== '' ? String(val).trim() : null;

  const normalizedImageUrl = normalizeImgUrl(image_url);

  return {
    name: trimmedName,
    brand_id: parsedBrandId,
    category_id: parsedCategoryId,
    price: parsedPrice,
    cpu: normalizeText(cpu),
    ram: normalizeText(ram),
    storage: normalizeText(storage),
    gpu: normalizeText(gpu),
    screen: normalizeText(screen),
    desc: normalizeText(desc),
    image_url: normalizedImageUrl,
    stock_quantity: 0,
    is_active: Boolean(is_active),
  };
};

// Chuẩn hóa số liệu trả về cho một sản phẩm.
const formatProductRow = (p) => ({
  ...p,
  price: Number(p.price),
  stock_quantity: Number(p.stock_quantity),
  is_active: Boolean(p.is_active),
  avg_rating: p.avg_rating !== null && p.avg_rating !== undefined ? Number(Number(p.avg_rating).toFixed(1)) : 0,
  review_count: Number(p.review_count || 0),
});

// Truy vấn danh sách sản phẩm có tìm kiếm, lọc và phân trang.
const queryProductList = async (query, isStaffView = false) => {
  const {
    search,
    brand_id,
    category_id,
    minPrice,
    maxPrice,
    cpu,
    ram,
    inStock,
    sort = 'newest',
    page = 1,
    limit = 12,
  } = query;

  const activeFilter = query.is_active !== undefined ? query.is_active : query.trang_thai;

  const conditions = [];
  const params = [];

  if (!isStaffView) {
    conditions.push('p.is_active = TRUE');
  } else if (activeFilter === 'true' || activeFilter === '1') {
    conditions.push('p.is_active = TRUE');
  } else if (activeFilter === 'false' || activeFilter === '0') {
    conditions.push('p.is_active = FALSE');
  }

  if (search && String(search).trim()) {
    const keyword = `%${String(search).trim()}%`;
    conditions.push('(p.name LIKE ? OR p.cpu LIKE ? OR p.gpu LIKE ? OR b.name LIKE ?)');
    params.push(keyword, keyword, keyword, keyword);
  }

  if (brand_id) {
    conditions.push('p.brand_id = ?');
    params.push(Number(brand_id));
  }

  if (category_id) {
    conditions.push('p.category_id = ?');
    params.push(Number(category_id));
  }

  if (minPrice !== undefined && minPrice !== '') {
    conditions.push('p.price >= ?');
    params.push(Number(minPrice));
  }
  if (maxPrice !== undefined && maxPrice !== '') {
    conditions.push('p.price <= ?');
    params.push(Number(maxPrice));
  }

  if (cpu && String(cpu).trim()) {
    conditions.push('p.cpu LIKE ?');
    params.push(`%${String(cpu).trim()}%`);
  }
  if (ram && String(ram).trim()) {
    conditions.push('p.ram LIKE ?');
    params.push(`%${String(ram).trim()}%`);
  }

  if (inStock === 'true') {
    conditions.push('p.stock_quantity > 0');
  }

  const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
  const orderBy = SORT_MAP[sort] || SORT_MAP.newest;

  const currentPage = Math.max(1, parseInt(page, 10) || 1);
  const pageSize = Math.min(100, Math.max(1, parseInt(limit, 10) || 12));
  const offset = (currentPage - 1) * pageSize;

  const [countRows] = await pool.query(
    `SELECT COUNT(*) AS total
     FROM products p
     INNER JOIN brands b ON p.brand_id = b.id
     INNER JOIN categories c ON p.category_id = c.id
     ${whereClause}`,
    params
  );
  const total = countRows[0].total;

  const [rows] = await pool.query(
    `SELECT 
       p.id, p.name, p.brand_id, p.category_id, p.price,
       p.cpu, p.ram, p.storage, p.gpu, p.screen,
       p.\`desc\`, p.image_url, p.stock_quantity, p.is_active,
       b.name AS brand_name,
       c.name AS category_name,
       COALESCE(AVG(f.rating), 0) AS avg_rating,
       COUNT(f.id) AS review_count
     FROM products p
     INNER JOIN brands b ON p.brand_id = b.id
     INNER JOIN categories c ON p.category_id = c.id
     LEFT JOIN feedback f ON p.id = f.product_id
     ${whereClause}
     GROUP BY p.id, p.name, p.brand_id, p.category_id, p.price,
              p.cpu, p.ram, p.storage, p.gpu, p.screen,
              p.\`desc\`, p.image_url, p.stock_quantity, p.is_active,
              b.name, c.name
     ORDER BY ${orderBy}
     LIMIT ? OFFSET ?`,
    [...params, pageSize, offset]
  );

  return {
    products: rows.map(formatProductRow),
    pagination: {
      total,
      page: currentPage,
      limit: pageSize,
      totalPages: Math.ceil(total / pageSize) || 1,
    },
  };
};

// LẤY DANH SÁCH SẢN PHẨM CHO KHÁCH HÀNG (Chỉ hiển thị is_active = TRUE)
const getProducts = async (req, res, next) => {
  try {
    const result = await queryProductList(req.query, false);
    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (err) {
    next(err);
  }
};

// LẤY DANH SÁCH SẢN PHẨM CHO QUẢN TRỊ VIÊN (Bao gồm cả sản phẩm đã ẩn)
const getAdminProducts = async (req, res, next) => {
  try {
    const result = await queryProductList(req.query, true);
    return res.status(200).json({
      success: true,
      ...result,
    });
  } catch (err) {
    next(err);
  }
};

// XEM CHI TIẾT MỘT SẢN PHẨM (kèm điểm đánh giá trung bình và danh sách feedback)
const getProductById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const [rows] = await pool.query(
      `SELECT 
         p.id, p.name, p.brand_id, p.category_id, p.price,
         p.cpu, p.ram, p.storage, p.gpu, p.screen,
         p.\`desc\`, p.image_url, p.stock_quantity, p.is_active,
         b.name AS brand_name,
         c.name AS category_name,
         COALESCE(AVG(f.rating), 0) AS avg_rating,
         COUNT(f.id) AS review_count
       FROM products p
       INNER JOIN brands b ON p.brand_id = b.id
       INNER JOIN categories c ON p.category_id = c.id
       LEFT JOIN feedback f ON p.id = f.product_id
       WHERE p.id = ? AND p.is_active = TRUE
       GROUP BY p.id, p.name, p.brand_id, p.category_id, p.price,
                p.cpu, p.ram, p.storage, p.gpu, p.screen,
                p.\`desc\`, p.image_url, p.stock_quantity, p.is_active,
                b.name, c.name`,
      [id]
    );

    if (rows.length === 0) {
      throw new AppError('Sản phẩm không tồn tại hoặc đã ngừng kinh doanh.', 404);
    }

    const [reviews] = await pool.query(
      `SELECT f.id, f.customer_id, f.product_id, f.rating, f.comment, f.created_at,
              cu.name AS customer_name
       FROM feedback f
       INNER JOIN customers cu ON f.customer_id = cu.id
       WHERE f.product_id = ?
       ORDER BY f.created_at DESC, f.id DESC`,
      [id]
    );

    return res.status(200).json({
      success: true,
      product: {
        ...formatProductRow(rows[0]),
        feedback: reviews,
      },
    });
  } catch (err) {
    next(err);
  }
};

// THÊM SẢN PHẨM MỚI
const createProduct = async (req, res, next) => {
  try {
    const data = await validateAndNormalizeProduct(req.body);

    const [result] = await pool.query(
      `INSERT INTO products
         (name, brand_id, category_id, price, cpu, ram, storage, gpu, screen, \`desc\`, image_url, stock_quantity, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        data.name,
        data.brand_id,
        data.category_id,
        data.price,
        data.cpu,
        data.ram,
        data.storage,
        data.gpu,
        data.screen,
        data.desc,
        data.image_url,
        0,
        data.is_active,
      ]
    );

    const [newRows] = await pool.query(
      `SELECT p.id, p.name, p.brand_id, p.category_id, p.price,
              p.cpu, p.ram, p.storage, p.gpu, p.screen,
              p.\`desc\`, p.image_url, p.stock_quantity, p.is_active,
              b.name AS brand_name, c.name AS category_name
       FROM products p
       INNER JOIN brands b ON p.brand_id = b.id
       INNER JOIN categories c ON p.category_id = c.id
       WHERE p.id = ?`,
      [result.insertId]
    );

    return res.status(201).json({
      success: true,
      message: 'Thêm sản phẩm thành công.',
      product: formatProductRow(newRows[0]),
    });
  } catch (err) {
    next(err);
  }
};

// CẬP NHẬT THÔNG TIN SẢN PHẨM & TỒN KHO
const updateProduct = async (req, res, next) => {
  try {
    const { id } = req.params;

    const [existing] = await pool.query('SELECT id FROM products WHERE id = ?', [id]);
    if (existing.length === 0) {
      throw new AppError('Không tìm thấy sản phẩm cần cập nhật.', 404);
    }

    const data = await validateAndNormalizeProduct(req.body);

    await pool.query(
      `UPDATE products
       SET name = ?, brand_id = ?, category_id = ?, price = ?,
           cpu = ?, ram = ?, storage = ?, gpu = ?, screen = ?,
           \`desc\` = ?, image_url = ?, is_active = ?
       WHERE id = ?`,
      [
        data.name,
        data.brand_id,
        data.category_id,
        data.price,
        data.cpu,
        data.ram,
        data.storage,
        data.gpu,
        data.screen,
        data.desc,
        data.image_url,
        data.is_active,
        id,
      ]
    );

    const [updatedRows] = await pool.query(
      `SELECT p.id, p.name, p.brand_id, p.category_id, p.price,
              p.cpu, p.ram, p.storage, p.gpu, p.screen,
              p.\`desc\`, p.image_url, p.stock_quantity, p.is_active,
              b.name AS brand_name, c.name AS category_name
       FROM products p
       INNER JOIN brands b ON p.brand_id = b.id
       INNER JOIN categories c ON p.category_id = c.id
       WHERE p.id = ?`,
      [id]
    );

    return res.status(200).json({
      success: true,
      message: 'Cập nhật sản phẩm thành công.',
      product: formatProductRow(updatedRows[0]),
    });
  } catch (err) {
    next(err);
  }
};

// CẬP NHẬT TRẠNG THÁI KINH DOANH CỦA SẢN PHẨM (Xóa mềm / Mở bán lại)
const updateProductStatus = async (req, res, next) => {
  try {
    const { id } = req.params;
    const isActive = req.body.is_active !== undefined ? req.body.is_active : req.body.trang_thai;

    if (typeof isActive !== 'boolean') {
      throw new AppError('Giá trị is_active phải là boolean (true hoặc false).', 400);
    }

    const [existing] = await pool.query('SELECT id FROM products WHERE id = ?', [id]);
    if (existing.length === 0) {
      throw new AppError('Không tìm thấy sản phẩm.', 404);
    }

    await pool.query('UPDATE products SET is_active = ? WHERE id = ?', [isActive, id]);

    return res.status(200).json({
      success: true,
      message: isActive
        ? 'Đã mở bán lại sản phẩm.'
        : 'Đã ngừng kinh doanh (ẩn) sản phẩm.',
    });
  } catch (err) {
    next(err);
  }
};

// NGỪNG KINH DOANH SẢN PHẨM (Xóa mềm qua DELETE)
const softDeleteProduct = async (req, res, next) => {
  try {
    const { id } = req.params;

    const [existing] = await pool.query('SELECT id FROM products WHERE id = ?', [id]);
    if (existing.length === 0) {
      throw new AppError('Không tìm thấy sản phẩm.', 404);
    }

    await pool.query('UPDATE products SET is_active = FALSE WHERE id = ?', [id]);

    return res.status(200).json({
      success: true,
      message: 'Đã ngừng kinh doanh sản phẩm (xóa mềm thành công).',
    });
  } catch (err) {
    next(err);
  }
};

// TẢI ẢNH SẢN PHẨM TỪ FILE LÊN MÁY CHỦ
const uploadProductImage = async (req, res, next) => {
  try {
    const imageUrl = await saveBase64Image(req.body?.dataUrl, 'products', 'product', req);

    return res.status(201).json({
      success: true,
      message: 'Tải ảnh sản phẩm lên thành công.',
      image_url: imageUrl,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getProducts,
  getAdminProducts,
  getProductById,
  createProduct,
  updateProduct,
  updateProductStatus,
  softDeleteProduct,
  uploadProductImage,
};
