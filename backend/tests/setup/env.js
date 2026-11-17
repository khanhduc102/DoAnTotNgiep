// Chạy trước mỗi file test (Jest setupFiles), trước khi file test nạp Prisma:
// trỏ DATABASE_URL sang database kiểm thử và thư mục ảnh sang uploads-test.
const { testDatabaseUrl, assertTestDatabase, UPLOAD_DIR } = require('./testDatabase');

const url = testDatabaseUrl();
assertTestDatabase(url);
process.env.DATABASE_URL = url;
process.env.UPLOAD_DIR = UPLOAD_DIR;
// Bộ test đăng nhập/đăng ký rất nhiều lần: nới ngưỡng giới hạn (tests/security.test.js tự đặt ngưỡng thấp để kiểm tra)
process.env.LOGIN_RATE_LIMIT = '1000';
process.env.REGISTER_RATE_LIMIT = '1000';
