// Test GET /api/amenities (danh sách tiện ích cho form đăng tin và bộ lọc tìm phòng)
// Chạy: npm test (database kiểm thử riêng <tên>_test, tự xóa tài khoản test sau khi chạy)
const assert = require('node:assert/strict');
const app = require('../src/app');
const prisma = require('../src/config/prisma');

// Đuôi email riêng: các file test khác chạy song song và tự xóa dữ liệu của mình
const TEST_DOMAIN = '@amenity.test.duchome.local';

let server;
let baseUrl;
let token;

const cleanUp = () => prisma.user.deleteMany({ where: { email: { endsWith: TEST_DOMAIN } } });

beforeAll(async () => {
  await cleanUp();
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  baseUrl = `http://localhost:${server.address().port}/api`;
  const res = await fetch(`${baseUrl}/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      fullName: 'Tiện Ích Test',
      email: `amenity${Date.now()}${TEST_DOMAIN}`,
      password: 'matkhau123',
      phone: '0912345678',
      role: 'TENANT',
    }),
  });
  token = JSON.parse(await res.text()).data.token;
});

afterAll(async () => {
  await cleanUp();
  server.close();
  await prisma.$disconnect();
});

// Từ Task #9: công khai để bộ lọc tìm phòng dùng được khi chưa đăng nhập
it('không có token vẫn xem được (200)', async () => {
  const res = await fetch(`${baseUrl}/amenities`);
  assert.equal(res.status, 200);
  assert.ok(JSON.parse(await res.text()).data.length > 0);
});

it('có token: trả đủ tiện ích trong DB, chỉ gồm id và name, sắp theo tên', async () => {
  const res = await fetch(`${baseUrl}/amenities`, { headers: { Authorization: `Bearer ${token}` } });
  assert.equal(res.status, 200);
  const { data } = JSON.parse(await res.text());
  assert.equal(data.length, await prisma.amenity.count());
  assert.ok(data.length > 0);
  assert.ok(data.every((item) => Object.keys(item).sort().join() === 'id,name'));
  const names = data.map((item) => item.name);
  assert.deepEqual(names, [...names].sort((a, b) => a.localeCompare(b)));
});
