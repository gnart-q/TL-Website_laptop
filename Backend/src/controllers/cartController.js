// Xử lý nghiệp vụ Quản lý giỏ hàng của khách hàng (/api/cart)

const pool = require('../config/db');
const { AppError } = require('../middlewares/errorHandler');

// Chuẩn hóa danh sách product_id được chọn từ req.query hoặc req.body.
const parseSelectionOptions = (source = {}) => {
  const selectAll = source.select_all === true || source.select_all === 'true';
  const rawIds = source.selected_product_ids ?? source.selected_ids;

  let idList = [];
  if (Array.isArray(rawIds)) {
    idList = rawIds;
  } else if (typeof rawIds === 'string' && rawIds.trim() !== '') {
    idList = rawIds.split(',');
  }

  const selectedSet = new Set(
    idList.map((id) => Number(id)).filter((id) => Number.isInteger(id) && id > 0)
  );

  return { selectAll, selectedSet };
};

// Lấy danh sách sản phẩm trong giỏ của khách hàng và tính tổng tiền cho các dòng đã chọn.
const fetchCustomerCart = async (customerId, selectionSource = {}) => {
  const { selectAll, selectedSet } = parseSelectionOptions(selectionSource);

  const [rows] = await pool.query(
    `SELECT
       c.id,
       c.product_id,
       c.quantity,
       c.added_at,
       p.name,
       p.price,
       p.image_url,
       p.cpu,
       p.ram,
       p.storage,
       p.stock_quantity,
       p.is_active,
       b.name AS brand_name
     FROM carts c
     INNER JOIN products p ON c.product_id = p.id
     INNER JOIN brands b ON p.brand_id = b.id
     WHERE c.customer_id = ?
     ORDER BY c.added_at DESC, c.id DESC`,
    [customerId]
  );

  let selectedTotalAmount = 0;
  let selectedTotalQuantity = 0;
  let availableCount = 0;
  let selectedAvailableCount = 0;
  const selectedProductIds = [];

  const items = rows.map((item) => {
    const unitPrice = Number(item.price);
    const subtotal = unitPrice * item.quantity;
    const isAvailable = Boolean(item.is_active) && item.stock_quantity >= item.quantity;

    if (isAvailable) {
      availableCount += 1;
    }

    const isSelected = isAvailable && (selectAll || selectedSet.has(item.product_id));

    if (isSelected) {
      selectedTotalAmount += subtotal;
      selectedTotalQuantity += item.quantity;
      selectedAvailableCount += 1;
      selectedProductIds.push(item.product_id);
    }

    return {
      ...item,
      price: unitPrice,
      stock_quantity: Number(item.stock_quantity),
      is_active: Boolean(item.is_active),
      subtotal,
      is_available: isAvailable,
      is_selected: isSelected,
    };
  });

  const allSelected = availableCount > 0 && selectedAvailableCount === availableCount;

  return {
    items,
    selected_product_ids: selectedProductIds,
    all_selected: allSelected,
    total_amount: selectedTotalAmount,
    total_quantity: selectedTotalQuantity,
    cart_item_count: rows.length,
  };
};

// XEM GIỎ HÀNG CỦA KHÁCH HÀNG ĐANG ĐĂNG NHẬP
const getCart = async (req, res, next) => {
  try {
    const cart = await fetchCustomerCart(req.user.id, req.query);

    return res.status(200).json({
      success: true,
      ...cart,
    });
  } catch (err) {
    next(err);
  }
};

// TÍNH TỔNG TIỀN CÁC DÒNG ĐÃ CHỌN / CHỌN TẤT CẢ
const calculateSelectedCart = async (req, res, next) => {
  try {
    const cart = await fetchCustomerCart(req.user.id, req.body);

    return res.status(200).json({
      success: true,
      ...cart,
    });
  } catch (err) {
    next(err);
  }
};

// THÊM SẢN PHẨM VÀO GIỎ HÀNG
const addToCart = async (req, res, next) => {
  try {
    const { product_id } = req.body;
    const rawQty = req.body.quantity !== undefined ? req.body.quantity : (req.body.so_luong ?? 1);

    const parsedProductId = Number(product_id);
    const parsedQty = Number(rawQty);

    if (!Number.isInteger(parsedProductId) || parsedProductId <= 0) {
      throw new AppError('Mã sản phẩm không hợp lệ.', 400);
    }

    if (!Number.isInteger(parsedQty) || parsedQty <= 0) {
      throw new AppError('Số lượng thêm vào giỏ hàng phải là số nguyên dương.', 400);
    }

    const [productRows] = await pool.query(
      'SELECT id, name, stock_quantity, is_active FROM products WHERE id = ?',
      [parsedProductId]
    );

    if (productRows.length === 0 || !productRows[0].is_active) {
      throw new AppError('Sản phẩm không tồn tại hoặc đã ngừng kinh doanh.', 404);
    }

    const product = productRows[0];

    if (product.stock_quantity <= 0) {
      throw new AppError('Sản phẩm hiện đã hết hàng.', 400);
    }

    const [existingCartRows] = await pool.query(
      'SELECT id, quantity FROM carts WHERE customer_id = ? AND product_id = ?',
      [req.user.id, parsedProductId]
    );

    const currentQtyInCart = existingCartRows.length > 0 ? existingCartRows[0].quantity : 0;
    const newTotalQty = currentQtyInCart + parsedQty;

    if (newTotalQty > product.stock_quantity) {
      throw new AppError(
        `Số lượng trong giỏ (${newTotalQty}) vượt quá số lượng tồn kho hiện tại (${product.stock_quantity}).`,
        400
      );
    }

    if (existingCartRows.length > 0) {
      await pool.query(
        'UPDATE carts SET quantity = ? WHERE id = ?',
        [newTotalQty, existingCartRows[0].id]
      );
    } else {
      await pool.query(
        'INSERT INTO carts (customer_id, product_id, quantity) VALUES (?, ?, ?)',
        [req.user.id, parsedProductId, parsedQty]
      );
    }

    const cart = await fetchCustomerCart(req.user.id, req.body);

    return res.status(200).json({
      success: true,
      message: 'Đã thêm sản phẩm vào giỏ hàng.',
      ...cart,
    });
  } catch (err) {
    next(err);
  }
};

// CẬP NHẬT SỐ LƯỢNG SẢN PHẨM TRONG GIỎ HÀNG
const updateCartItem = async (req, res, next) => {
  try {
    const parsedProductId = Number(req.params.productId);
    const rawQty = req.body.quantity !== undefined ? req.body.quantity : req.body.so_luong;
    const parsedQty = Number(rawQty);

    if (!Number.isInteger(parsedProductId) || parsedProductId <= 0) {
      throw new AppError('Mã sản phẩm không hợp lệ.', 400);
    }

    if (!Number.isInteger(parsedQty) || parsedQty <= 0) {
      throw new AppError('Số lượng sản phẩm phải lớn hơn hoặc bằng 1.', 400);
    }

    const [cartRows] = await pool.query(
      'SELECT id FROM carts WHERE customer_id = ? AND product_id = ?',
      [req.user.id, parsedProductId]
    );

    if (cartRows.length === 0) {
      throw new AppError('Sản phẩm không tồn tại trong giỏ hàng.', 404);
    }

    const [productRows] = await pool.query(
      'SELECT stock_quantity, is_active FROM products WHERE id = ?',
      [parsedProductId]
    );

    if (productRows.length === 0 || !productRows[0].is_active) {
      throw new AppError('Sản phẩm đã ngừng kinh doanh, vui lòng xóa khỏi giỏ hàng.', 400);
    }

    if (parsedQty > productRows[0].stock_quantity) {
      throw new AppError(
        `Số lượng yêu cầu (${parsedQty}) vượt quá tồn kho hiện có (${productRows[0].stock_quantity}).`,
        400
      );
    }

    await pool.query(
      'UPDATE carts SET quantity = ? WHERE id = ?',
      [parsedQty, cartRows[0].id]
    );

    const cart = await fetchCustomerCart(req.user.id, req.body);

    return res.status(200).json({
      success: true,
      message: 'Cập nhật số lượng giỏ hàng thành công.',
      ...cart,
    });
  } catch (err) {
    next(err);
  }
};

// XÓA MỘT SẢN PHẨM KHỎI GIỎ HÀNG
const removeFromCart = async (req, res, next) => {
  try {
    const parsedProductId = Number(req.params.productId);

    if (!Number.isInteger(parsedProductId) || parsedProductId <= 0) {
      throw new AppError('Mã sản phẩm không hợp lệ.', 400);
    }

    const [result] = await pool.query(
      'DELETE FROM carts WHERE customer_id = ? AND product_id = ?',
      [req.user.id, parsedProductId]
    );

    if (result.affectedRows === 0) {
      throw new AppError('Sản phẩm không tồn tại trong giỏ hàng.', 404);
    }

    const selectionSource = { ...req.query, ...req.body };
    const cart = await fetchCustomerCart(req.user.id, selectionSource);

    return res.status(200).json({
      success: true,
      message: 'Đã xóa sản phẩm khỏi giỏ hàng.',
      ...cart,
    });
  } catch (err) {
    next(err);
  }
};

// XÓA TOÀN BỘ GIỎ HÀNG
const clearCart = async (req, res, next) => {
  try {
    await pool.query('DELETE FROM carts WHERE customer_id = ?', [req.user.id]);

    return res.status(200).json({
      success: true,
      message: 'Đã làm trống giỏ hàng.',
      items: [],
      selected_product_ids: [],
      all_selected: false,
      total_amount: 0,
      total_quantity: 0,
      cart_item_count: 0,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  getCart,
  calculateSelectedCart,
  addToCart,
  updateCartItem,
  removeFromCart,
  clearCart,
};
