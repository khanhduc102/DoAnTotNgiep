const jwt = require('jsonwebtoken');
const userRepository = require('../repositories/UserRepository');
const AppError = require('../utils/AppError');
const toPublicUser = require('../utils/publicUser');
const passwordFingerprint = require('../utils/passwordFingerprint');

// Bắt buộc đăng nhập: kiểm tra JWT trong header "Authorization: Bearer <token>"
async function authenticate(req, res, next) {
  const header = req.headers.authorization || '';
  const [scheme, token] = header.split(' ');
  if (scheme !== 'Bearer' || !token) throw new AppError(401, 'Vui lòng đăng nhập');

  let payload;
  try {
    payload = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    throw new AppError(401, 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn');
  }

  // Tra lại DB để tài khoản bị Admin khóa (UC-08) bị chặn ngay, không chờ token hết hạn
  const user = await userRepository.findById(payload.id);
  if (!user) throw new AppError(401, 'Tài khoản không tồn tại');
  // Mật khẩu đã đổi sau khi cấp token (quên mật khẩu, UC-17) -> token cũ hết hiệu lực
  if (payload.pwd !== passwordFingerprint(user.password)) {
    throw new AppError(401, 'Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại');
  }
  if (user.status === 'LOCKED') throw new AppError(403, 'Tài khoản đã bị khóa');

  // User mới nhất từ DB (đã bỏ mật khẩu); GET /auth/me trả về chính object này
  req.user = toPublicUser(user);
  next();
}

// Giới hạn vai trò, dùng sau authenticate. Ví dụ: authorize('OWNER')
function authorize(...roles) {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) throw new AppError(403, 'Bạn không có quyền thực hiện chức năng này');
    next();
  };
}

// Đăng nhập không bắt buộc (trang công khai biết thêm ai đang xem): không có token, token sai / hết hạn,
// tài khoản bị khóa -> coi như khách (req.user để trống), không báo lỗi.
async function optionalAuthenticate(req, res, next) {
  if (req.headers.authorization) {
    try {
      await authenticate(req, res, () => {});
    } catch {
      req.user = undefined;
    }
  }
  next();
}

module.exports = { authenticate, authorize, optionalAuthenticate };
