const { rateLimit, ipKeyGenerator } = require('express-rate-limit');

// Ngưỡng đọc từ biến môi trường (số nguyên dương), không có thì dùng mặc định
function limitFromEnv(key, fallback) {
  const value = Number(process.env[key]);
  return Number.isInteger(value) && value > 0 ? value : fallback;
}

const FIFTEEN_MINUTES = 15 * 60 * 1000;
const ONE_HOUR = 60 * 60 * 1000;

// Đăng nhập: tối đa LOGIN_RATE_LIMIT lần SAI trong 15 phút cho mỗi cặp IP + email (mặc định 10).
// Đăng nhập đúng không bị tính (skipSuccessfulRequests); vượt ngưỡng -> 429.
const loginLimiter = rateLimit({
  windowMs: FIFTEEN_MINUTES,
  limit: limitFromEnv('LOGIN_RATE_LIMIT', 10),
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req) => `${ipKeyGenerator(req.ip)}|${String(req.body?.email ?? '').trim().toLowerCase()}`,
  message: { message: 'Bạn đã đăng nhập sai quá nhiều lần, vui lòng thử lại sau 15 phút' },
});

// Đăng ký: tối đa REGISTER_RATE_LIMIT lần trong 1 giờ cho mỗi IP (mặc định 20)
const registerLimiter = rateLimit({
  windowMs: ONE_HOUR,
  limit: limitFromEnv('REGISTER_RATE_LIMIT', 20),
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Bạn đã đăng ký quá nhiều lần, vui lòng thử lại sau' },
});

// Quên mật khẩu: tối đa FORGOT_PASSWORD_RATE_LIMIT lần trong 1 giờ cho mỗi cặp IP + email (mặc định 5),
// tránh dùng chức năng này để gửi thư hàng loạt tới một hộp thư
const forgotPasswordLimiter = rateLimit({
  windowMs: ONE_HOUR,
  limit: limitFromEnv('FORGOT_PASSWORD_RATE_LIMIT', 5),
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req) => `${ipKeyGenerator(req.ip)}|${String(req.body?.email ?? '').trim().toLowerCase()}`,
  message: { message: 'Bạn đã yêu cầu đặt lại mật khẩu quá nhiều lần, vui lòng thử lại sau 1 giờ' },
});

// Bình luận, đánh giá phòng (UC-21): tối đa REVIEW_RATE_LIMIT lần gửi trong 1 giờ cho mỗi tài khoản (mặc định 30),
// chống spam. Đặt sau authenticate để tính theo người dùng.
const reviewLimiter = rateLimit({
  windowMs: ONE_HOUR,
  limit: limitFromEnv('REVIEW_RATE_LIMIT', 30),
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req) => `user-${req.user.id}`,
  message: { message: 'Bạn gửi bình luận quá nhiều, vui lòng thử lại sau' },
});

// Đổi mật khẩu (UC-22): tối đa CHANGE_PASSWORD_RATE_LIMIT lần SAI trong 15 phút cho mỗi tài khoản (mặc định 5),
// chống dò mật khẩu hiện tại khi ai đó cầm được máy đang đăng nhập. Đổi thành công không bị tính.
// Đặt sau authenticate để tính theo người dùng.
const changePasswordLimiter = rateLimit({
  windowMs: FIFTEEN_MINUTES,
  limit: limitFromEnv('CHANGE_PASSWORD_RATE_LIMIT', 5),
  skipSuccessfulRequests: true,
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  keyGenerator: (req) => `user-${req.user.id}`,
  message: { message: 'Bạn nhập sai mật khẩu quá nhiều lần, vui lòng thử lại sau 15 phút' },
});

// Trợ lý tìm phòng (UC-23): tối đa ASSISTANT_RATE_LIMIT câu hỏi trong 1 giờ cho mỗi IP (mặc định 20).
// Mỗi câu hỏi là một lần gọi Claude API có tính phí, nên giới hạn để không bị dùng tràn lan.
const assistantLimiter = rateLimit({
  windowMs: ONE_HOUR,
  limit: limitFromEnv('ASSISTANT_RATE_LIMIT', 20),
  standardHeaders: 'draft-8',
  legacyHeaders: false,
  message: { message: 'Bạn đã hỏi trợ lý quá nhiều lần, vui lòng thử lại sau hoặc dùng bộ lọc bên dưới' },
});

module.exports = { loginLimiter, registerLimiter, forgotPasswordLimiter, reviewLimiter, changePasswordLimiter, assistantLimiter };
