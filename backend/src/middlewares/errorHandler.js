const multer = require('multer');
const AppError = require('../utils/AppError');
const { UPLOAD_LIMIT_MESSAGES } = require('./uploadMiddleware');

// Route không tồn tại
function notFound(req, res) {
  res.status(404).json({ message: `Không tìm thấy ${req.method} ${req.originalUrl}` });
}

// Lỗi của multer khi tải ảnh lên (quá dung lượng, quá số ảnh, sai tên trường...)
function uploadErrorMessage(err, field) {
  const messages = UPLOAD_LIMIT_MESSAGES[field];
  if (messages && err.code === 'LIMIT_FILE_SIZE') return messages.size;
  if (messages && (err.code === 'LIMIT_FILE_COUNT' || err.code === 'LIMIT_UNEXPECTED_FILE')) return messages.count;
  return 'Tệp tải lên không hợp lệ';
}

// Express 5 tự chuyển lỗi của hàm async vào đây
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  if (err instanceof AppError) {
    const body = { message: err.message };
    if (err.errors) body.errors = err.errors;
    return res.status(err.statusCode).json(body);
  }
  if (err instanceof multer.MulterError) {
    // Lỗi đếm số file không có err.field, khi đó lấy theo route (ảnh đánh giá, ảnh phòng hay ảnh đại diện)
    const routeField = req.originalUrl.includes('/reviews') ? 'photos' : req.originalUrl.startsWith('/api/rooms') ? 'images' : 'avatar';
    const field = err.field || routeField;
    const message = uploadErrorMessage(err, field);
    return res.status(400).json({ message, errors: { [field]: message } });
  }
  // Body JSON sai cú pháp
  if (err.type === 'entity.parse.failed') {
    return res.status(400).json({ message: 'Dữ liệu JSON không hợp lệ' });
  }
  // Body vượt giới hạn của express.json() (100 KB): lỗi của người gửi, không phải lỗi máy chủ
  if (err.type === 'entity.too.large') {
    return res.status(413).json({ message: 'Dữ liệu gửi lên quá lớn' });
  }
  // Không in err.message: lỗi Prisma có thể chứa dữ liệu câu lệnh (vd hash mật khẩu).
  // Chỉ ghi tên lỗi, mã lỗi và vị trí trong code (chỉ lấy các dòng "at ..." của stack).
  const where = (err.stack || '')
    .split('\n')
    .filter((line) => /^\s+at /.test(line))
    .slice(0, 5)
    .join('\n');
  console.error(`[500] ${req.method} ${req.originalUrl} - ${err.name}${err.code ? ` (${err.code})` : ''}\n${where}`);
  res.status(500).json({ message: 'Lỗi máy chủ' });
}

module.exports = { notFound, errorHandler };
