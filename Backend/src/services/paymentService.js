// Xử lý tạo chữ ký HMAC, tạo Payment URL (VNPay/MoMo Sandbox)

const crypto = require('crypto');
const pool = require('../config/db');
const { AppError } = require('../middlewares/errorHandler');

const DEV_VNPAY_SECRET = 'laptop_store_vnpay_sandbox_secret';
const DEV_MOMO_SECRET = 'laptop_store_momo_sandbox_secret';

// Định dạng thời gian YYYYMMDDHHmmss theo chuẩn VNPay.
const formatVnpDate = (date = new Date()) => {
  const pad = (n) => String(n).padStart(2, '0');
  return (
    String(date.getFullYear()) +
    pad(date.getMonth() + 1) +
    pad(date.getDate()) +
    pad(date.getHours()) +
    pad(date.getMinutes()) +
    pad(date.getSeconds())
  );
};

// Sắp xếp tham số theo thứ tự alphabet và mã hóa URL theo chuẩn VNPay.
const sortObject = (obj) => {
  const sorted = {};
  const keys = Object.keys(obj).sort();
  for (const key of keys) {
    sorted[encodeURIComponent(key)] = encodeURIComponent(String(obj[key])).replace(/%20/g, '+');
  }
  return sorted;
};

const buildQueryString = (sortedObj) =>
  Object.keys(sortedObj)
    .map((key) => `${key}=${sortedObj[key]}`)
    .join('&');

// Lấy base URL của server hiện tại từ request hoặc biến môi trường.
const getServerBaseUrl = (req) => {
  if (req && req.get && req.get('host')) {
    return `${req.protocol}://${req.get('host')}`;
  }
  const port = Number(process.env.PORT) || 5000;
  return `http://localhost:${port}`;
};

// Tạo Payment URL cho VNPay (dùng Sandbox thật nếu có key, hoặc Sandbox nội bộ nếu chưa cấu hì...
const createVnpayPaymentUrl = (order, req) => {
  const tmnCode = process.env.VNPAY_TMN_CODE;
  const hashSecret = process.env.VNPAY_HASH_SECRET || DEV_VNPAY_SECRET;
  const isMockSandbox = !tmnCode || !process.env.VNPAY_HASH_SECRET;

  const baseUrl = getServerBaseUrl(req);
  const returnUrl = process.env.VNPAY_RETURN_URL || `${baseUrl}/api/payments/vnpay-return`;
  const vnpUrl = isMockSandbox
    ? `${baseUrl}/api/payments/sandbox-checkout`
    : process.env.VNPAY_URL || 'https://sandbox.vnpayment.vn/paymentv2/vpcpay.html';

  const ipAddr =
    req?.headers?.['x-forwarded-for']?.split(',')[0]?.trim() ||
    req?.socket?.remoteAddress ||
    '127.0.0.1';

  const vnpParams = {
    vnp_Version: '2.1.0',
    vnp_Command: 'pay',
    vnp_TmnCode: tmnCode || 'SANDBOX_TMN',
    vnp_Locale: 'vn',
    vnp_CurrCode: 'VND',
    vnp_TxnRef: `${order.id}_${Date.now()}`,
    vnp_OrderInfo: `Thanh toan don hang laptop #${order.id}`,
    vnp_OrderType: 'other',
    vnp_Amount: Math.round(Number(order.total_amount) * 100),
    vnp_ReturnUrl: returnUrl,
    vnp_IpAddr: ipAddr,
    vnp_CreateDate: formatVnpDate(new Date()),
  };

  const sortedParams = sortObject(vnpParams);
  const signData = buildQueryString(sortedParams);
  const hmac = crypto.createHmac('sha512', hashSecret);
  const secureHash = hmac.update(Buffer.from(signData, 'utf-8')).digest('hex');

  const paymentUrl = `${vnpUrl}?${signData}&vnp_SecureHash=${secureHash}`;

  return {
    payment_url: paymentUrl,
    provider: 'VNPAY',
    is_mock_sandbox: isMockSandbox,
    txn_ref: vnpParams.vnp_TxnRef,
  };
};

// Xác thực chữ ký HMAC-SHA512 trả về từ VNPay Return / IPN.
const verifyVnpaySignature = (queryParams) => {
  const hashSecret = process.env.VNPAY_HASH_SECRET || DEV_VNPAY_SECRET;
  const receivedHash = queryParams.vnp_SecureHash;

  if (!receivedHash) {
    return false;
  }

  const cloned = { ...queryParams };
  delete cloned.vnp_SecureHash;
  delete cloned.vnp_SecureHashType;

  const sortedParams = sortObject(cloned);
  const signData = buildQueryString(sortedParams);
  const expectedHash = crypto
    .createHmac('sha512', hashSecret)
    .update(Buffer.from(signData, 'utf-8'))
    .digest('hex');

  const bufA = Buffer.from(String(receivedHash).toLowerCase(), 'utf-8');
  const bufB = Buffer.from(expectedHash.toLowerCase(), 'utf-8');

  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
};

// Tạo Payment URL cho MoMo (dùng MoMo Test API nếu có key, hoặc Sandbox nội bộ).
const createMomoPaymentUrl = async (order, req) => {
  const partnerCode = process.env.MOMO_PARTNER_CODE;
  const accessKey = process.env.MOMO_ACCESS_KEY;
  const secretKey = process.env.MOMO_SECRET_KEY || DEV_MOMO_SECRET;
  const isMockSandbox = !partnerCode || !accessKey || !process.env.MOMO_SECRET_KEY;

  const baseUrl = getServerBaseUrl(req);
  const redirectUrl = process.env.MOMO_RETURN_URL || `${baseUrl}/api/payments/momo-return`;
  const ipnUrl = process.env.MOMO_IPN_URL || `${baseUrl}/api/payments/momo-ipn`;
  const amount = Math.round(Number(order.total_amount));
  const momoOrderId = `${order.id}_${Date.now()}`;
  const requestId = `REQ_${order.id}_${Date.now()}`;
  const orderInfo = `Thanh toan don hang laptop #${order.id}`;
  const requestType = 'captureWallet';
  const extraData = '';

  const rawSignature =
    `accessKey=${accessKey || 'SANDBOX_ACCESS'}&amount=${amount}&extraData=${extraData}` +
    `&ipnUrl=${ipnUrl}&orderId=${momoOrderId}&orderInfo=${orderInfo}` +
    `&partnerCode=${partnerCode || 'SANDBOX_PARTNER'}&redirectUrl=${redirectUrl}` +
    `&requestId=${requestId}&requestType=${requestType}`;

  const signature = crypto.createHmac('sha256', secretKey).update(rawSignature).digest('hex');

  if (!isMockSandbox) {
    const endpoint = process.env.MOMO_ENDPOINT || 'https://test-payment.momo.vn/v2/gateway/api/create';
    const payload = {
      partnerCode,
      accessKey,
      requestId,
      amount: String(amount),
      orderId: momoOrderId,
      orderInfo,
      redirectUrl,
      ipnUrl,
      extraData,
      requestType,
      signature,
      lang: 'vi',
    };

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    });

    const data = await response.json();
    if (!response.ok || !data.payUrl) {
      throw new AppError(data.message || 'Không thể khởi tạo giao dịch thanh toán MoMo.', 502);
    }

    return {
      payment_url: data.payUrl,
      provider: 'MOMO',
      is_mock_sandbox: false,
      txn_ref: momoOrderId,
    };
  }

  // Fallback Sandbox nội bộ khi chưa cấu hình tài khoản MoMo Merchant
  const params = new URLSearchParams({
    method: 'MOMO',
    partnerCode: 'SANDBOX_PARTNER',
    orderId: momoOrderId,
    requestId,
    amount: String(amount),
    orderInfo,
    redirectUrl,
    signature,
  });

  return {
    payment_url: `${baseUrl}/api/payments/sandbox-checkout?${params.toString()}`,
    provider: 'MOMO',
    is_mock_sandbox: true,
    txn_ref: momoOrderId,
  };
};

// Xác thực chữ ký MoMo cho IPN / Return.
const verifyMomoSignature = (params) => {
  const accessKey = process.env.MOMO_ACCESS_KEY || 'SANDBOX_ACCESS';
  const secretKey = process.env.MOMO_SECRET_KEY || DEV_MOMO_SECRET;

  if (!params.signature) {
    return false;
  }

  const rawSignature =
    `accessKey=${accessKey}&amount=${params.amount ?? ''}&extraData=${params.extraData ?? ''}` +
    `&message=${params.message ?? ''}&orderId=${params.orderId ?? ''}&orderInfo=${params.orderInfo ?? ''}` +
    `&orderType=${params.orderType ?? ''}&partnerCode=${params.partnerCode ?? ''}` +
    `&payType=${params.payType ?? ''}&requestId=${params.requestId ?? ''}` +
    `&responseTime=${params.responseTime ?? ''}&resultCode=${params.resultCode ?? ''}` +
    `&transId=${params.transId ?? ''}`;

  const expectedSignature = crypto
    .createHmac('sha256', secretKey)
    .update(rawSignature)
    .digest('hex');

  const bufA = Buffer.from(String(params.signature).toLowerCase(), 'utf-8');
  const bufB = Buffer.from(expectedSignature.toLowerCase(), 'utf-8');

  return bufA.length === bufB.length && crypto.timingSafeEqual(bufA, bufB);
};

// Hàm điều phối tạo Payment URL theo payment_method ('VNPAY' hoặc 'MOMO').
const createPaymentUrlForOrder = async (order, req) => {
  if (order.payment_method === 'VNPAY') {
    return createVnpayPaymentUrl(order, req);
  }
  if (order.payment_method === 'MOMO') {
    return createMomoPaymentUrl(order, req);
  }
  throw new AppError('Phương thức thanh toán trực tuyến không hợp lệ.', 400);
};

// Trích xuất ID đơn hàng gốc từ mã tham chiếu giao dịch (`<orderId>_<timestamp>` hoặc `<orderI...
const extractOrderIdFromRef = (txnRef) => {
  if (!txnRef) return NaN;
  const firstPart = String(txnRef).split('_')[0];
  return Number(firstPart);
};

// Hoàn tất hoặc ghi nhận thất bại giao dịch thanh toán trong Transaction:
const finalizeOrderPayment = async ({ orderId, expectedAmount, isSuccess, transactionId }) => {
  const connection = await pool.getConnection();

  try {
    await connection.beginTransaction();

    const [orderRows] = await connection.query(
      'SELECT id, customer_id, total_amount, payment_method, payment_status, status FROM orders WHERE id = ? FOR UPDATE',
      [orderId]
    );

    if (orderRows.length === 0) {
      throw new AppError('Không tìm thấy đơn hàng để đối soát thanh toán.', 404);
    }

    const order = orderRows[0];

    if (expectedAmount !== undefined && expectedAmount !== null) {
      const diff = Math.abs(Number(order.total_amount) - Number(expectedAmount));
      if (diff > 1) {
        throw new AppError('Số tiền thanh toán không khớp với giá trị đơn hàng.', 400);
      }
    }

    // Xử lý idempotent nếu cổng thanh toán gọi IPN/Return nhiều lần
    if (order.payment_status === 'paid') {
      await connection.commit();
      return { alreadyPaid: true, status: 'paid', order };
    }

    if (order.status !== 'pending') {
      throw new AppError('Đơn hàng không còn ở trạng thái chờ xử lý.', 400);
    }

    if (!isSuccess) {
      await connection.query(
        `UPDATE orders
         SET payment_status = 'failed', transaction_id = COALESCE(?, transaction_id)
         WHERE id = ?`,
        [transactionId ? String(transactionId).slice(0, 100) : null, orderId]
      );
      await connection.commit();
      return { alreadyPaid: false, status: 'failed', order };
    }

    // Lấy chi tiết sản phẩm thuộc đơn hàng và khóa dòng sản phẩm để trừ tồn kho an toàn
    const [orderItems] = await connection.query(
      'SELECT product_id, quantity FROM order_items WHERE order_id = ?',
      [orderId]
    );

    if (orderItems.length === 0) {
      throw new AppError('Đơn hàng không có sản phẩm chi tiết.', 400);
    }

    const productIds = orderItems.map((item) => item.product_id);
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
      `UPDATE orders
       SET payment_status = 'paid', transaction_id = ?
       WHERE id = ?`,
      [transactionId ? String(transactionId).slice(0, 100) : `TXN_${orderId}_${Date.now()}`, orderId]
    );

    // Xóa các sản phẩm thuộc đơn hàng khỏi giỏ hàng của khách hàng
    await connection.query(
      `DELETE FROM carts WHERE customer_id = ? AND product_id IN (${placeholders})`,
      [order.customer_id, ...productIds]
    );

    await connection.commit();

    return { alreadyPaid: false, status: 'paid', order };
  } catch (err) {
    await connection.rollback();
    throw err;
  } finally {
    connection.release();
  }
};

module.exports = {
  createPaymentUrlForOrder,
  createVnpayPaymentUrl,
  createMomoPaymentUrl,
  verifyVnpaySignature,
  verifyMomoSignature,
  extractOrderIdFromRef,
  finalizeOrderPayment,
};
