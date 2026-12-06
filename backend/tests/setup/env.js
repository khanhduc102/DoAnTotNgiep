// Chạy trước mỗi file test (Jest setupFiles), trước khi file test nạp Prisma:
// trỏ DATABASE_URL sang database kiểm thử và thư mục ảnh sang uploads-test.
const { testDatabaseUrl, assertTestDatabase, UPLOAD_DIR, TEST_SEED_EMAILS } = require('./testDatabase');

const url = testDatabaseUrl();
assertTestDatabase(url);
process.env.DATABASE_URL = url;
process.env.UPLOAD_DIR = UPLOAD_DIR;
Object.assign(process.env, TEST_SEED_EMAILS);
// Bộ test đăng nhập/đăng ký rất nhiều lần: nới ngưỡng giới hạn (tests/security.test.js tự đặt ngưỡng thấp để kiểm tra)
process.env.LOGIN_RATE_LIMIT = '1000';
process.env.REGISTER_RATE_LIMIT = '1000';
process.env.FORGOT_PASSWORD_RATE_LIMIT = '1000';
process.env.CHANGE_PASSWORD_RATE_LIMIT = '1000';
process.env.ASSISTANT_RATE_LIMIT = '1000';
// Trợ lý tìm phòng (UC-23): không bao giờ gọi Claude API thật khi kiểm thử, kể cả khi .env có key.
// Test của trợ lý tự gắn một AI giả vào RoomAssistantService.
process.env.ANTHROPIC_API_KEY = '';
// Thư (quên mật khẩu) chỉ giữ trong bộ nhớ để test đọc, không bao giờ gửi thật
process.env.MAIL_TRANSPORT = 'memory';
