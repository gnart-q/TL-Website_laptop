// Xử lý nghiệp vụ Đặt hàng (COD & Online), Lịch sử và Quản lý đơn hàng (/api/orders)

const pool = require('../config/db');
const { AppError } = require('../middlewares/errorHandler');
const { createPaymentUrlForOrder } = require('../services/paymentService');

const ALLOWED_PAYMENT_METHODS = ['COD', 'VNPAY', 'MOMO'];

// TẠO ĐƠN HÀNG MỚI (COD HOẶC THANH TOÁN TRỰC TUYẾN VNPAY / MOMO)
const createOrder = async (req, res, next) => {
  const connection = await pool.getConnection();

  try {
    const {
      selected_product_ids,
      payment_method = 'COD',
      shipping_address,
      recipient_phone,
    } = req.body;

    const normalizedMethod = String(payment_method).toUpperCase();
    if (!ALLOWED_PAYMENT_METHODS.includes(normalizedMethod)) {
      throw new AppError('Phương thức thanh toán chỉ hỗ trợ COD, VNPAY hoặc MOMO.', 400);
    }

    let uniqueProductIds = null;
    if (selected_product_ids !== undefined) {
      if (!Array.isArray(selected_product_ids) || selected_product_ids.length === 0) {
        throw new AppError('Vui lòng chọn ít nhất một sản phẩm trong giỏ hàng để đặt hàng.', 400);
      }

      uniqueProductIds = [
        ...new Set(
          selected_product_ids
            .map((id) => Number(id))
            .filter((id) => Number.isInteger(id) && id > 0)
        ),
      ];

      if (uniqueProductIds.length === 0) {
        throw new AppError('Danh sách sản phẩm được chọn không hợp lệ.', 400);
      }
    }

    await connection.beginTransaction();

    // Lấy thông tin khách hàng mặc định từ bảng customers
    const [customerRows] = await connection.query(
      'SELECT id, name, email, phone, address FROM customers WHERE id = ?',
      [req.user.id]
    );

    if (customerRows.length === 0) {
      throw new AppError('Không tìm thấy thông tin tài khoản khách hàng.', 404);
    }

    const customer = customerRows[0];
    const finalAddress =
      shipping_address !== undefined && shipping_address !== null && String(shipping_address).trim() !== ''
        ? String(shipping_address).trim()
        : customer.address;
    const finalPhone =
      recipient_phone !== undefined && recipient_phone !== null && String(recipient_phone).trim() !== ''
        ? String(recipient_phone).trim()
        : customer.phone;

    if (!finalAddress || !String(finalAddress).trim() || !finalPhone || !String(finalPhone).trim()) {
      throw new AppError(
        'Vui lòng cung cấp đầy đủ địa chỉ giao hàng (shipping_address) và số điện thoại người nhận (recipient_phone).',
        400
      );
    }

    if (String(finalPhone).trim().length > 15) {
      throw new AppError('Số điện thoại người nhận không được vượt quá 15 ký tự.', 400);
    }

    // Truy vấn các sản phẩm từ giỏ hàng và khóa dòng sản phẩm (FOR UPDATE)
    let cartQuery = `
      SELECT
        c.product_id,
        c.quantity,
        p.name,
        p.price,
        p.stock_quantity,
        p.is_active
      FROM carts c
      INNER JOIN products p ON c.product_id = p.id
      WHERE c.customer_id = ?
    `;
    const cartParams = [req.user.id];

    if (uniqueProductIds) {
      const placeholders = uniqueProductIds.map(() => '?').join(', ');
      cartQuery += ` AND c.product_id IN (${placeholders})`;
      cartParams.push(...uniqueProductIds);
    }

    cartQuery += ' FOR UPDATE';

    const [cartItems] = await connection.query(cartQuery, cartParams);

    if (cartItems.length === 0) {
      throw new AppError('Giỏ hàng trống hoặc không tìm thấy sản phẩm đã chọn.', 400);
    }

    if (uniqueProductIds && cartItems.length !== uniqueProductIds.length) {
      throw new AppError('Một số sản phẩm được chọn không còn nằm trong giỏ hàng.', 400);
    }

    let totalAmount = 0;
    for (const item of cartItems) {
      if (!item.is_active) {
        throw new AppError(`Sản phẩm "${item.name}" đã ngừng kinh doanh.`, 400);
      }
      if (item.quantity <= 0 || item.stock_quantity < item.quantity) {
        throw new AppError(
          `Sản phẩm "${item.name}" không đủ số lượng tồn kho (còn ${item.stock_quantity}).`,
          400
        );
      }
      totalAmount += Number(item.price) * item.quantity;
    }

    // Tạo đơn hàng mới trong bảng `orders`
    const [orderResult] = await connection.query(
      `INSERT INTO orders
         (customer_id, total_amount, payment_method, payment_status, shipping_address, recipient_phone, status)
       VALUES (?, ?, ?, 'unpaid', ?, ?, 'pending')`,
      [req.user.id, totalAmount, normalizedMethod, finalAddress, finalPhone]
    );
    const orderId = orderResult.insertId;

    // Lưu chi tiết từng sản phẩm vào `order_items`
    for (const item of cartItems) {
      await connection.query(
        `INSERT INTO order_items (order_id, product_id, quantity, unit_cost)
         VALUES (?, ?, ?, ?)`,
        [orderId, item.product_id, item.quantity, item.price]
      );

      // Với COD: trừ tồn kho ngay khi đặt hàng; với thanh toán trực tuyến: chỉ trừ sau khi xác thực thành công
      if (normalizedMethod === 'COD') {
        await connection.query(
          'UPDATE products SET stock_quantity = stock_quantity - ? WHERE id = ?',
          [item.quantity, item.product_id]
        );
      }
    }

    // Với COD: xóa các sản phẩm vừa đặt khỏi giỏ hàng ngay
    if (normalizedMethod === 'COD') {
      const orderedProductIds = cartItems.map((i) => i.product_id);
      const placeholders = orderedProductIds.map(() => '?').join(', ');
      await connection.query(
        `DELETE FROM carts WHERE customer_id = ? AND product_id IN (${placeholders})`,
        [req.user.id, ...orderedProductIds]
      );
    }

    await connection.commit();

    const createdOrder = {
      id: orderId,
      customer_id: req.user.id,
      staff_id: null,
      total_amount: totalAmount,
      payment_method: normalizedMethod,
      payment_status: 'unpaid',
      transaction_id: null,
      shipping_address: finalAddress,
      recipient_phone: finalPhone,
      status: 'pending',
      customer_name: customer.name,
      items: cartItems.map((item) => ({
        product_id: item.product_id,
        name: item.name,
        quantity: item.quantity,
        unit_cost: Number(item.price),
      })),
    };

    if (normalizedMethod === 'COD') {
      return res.status(201).json({
        success: true,
        message: 'Đặt hàng thành công! Đơn hàng của bạn đang chờ xác nhận.',
        order: createdOrder,
      });
    }

    // Thanh toán trực tuyến: tạo Payment URL có chữ ký HMAC gửi về Frontend
    const paymentInfo = await createPaymentUrlForOrder(createdOrder, req);

    return res.status(201).json({
      success: true,
      message: 'Đã khởi tạo đơn hàng. Vui lòng chuyển hướng sang cổng thanh toán để hoàn tất.',
      order: createdOrder,
      ...paymentInfo,
    });
  } catch (err) {
    await connection.rollback();
    next(err);
  } finally {
    connection.release();
  }
};

// ĐỔI ĐƠN HÀNG ONLINE CHƯA THANH TOÁN / THẤT BẠI SANG COD
const switchOrderToCod = async (req, res, next) => {
  const connection = await pool.getConnection();

  try {
    const { id } = req.params;
    const { payment_method = 'COD' } = req.body;

    if (String(payment_method).toUpperCase() !== 'COD') {
      throw new AppError('Endpoint này chỉ hỗ trợ chuyển đổi sang phương thức COD.', 400);
    }

    await connection.beginTransaction();

    const [orderRows] = await connection.query(
      'SELECT id, customer_id, payment_method, payment_status, status FROM orders WHERE id = ? FOR UPDATE',
      [id]
    );

    if (orderRows.length === 0) {
      throw new AppError('Không tìm thấy đơn hàng.', 404);
    }

    const order = orderRows[0];
    if (order.customer_id !== req.user.id) {
      throw new AppError('Bạn không có quyền thao tác trên đơn hàng này.', 403);
    }

    if (order.status !== 'pending' || order.payment_status === 'paid') {
      throw new AppError('Chỉ có thể đổi sang COD đối với đơn hàng đang chờ và chưa thanh toán.', 400);
    }

    if (order.payment_method === 'COD') {
      throw new AppError('Đơn hàng này đã sử dụng phương thức COD.', 400);
    }

    const [orderItems] = await connection.query(
      'SELECT product_id, quantity FROM order_items WHERE order_id = ?',
      [id]
    );

    const productIds = orderItems.map((i) => i.product_id);
    const placeholders = productIds.map(() => '?').join(', ');

    const [products] = await connection.query(
      `SELECT id, name, stock_quantity, is_active FROM products WHERE id IN (${placeholders}) FOR UPDATE`,
      productIds
    );
    const productMap = new Map(products.map((p) => [p.id, p]));

    for (const item of orderItems) {
      const product = productMap.get(item.product_id);
      if (!product || !product.is_active) {
        throw new AppError(`Sản phẩm #${item.product_id} đã ngừng kinh doanh.`, 400);
      }
      if (product.stock_quantity < item.quantity) {
        throw new AppError(
          `Sản phẩm "${product.name}" không đủ tồn kho (còn ${product.stock_quantity}).`,
          400
        );
      }
    }

    for (const item of orderItems) {
      await connection.query(
        'UPDATE products SET stock_quantity = stock_quantity - ? WHERE id = ?',
        [item.quantity, item.product_id]
      );
    }

    await connection.query(
      "UPDATE orders SET payment_method = 'COD', payment_status = 'unpaid' WHERE id = ?",
      [id]
    );

    await connection.query(
      `DELETE FROM carts WHERE customer_id = ? AND product_id IN (${placeholders})`,
      [order.customer_id, ...productIds]
    );

    await connection.commit();

    return res.status(200).json({
      success: true,
      message: 'Đã chuyển đơn hàng sang thanh toán khi nhận hàng (COD) thành công.',
    });
  } catch (err) {
    await connection.rollback();
    next(err);
  } finally {
    connection.release();
  }
};

// XEM LỊCH SỬ ĐƠN HÀNG CỦA KHÁCH HÀNG ĐANG ĐĂNG NHẬP
const getMyOrders = async (req, res, next) => {
  try {
    const [orders] = await pool.query(
      `SELECT
         o.id,
         o.customer_id,
         o.staff_id,
         s.name AS staff_name,
         o.total_amount,
         o.payment_method,
         o.payment_status,
         o.transaction_id,
         o.shipping_address,
         o.recipient_phone,
         o.status,
         o.order_date,
         COUNT(oi.id) AS item_count,
         COALESCE(SUM(oi.quantity), 0) AS total_quantity
       FROM orders o
       LEFT JOIN staffs s ON o.staff_id = s.id
       LEFT JOIN order_items oi ON o.id = oi.order_id
       WHERE o.customer_id = ?
       GROUP BY o.id, o.customer_id, o.staff_id, s.name, o.total_amount,
                o.payment_method, o.payment_status, o.transaction_id,
                o.shipping_address, o.recipient_phone, o.status, o.order_date
       ORDER BY o.order_date DESC, o.id DESC`,
      [req.user.id]
    );

    return res.status(200).json({
      success: true,
      orders: orders.map((o) => ({
        ...o,
        total_amount: Number(o.total_amount),
        item_count: Number(o.item_count),
        total_quantity: Number(o.total_quantity),
      })),
    });
  } catch (err) {
    next(err);
  }
};

// XEM CHI TIẾT MỘT ĐƠN HÀNG
const getOrderById = async (req, res, next) => {
  try {
    const { id } = req.params;

    const [orderRows] = await pool.query(
      `SELECT
         o.id,
         o.customer_id,
         o.staff_id,
         o.total_amount,
         o.payment_method,
         o.payment_status,
         o.transaction_id,
         o.shipping_address,
         o.recipient_phone,
         o.status,
         o.order_date,
         c.name AS customer_name,
         c.email AS customer_email,
         c.phone AS customer_phone,
         c.address AS customer_address,
         s.name AS staff_name
       FROM orders o
       INNER JOIN customers c ON o.customer_id = c.id
       LEFT JOIN staffs s ON o.staff_id = s.id
       WHERE o.id = ?`,
      [id]
    );

    if (orderRows.length === 0) {
      throw new AppError('Không tìm thấy đơn hàng.', 404);
    }

    const order = orderRows[0];
    const isStaff = req.user.role === 'staff';

    if (!isStaff && order.customer_id !== req.user.id) {
      throw new AppError('Bạn không có quyền xem thông tin đơn hàng này.', 403);
    }

    const [items] = await pool.query(
      `SELECT
         oi.id,
         oi.product_id,
         oi.quantity,
         oi.unit_cost,
         p.name AS product_name,
         p.image_url,
         p.cpu,
         p.ram,
         p.storage,
         b.name AS brand_name
       FROM order_items oi
       INNER JOIN products p ON oi.product_id = p.id
       LEFT JOIN brands b ON p.brand_id = b.id
       WHERE oi.order_id = ?`,
      [id]
    );

    return res.status(200).json({
      success: true,
      order: {
        id: order.id,
        customer_id: order.customer_id,
        staff_id: order.staff_id,
        staff_name: order.staff_name,
        total_amount: Number(order.total_amount),
        payment_method: order.payment_method,
        payment_status: order.payment_status,
        transaction_id: order.transaction_id,
        shipping_address: order.shipping_address,
        recipient_phone: order.recipient_phone,
        status: order.status,
        order_date: order.order_date,
        customer: {
          name: order.customer_name,
          email: order.customer_email,
          phone: order.customer_phone,
          address: order.customer_address,
        },
        items: items.map((item) => ({
          ...item,
          unit_cost: Number(item.unit_cost),
          subtotal: Number(item.unit_cost) * item.quantity,
        })),
      },
    });
  } catch (err) {
    next(err);
  }
};

// LẤY DANH SÁCH TẤT CẢ ĐƠN HÀNG (Dành cho Nhân viên/Admin)
const getAllOrders = async (req, res, next) => {
  try {
    const statusFilter = req.query.status ?? req.query.trang_thai;
    const { payment_method, payment_status, search } = req.query;

    const conditions = [];
    const params = [];

    if (statusFilter && ['pending', 'confirmed', 'cancelled'].includes(statusFilter)) {
      conditions.push('o.status = ?');
      params.push(statusFilter);
    }

    if (payment_method && ALLOWED_PAYMENT_METHODS.includes(String(payment_method).toUpperCase())) {
      conditions.push('o.payment_method = ?');
      params.push(String(payment_method).toUpperCase());
    }

    if (payment_status && ['unpaid', 'paid', 'failed'].includes(payment_status)) {
      conditions.push('o.payment_status = ?');
      params.push(payment_status);
    }

    if (search && String(search).trim()) {
      const keyword = `%${String(search).trim()}%`;
      conditions.push(
        '(CAST(o.id AS CHAR) LIKE ? OR c.name LIKE ? OR c.email LIKE ? OR o.recipient_phone LIKE ? OR o.transaction_id LIKE ?)'
      );
      params.push(keyword, keyword, keyword, keyword, keyword);
    }

    const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';

    const [orders] = await pool.query(
      `SELECT
         o.id,
         o.customer_id,
         o.staff_id,
         s.name AS staff_name,
         o.total_amount,
         o.payment_method,
         o.payment_status,
         o.transaction_id,
         o.shipping_address,
         o.recipient_phone,
         o.status,
         o.order_date,
         c.name AS customer_name,
         c.email AS customer_email,
         c.phone AS customer_phone,
         COUNT(oi.id) AS item_count,
         COALESCE(SUM(oi.quantity), 0) AS total_quantity
       FROM orders o
       INNER JOIN customers c ON o.customer_id = c.id
       LEFT JOIN staffs s ON o.staff_id = s.id
       LEFT JOIN order_items oi ON o.id = oi.order_id
       ${whereClause}
       GROUP BY o.id, o.customer_id, o.staff_id, s.name, o.total_amount,
                o.payment_method, o.payment_status, o.transaction_id,
                o.shipping_address, o.recipient_phone, o.status, o.order_date,
                c.name, c.email, c.phone
       ORDER BY o.order_date DESC, o.id DESC`,
      params
    );

    return res.status(200).json({
      success: true,
      orders: orders.map((o) => ({
        ...o,
        total_amount: Number(o.total_amount),
        item_count: Number(o.item_count),
        total_quantity: Number(o.total_quantity),
      })),
    });
  } catch (err) {
    next(err);
  }
};

// XÁC NHẬN HOẶC HỦY ĐƠN HÀNG (Gán staff_id xử lý & hoàn tồn kho nếu cần)
const updateOrderStatus = async (req, res, next) => {
  const connection = await pool.getConnection();

  try {
    const { id } = req.params;
    const targetStatus = req.body.status ?? req.body.trang_thai;

    if (!['confirmed', 'cancelled'].includes(targetStatus)) {
      throw new AppError('Trạng thái cập nhật chỉ chấp nhận "confirmed" hoặc "cancelled".', 400);
    }

    await connection.beginTransaction();

    const [orderRows] = await connection.query(
      'SELECT id, status, payment_method, payment_status FROM orders WHERE id = ? FOR UPDATE',
      [id]
    );

    if (orderRows.length === 0) {
      throw new AppError('Không tìm thấy đơn hàng.', 404);
    }

    const order = orderRows[0];

    if (order.status !== 'pending') {
      throw new AppError(
        'Chỉ có thể xác nhận hoặc hủy đơn hàng đang ở trạng thái Chờ xác nhận (pending).',
        400
      );
    }

    // Khi hủy đơn: chỉ hoàn tồn kho nếu tồn kho đã từng bị trừ (đơn COD hoặc đơn Online đã thanh toán 'paid')
    const stockWasDeducted = order.payment_method === 'COD' || order.payment_status === 'paid';
    if (targetStatus === 'cancelled' && stockWasDeducted) {
      const [orderItems] = await connection.query(
        'SELECT product_id, quantity FROM order_items WHERE order_id = ?',
        [id]
      );

      for (const item of orderItems) {
        await connection.query(
          'UPDATE products SET stock_quantity = stock_quantity + ? WHERE id = ?',
          [item.quantity, item.product_id]
        );
      }
    }

    await connection.query(
      'UPDATE orders SET status = ?, staff_id = ? WHERE id = ?',
      [targetStatus, req.user.id, id]
    );

    await connection.commit();

    return res.status(200).json({
      success: true,
      message:
        targetStatus === 'confirmed'
          ? 'Đã xác nhận đơn hàng thành công.'
          : stockWasDeducted
            ? 'Đã hủy đơn hàng và hoàn lại số lượng tồn kho.'
            : 'Đã hủy đơn hàng thành công.',
    });
  } catch (err) {
    await connection.rollback();
    next(err);
  } finally {
    connection.release();
  }
};

module.exports = {
  createOrder,
  switchOrderToCod,
  getMyOrders,
  getOrderById,
  getAllOrders,
  updateOrderStatus,
};
