// Chuẩn hóa đối tượng lỗi HTTP và xử lý lỗi tập trung cho Express

// Lớp AppError mở rộng từ Error mặc định của JavaScript.
class AppError extends Error {
  constructor(message, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
    this.isOperational = true; // Đánh dấu đây là lỗi nghiệp vụ đã lường trước
  }
}

// Middleware xử lý khi client gọi vào một endpoint không tồn tại (404 Not Found).
const notFoundHandler = (req, res, next) => {
  res.status(404).json({
    success: false,
    message: `Không tìm thấy đường dẫn API: ${req.method} ${req.originalUrl}`,
  });
};

// Middleware xử lý lỗi tập trung của Express (luôn có đủ 4 tham số: err, req, res, next).
const errorHandler = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Đã xảy ra lỗi không xác định.';

  // Xử lý một số mã lỗi phổ biến từ MySQL (nếu controller chưa bắt riêng)
  if (err.code === 'ER_DUP_ENTRY') {
    statusCode = 409;
    message = 'Dữ liệu bị trùng lặp với bản ghi đã tồn tại trong hệ thống.';
  } else if (err.code === 'ER_NO_REFERENCED_ROW_2') {
    statusCode = 400;
    message = 'Dữ liệu tham chiếu (khóa ngoại) không tồn tại.';
  } else if (err.code === 'ECONNREFUSED') {
    statusCode = 500;
    message = 'Không thể kết nối tới cơ sở dữ liệu MySQL.';
  }

  // Ghi log chi tiết ở server để lập trình viên kiểm tra khi có lỗi hệ thống (>= 500)
  if (statusCode >= 500) {
    console.error('[Server Error]:', err);
  }

  // Hạn chế tiết lộ thông tin kỹ thuật chi tiết trong thông báo lỗi gửi về client ở production
  if (statusCode >= 500 && process.env.NODE_ENV === 'production') {
    message = 'Lỗi máy chủ nội bộ. Vui lòng thử lại sau.';
  }

  res.status(statusCode).json({
    success: false,
    message,
  });
};

module.exports = {
  AppError,
  notFoundHandler,
  errorHandler,
};
