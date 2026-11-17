// Chốt an toàn của bộ kiểm thử: chỉ chạy trên database có tên kết thúc bằng "_test".
const assert = require('node:assert/strict');
const { assertTestDatabase, databaseName } = require('./setup/testDatabase');

describe('Cô lập database kiểm thử', () => {
  it('đang chạy trên database "<tên>_test", không phải database thật', () => {
    assert.match(databaseName(process.env.DATABASE_URL), /_test$/);
  });

  it('từ chối database không có đuôi _test', () => {
    assert.throws(() => assertTestDatabase('mysql://user:pass@localhost:3306/duchome'), /không phải database kiểm thử/);
    assert.equal(assertTestDatabase('mysql://user:pass@localhost:3306/duchome_test'), 'duchome_test');
  });
});
