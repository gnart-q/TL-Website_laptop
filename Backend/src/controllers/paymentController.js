// Xử lý API Cổng thanh toán trực tuyến VNPay / MoMo Sandbox (/api/payments)

const crypto = require('crypto');
const pool = require('../config/db');
const { AppError } = require('../middlewares/errorHandler');
const {
  createPaymentUrlForOrder,
  verifyVnpaySignature,
  verifyMomoSignature,
  extractOrderIdFromRef,
  finalizeOrderPayment,
} = require('../services/paymentService');

// TẠO LẠI PAYMENT URL CHO ĐƠN HÀNG CHƯA THANH TOÁN
const createPaymentUrl = async (req, res, next) => {
  try {
    const { order_id, payment_method } = req.body;
    const orderId = Number(order_id);

    if (!Number.isInteger(orderId) || orderId <= 0) {
      throw new AppError('Mã đơn hàng không hợp lệ.', 400);
    }

    const [rows] = await pool.query(
      'SELECT id, customer_id, total_amount, payment_method, payment_status, status FROM orders WHERE id = ?',
      [orderId]
    );

    if (rows.length === 0) {
      throw new AppError('Không tìm thấy đơn hàng.', 404);
    }

    const order = rows[0];

    if (order.customer_id !== req.user.id) {
      throw new AppError('Bạn không có quyền thanh toán cho đơn hàng này.', 403);
    }

    if (order.status !== 'pending') {
      throw new AppError('Chỉ có thể thanh toán cho đơn hàng đang chờ xác nhận.', 400);
    }

    if (order.payment_status === 'paid') {
      throw new AppError('Đơn hàng này đã được thanh toán.', 400);
    }

    const targetMethod = payment_method || order.payment_method;
    if (!['VNPAY', 'MOMO'].includes(targetMethod)) {
      throw new AppError('Phương thức thanh toán trực tuyến chỉ hỗ trợ VNPAY hoặc MOMO.', 400);
    }

    if (targetMethod !== order.payment_method) {
      await pool.query(
        "UPDATE orders SET payment_method = ?, payment_status = 'unpaid' WHERE id = ?",
        [targetMethod, orderId]
      );
      order.payment_method = targetMethod;
    }

    const paymentInfo = await createPaymentUrlForOrder(order, req);

    return res.status(200).json({
      success: true,
      message: 'Tạo liên kết thanh toán thành công.',
      order_id: order.id,
      ...paymentInfo,
    });
  } catch (err) {
    next(err);
  }
};

// XỬ LÝ KẾT QUẢ TRẢ VỀ TỪ VNPAY (RETURN URL)
const handleVnpayReturn = async (req, res, next) => {
  try {
    const isValidSignature = verifyVnpaySignature(req.query);
    if (!isValidSignature) {
      throw new AppError('Chữ ký xác thực VNPay không hợp lệ.', 400);
    }

    const orderId = extractOrderIdFromRef(req.query.vnp_TxnRef);
    const amount = Number(req.query.vnp_Amount) / 100;
    const isSuccess = req.query.vnp_ResponseCode === '00';
    const transactionId = req.query.vnp_TransactionNo || req.query.vnp_TxnRef;

    const result = await finalizeOrderPayment({
      orderId,
      expectedAmount: amount,
      isSuccess,
      transactionId,
    });

    return res.status(200).json({
      success: isSuccess,
      message: isSuccess
        ? 'Thanh toán VNPay thành công.'
        : 'Thanh toán VNPay không thành công hoặc đã bị hủy.',
      order_id: orderId,
      payment_status: result.status,
      transaction_id: transactionId,
      response_code: req.query.vnp_ResponseCode,
    });
  } catch (err) {
    next(err);
  }
};

// XỬ LÝ VNPAY IPN (INSTANT PAYMENT NOTIFICATION)
const handleVnpayIpn = async (req, res) => {
  try {
    const isValidSignature = verifyVnpaySignature(req.query);
    if (!isValidSignature) {
      return res.status(200).json({ RspCode: '97', Message: 'Invalid Checksum' });
    }

    const orderId = extractOrderIdFromRef(req.query.vnp_TxnRef);
    const amount = Number(req.query.vnp_Amount) / 100;
    const isSuccess = req.query.vnp_ResponseCode === '00';
    const transactionId = req.query.vnp_TransactionNo || req.query.vnp_TxnRef;

    const result = await finalizeOrderPayment({
      orderId,
      expectedAmount: amount,
      isSuccess,
      transactionId,
    });

    if (result.alreadyPaid) {
      return res.status(200).json({ RspCode: '02', Message: 'Order already confirmed' });
    }

    return res.status(200).json({ RspCode: '00', Message: 'Confirm Success' });
  } catch (err) {
    if (err.statusCode === 404) {
      return res.status(200).json({ RspCode: '01', Message: 'Order not found' });
    }
    if (err.statusCode === 400 && err.message.includes('Số tiền')) {
      return res.status(200).json({ RspCode: '04', Message: 'Invalid amount' });
    }
    return res.status(200).json({ RspCode: '99', Message: err.message || 'Unknown error' });
  }
};

// XỬ LÝ KẾT QUẢ TRẢ VỀ TỪ MOMO (RETURN URL & IPN)
const handleMomoCallback = async (req, res, next) => {
  try {
    const params = req.method === 'POST' ? req.body : req.query;

    // Nếu là MoMo Return với mock sandbox hoặc real MoMo callback
    if (params.signature && !params.mock_skip_sig) {
      const valid = verifyMomoSignature(params);
      if (!valid) {
        throw new AppError('Chữ ký xác thực MoMo không hợp lệ.', 400);
      }
    }

    const orderId = extractOrderIdFromRef(params.orderId);
    const amount = params.amount !== undefined ? Number(params.amount) : null;
    const resultCode = Number(params.resultCode);
    const isSuccess = resultCode === 0;
    const transactionId = params.transId || params.orderId;

    const result = await finalizeOrderPayment({
      orderId,
      expectedAmount: amount,
      isSuccess,
      transactionId,
    });

    if (req.method === 'POST') {
      return res.status(204).send();
    }

    return res.status(200).json({
      success: isSuccess,
      message: isSuccess
        ? 'Thanh toán MoMo thành công.'
        : 'Thanh toán MoMo thất bại hoặc đã bị hủy.',
      order_id: orderId,
      payment_status: result.status,
      transaction_id: transactionId,
      result_code: resultCode,
    });
  } catch (err) {
    next(err);
  }
};

// TRANG GIẢ LẬP CỔNG THANH TOÁN SANDBOX NỘI BỘ (Khi chưa có tài khoản Merchant thật)
const sandboxCheckoutInfo = async (req, res, next) => {
  try {
    const { method = 'VNPAY' } = req.query;
    const rawOrderId = method === 'VNPAY' ? req.query.vnp_TxnRef : req.query.orderId;
    const orderId = extractOrderIdFromRef(rawOrderId);

    if (!Number.isInteger(orderId) || orderId <= 0) {
      throw new AppError('Mã giao dịch Sandbox không hợp lệ.', 400);
    }

    const [rows] = await pool.query(
      'SELECT id, total_amount, payment_method, payment_status, status FROM orders WHERE id = ?',
      [orderId]
    );

    if (rows.length === 0) {
      throw new AppError('Không tìm thấy đơn hàng.', 404);
    }

    return res.status(200).json({
      success: true,
      sandbox: true,
      message: 'Cổng thanh toán Sandbox nội bộ sẵn sàng xác nhận giao dịch.',
      method,
      order: {
        ...rows[0],
        total_amount: Number(rows[0].total_amount),
      },
      confirm_endpoint: '/api/payments/sandbox-confirm',
    });
  } catch (err) {
    next(err);
  }
};

// Xác nhận kết quả thanh toán giả lập trong Sandbox (thành công hoặc hủy).
const sandboxConfirmPayment = async (req, res, next) => {
  try {
    const { order_id, success = true } = req.body;
    const orderId = Number(order_id);

    if (!Number.isInteger(orderId) || orderId <= 0) {
      throw new AppError('Mã đơn hàng không hợp lệ.', 400);
    }

    const [rows] = await pool.query(
      'SELECT id, customer_id, total_amount, payment_method FROM orders WHERE id = ?',
      [orderId]
    );

    if (rows.length === 0) {
      throw new AppError('Không tìm thấy đơn hàng.', 404);
    }

    const order = rows[0];
    if (order.customer_id !== req.user.id) {
      throw new AppError('Bạn không có quyền xác nhận thanh toán đơn hàng này.', 403);
    }

    const isSuccess = Boolean(success);
    const transactionId = `SANDBOX_${order.payment_method}_${crypto.randomBytes(4).toString('hex').toUpperCase()}`;

    const result = await finalizeOrderPayment({
      orderId,
      expectedAmount: Number(order.total_amount),
      isSuccess,
      transactionId,
    });

    return res.status(200).json({
      success: isSuccess,
      message: isSuccess
        ? 'Xác nhận thanh toán Sandbox thành công! Tồn kho đã được cập nhật.'
        : 'Giao dịch Sandbox đã bị hủy. Tồn kho và giỏ hàng được giữ nguyên.',
      order_id: orderId,
      payment_status: result.status,
      transaction_id: transactionId,
    });
  } catch (err) {
    next(err);
  }
};

module.exports = {
  createPaymentUrl,
  handleVnpayReturn,
  handleVnpayIpn,
  handleMomoCallback,
  sandboxCheckoutInfo,
  sandboxConfirmPayment,
};
