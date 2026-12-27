// Tiện ích chuẩn hóa URL và lưu file ảnh tải lên cho Sản phẩm, Thương hiệu, Danh mục

const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { AppError } = require('../middlewares/errorHandler');

const MAX_IMAGE_UPLOAD_BYTES = 5 * 1024 * 1024;
const DATA_URL_IMAGE_REGEX =
  /^data:image\/(png|jpeg|jpg|webp|gif|svg\+xml);base64,([A-Za-z0-9+/=\s]+)$/i;

// Chuẩn hóa chuỗi URL hình ảnh và kiểm tra độ dài phù hợp VARCHAR(255).
const normalizeImgUrl = (rawImg) => {
  if (rawImg === undefined || rawImg === null || String(rawImg).trim() === '') {
    return null;
  }
  const trimmed = String(rawImg).trim();
  if (trimmed.length > 255) {
    throw new AppError('URL hình ảnh không được vượt quá 255 ký tự.', 400);
  }
  return trimmed;
};

// Giải mã Data URL base64, kiểm tra dung lượng/an toàn và lưu vào thư mục uploads/<folder>.
const saveBase64Image = async (dataUrl, folder, prefix, req) => {
  if (!dataUrl || typeof dataUrl !== 'string') {
    throw new AppError('Vui lòng chọn file ảnh hợp lệ để tải lên.', 400);
  }

  const match = dataUrl.trim().match(DATA_URL_IMAGE_REGEX);
  if (!match) {
    throw new AppError('Chỉ hỗ trợ định dạng ảnh PNG, JPG, JPEG, WEBP, GIF hoặc SVG.', 400);
  }

  const rawSubtype = match[1].toLowerCase();
  const ext =
    rawSubtype === 'jpeg'
      ? 'jpg'
      : rawSubtype === 'svg+xml'
        ? 'svg'
        : rawSubtype;

  const base64Content = match[2].replace(/\s+/g, '');
  const buffer = Buffer.from(base64Content, 'base64');

  if (buffer.length === 0) {
    throw new AppError('File ảnh trống hoặc không hợp lệ.', 400);
  }
  if (buffer.length > MAX_IMAGE_UPLOAD_BYTES) {
    throw new AppError('Dung lượng ảnh tối đa là 5MB.', 400);
  }

  if (ext === 'svg') {
    const svgText = buffer.toString('utf8').toLowerCase();
    if (/<script|\bon[a-z]+\s*=|javascript:/i.test(svgText)) {
      throw new AppError('File SVG chứa nội dung không an toàn.', 400);
    }
  }

  const uploadDir = path.join(__dirname, '../../uploads', folder);
  fs.mkdirSync(uploadDir, { recursive: true });

  const fileName = `${prefix}-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
  const filePath = path.join(uploadDir, fileName);
  await fs.promises.writeFile(filePath, buffer);

  return `${req.protocol}://${req.get('host')}/uploads/${folder}/${fileName}`;
};

module.exports = {
  normalizeImgUrl,
  saveBase64Image,
};
