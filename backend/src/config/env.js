// Kiểm tra biến môi trường ngay khi khởi động, sai thì dừng server
const REQUIRED_ENV = ['DATABASE_URL', 'JWT_SECRET', 'JWT_EXPIRES_IN'];
const MIN_JWT_SECRET_LENGTH = 32;

// Trả về danh sách lỗi (rỗng = hợp lệ). Khi chạy production (NODE_ENV=production) còn bắt buộc:
// CLIENT_URL (CORS chỉ cho phép đúng địa chỉ frontend) và JWT_SECRET dài, khó đoán.
function validateEnv(env = process.env) {
  const problems = [];
  const missing = REQUIRED_ENV.filter((key) => !env[key]);
  if (missing.length > 0) problems.push(`Thiếu biến môi trường: ${missing.join(', ')}`);
  if (env.NODE_ENV === 'production') {
    if (!env.CLIENT_URL) problems.push('Thiếu CLIENT_URL (địa chỉ frontend được phép gọi API)');
    if (env.JWT_SECRET && env.JWT_SECRET.length < MIN_JWT_SECRET_LENGTH) {
      problems.push(`JWT_SECRET phải dài ít nhất ${MIN_JWT_SECRET_LENGTH} ký tự khi chạy production`);
    }
  }
  return problems;
}

function checkEnv() {
  const problems = validateEnv();
  if (problems.length > 0) {
    console.error(`${problems.join('. ')}. Xem file .env.example`);
    process.exit(1);
  }
}

module.exports = checkEnv;
module.exports.validateEnv = validateEnv;
