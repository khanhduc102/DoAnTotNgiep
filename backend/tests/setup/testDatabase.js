// Database riêng cho bộ kiểm thử: không bao giờ chạy trên database thật.
// TEST_DATABASE_URL nếu có; không thì lấy DATABASE_URL (file .env) và đổi tên database thành "<tên>_test".
const path = require('path');

const TEST_SUFFIX = '_test';
const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads-test');
// Tài khoản seed trong database kiểm thử luôn dùng miền .local (không nhận được thư) thay cho Gmail thật trong .env,
// để bộ test không bao giờ gửi email tới người thật
const TEST_SEED_EMAILS = {
  SEED_ADMIN_EMAIL: 'admin@seed.test.duchome.local',
  SEED_OWNER_EMAIL: 'owner@seed.test.duchome.local',
  SEED_TENANT_EMAIL: 'tenant@seed.test.duchome.local',
};

function testDatabaseUrl() {
  const source = process.env.TEST_DATABASE_URL || process.env.DATABASE_URL;
  if (!source) throw new Error('Thiếu DATABASE_URL (hoặc TEST_DATABASE_URL) trong .env');
  const url = new URL(source);
  const name = url.pathname.replace(/^\//, '');
  if (!process.env.TEST_DATABASE_URL) url.pathname = `/${name}${TEST_SUFFIX}`;
  return url.toString();
}

// Tên database trong URL
function databaseName(url) {
  return new URL(url).pathname.replace(/^\//, '');
}

// Chốt an toàn: chỉ cho phép database có tên kết thúc bằng "_test"
function assertTestDatabase(url) {
  const name = databaseName(url);
  if (!name.endsWith(TEST_SUFFIX)) {
    throw new Error(`Dừng kiểm thử: database "${name}" không phải database kiểm thử (phải kết thúc bằng "${TEST_SUFFIX}")`);
  }
  return name;
}

module.exports = { testDatabaseUrl, databaseName, assertTestDatabase, UPLOAD_DIR, TEST_SEED_EMAILS };
