// Test UC-08 Quản lý tài khoản: /api/admin/users (danh sách, lọc, khóa, mở khóa, phân quyền).
// Chạy: npm test (database kiểm thử riêng <tên>_test, tự xóa dữ liệu test sau khi chạy)
const assert = require('node:assert/strict');
const app = require('../src/app');
const prisma = require('../src/config/prisma');

// Đuôi email riêng: các file test khác chạy song song và tự xóa dữ liệu của mình
const TEST_DOMAIN = '@adminusers.test.duchome.local';
const PASSWORD = 'matkhau123';

let server;
let baseUrl;
const users = {};
let adminToken;
let adminId;

async function api(method, path, { token, json } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (json !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${baseUrl}/api${path}`, { method, headers, body: json === undefined ? undefined : JSON.stringify(json) });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

const login = (email) => api('POST', '/auth/login', { json: { email, password: PASSWORD } });
const lock = (id, token = adminToken) => api('PATCH', `/admin/users/${id}/lock`, { token });
const unlock = (id, token = adminToken) => api('PATCH', `/admin/users/${id}/unlock`, { token });
const list = (query = '') => api('GET', `/admin/users?q=${encodeURIComponent(TEST_DOMAIN)}${query}`, { token: adminToken });

async function register(name, role) {
  const email = `${name}${Date.now()}${TEST_DOMAIN}`;
  const res = await api('POST', '/auth/register', { json: { fullName: `Người ${name}`, email, password: PASSWORD, phone: '0912345678', role } });
  return { ...res.body.data.user, email, token: res.body.data.token };
}

const cleanUp = () => prisma.user.deleteMany({ where: { email: { endsWith: TEST_DOMAIN } } });

beforeAll(async () => {
  await cleanUp();
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  baseUrl = `http://localhost:${server.address().port}`;

  users.tenant = await register('tenant', 'TENANT');
  users.owner = await register('owner', 'OWNER');
  // Admin thứ hai tạo thẳng bằng Prisma (đăng ký không cho chọn ADMIN), chỉ dùng làm đối tượng bị khóa
  users.admin2 = await prisma.user.create({
    data: { email: `admin2${Date.now()}${TEST_DOMAIN}`, password: 'khong-dung', fullName: 'Admin Hai', phone: '0900000000', role: 'ADMIN' },
  });
  const admin = await api('POST', '/auth/login', {
    json: { email: process.env.SEED_ADMIN_EMAIL, password: process.env.SEED_ADMIN_PASSWORD },
  });
  adminToken = admin.body.data.token;
  adminId = admin.body.data.user.id;
});

afterAll(async () => {
  await cleanUp();
  server.close();
  await prisma.$disconnect();
});

describe('Phân quyền', () => {
  it('không có token -> 401; TENANT, OWNER gọi API admin -> 403', async () => {
    assert.equal((await api('GET', '/admin/users')).status, 401);
    assert.equal((await api('GET', '/admin/users', { token: users.tenant.token })).status, 403);
    assert.equal((await lock(users.owner.id, users.tenant.token)).status, 403);
    assert.equal((await unlock(users.owner.id, users.owner.token)).status, 403);
  });
});

describe('Danh sách tài khoản', () => {
  it('tìm theo email: đủ 3 tài khoản test, không có mật khẩu, mới tạo trước', async () => {
    const res = await list();
    assert.equal(res.status, 200);
    const { items, pagination } = res.body.data;
    assert.equal(pagination.total, 3);
    assert.deepEqual(items.map((u) => u.id), [users.admin2.id, users.owner.id, users.tenant.id]);
    assert.ok(items.every((u) => !('password' in u)));
    assert.deepEqual(Object.keys(items[0]).sort(), ['avatar', 'createdAt', 'email', 'fullName', 'id', 'phone', 'role', 'status']);
  });

  it('tìm theo họ tên, lọc vai trò, lọc trạng thái', async () => {
    const byName = await api('GET', `/admin/users?q=${encodeURIComponent('Admin Hai')}`, { token: adminToken });
    assert.ok(byName.body.data.items.some((u) => u.id === users.admin2.id));
    assert.deepEqual((await list('&role=TENANT')).body.data.items.map((u) => u.id), [users.tenant.id]);
    assert.equal((await list('&status=LOCKED')).body.data.pagination.total, 0);
  });

  it('phân trang: limit=1 trang 2 là tài khoản thứ 2', async () => {
    const res = await list('&limit=1&page=2');
    assert.deepEqual(res.body.data.pagination, { page: 2, limit: 1, total: 3, totalPages: 3 });
    assert.equal(res.body.data.items[0].id, users.owner.id);
  });

  const badCases = [
    ['role sai', '&role=SUPER', 'role'],
    ['status sai', '&status=BANNED', 'status'],
    ['page 0', '&page=0', 'page'],
    ['limit chữ', '&limit=abc', 'limit'],
  ];
  for (const [name, query, field] of badCases) {
    it(`${name} -> 400`, async () => {
      const res = await list(query);
      assert.equal(res.status, 400);
      assert.ok(res.body.errors[field]);
    });
  }
});

describe('Khóa và mở khóa', () => {
  it('khóa TENANT: đăng nhập bị 403, token cũ bị 403; khóa lần nữa -> 409', async () => {
    const res = await lock(users.tenant.id);
    assert.equal(res.status, 200);
    assert.equal(res.body.data.status, 'LOCKED');
    assert.equal(res.body.data.password, undefined);

    const loginRes = await login(users.tenant.email);
    assert.equal(loginRes.status, 403);
    assert.equal(loginRes.body.message, 'Tài khoản đã bị khóa');
    const oldToken = await api('GET', '/users/me', { token: users.tenant.token });
    assert.equal(oldToken.status, 403);
    assert.equal(oldToken.body.message, 'Tài khoản đã bị khóa');

    assert.equal((await lock(users.tenant.id)).status, 409);
    assert.equal((await list('&status=LOCKED')).body.data.items[0].id, users.tenant.id);
  });

  it('mở khóa: đăng nhập lại được, token cũ dùng lại được; mở lần nữa -> 409', async () => {
    const res = await unlock(users.tenant.id);
    assert.equal(res.status, 200);
    assert.equal(res.body.data.status, 'ACTIVE');
    assert.equal((await login(users.tenant.email)).status, 200);
    assert.equal((await api('GET', '/users/me', { token: users.tenant.token })).status, 200);
    assert.equal((await unlock(users.tenant.id)).status, 409);
  });

  it('không khóa được chính mình hoặc ADMIN khác (403)', async () => {
    const self = await lock(adminId);
    assert.equal(self.status, 403);
    assert.equal(self.body.message, 'Không thể tự khóa tài khoản của mình');
    const other = await lock(users.admin2.id);
    assert.equal(other.status, 403);
    assert.equal(other.body.message, 'Không thể khóa tài khoản quản trị viên');
  });

  it('id sai hoặc không tồn tại -> 404', async () => {
    assert.equal((await lock('abc')).status, 404);
    assert.equal((await unlock(2147483000)).status, 404);
  });

  it('hai Admin khóa cùng lúc: một 200, một 409', async () => {
    const results = await Promise.all([lock(users.owner.id), lock(users.owner.id)]);
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
    assert.equal((await unlock(users.owner.id)).status, 200);
  });
});
