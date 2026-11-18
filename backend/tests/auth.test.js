// Test UC-01 Đăng ký, UC-02 Đăng nhập, GET /auth/me và phân quyền (admin-ping).
// Chạy: npm test (database kiểm thử riêng <tên>_test, tự xóa tài khoản test sau khi chạy)
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const prisma = require('../src/config/prisma');

const TEST_DOMAIN = '@test.duchome.local';
const PASSWORD = 'matkhau123';

let apiServer;
let apiUrl;

async function call(method, path, body, token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(apiUrl + path, { method, headers, body: body && JSON.stringify(body) });
  return { status: res.status, body: JSON.parse(await res.text()) };
}

const post = (path, body) => call('POST', path, body);
const get = (path, token) => call('GET', path, undefined, token);

function newUser(overrides = {}) {
  return {
    fullName: 'Nguyễn Văn Test',
    email: `user${Date.now()}${Math.floor(Math.random() * 1000)}${TEST_DOMAIN}`,
    password: PASSWORD,
    phone: '0912345678',
    role: 'TENANT',
    ...overrides,
  };
}

function cleanUp() {
  return prisma.user.deleteMany({ where: { email: { endsWith: TEST_DOMAIN } } });
}

beforeAll(async () => {
  await cleanUp();
  await new Promise((resolve) => {
    apiServer = app.listen(0, resolve);
  });
  apiUrl = `http://localhost:${apiServer.address().port}/api`;
});

afterAll(async () => {
  await cleanUp();
  apiServer.close();
  await prisma.$disconnect();
});

describe('UC-01 Đăng ký', () => {
  it('TENANT đăng ký thành công, nhận token, không lộ mật khẩu', async () => {
    const input = newUser();
    const res = await post('/auth/register', input);

    assert.equal(res.status, 201);
    assert.ok(res.body.data.token);
    assert.equal(res.body.data.user.email, input.email);
    assert.equal(res.body.data.user.role, 'TENANT');
    assert.equal(res.body.data.user.status, 'ACTIVE');
    assert.equal(res.body.data.user.password, undefined);

    const saved = await prisma.user.findUnique({ where: { email: input.email } });
    assert.notEqual(saved.password, PASSWORD);
    assert.match(saved.password, /^\$2[aby]\$/);
  });

  it('OWNER đăng ký thành công', async () => {
    const res = await post('/auth/register', newUser({ role: 'OWNER' }));
    assert.equal(res.status, 201);
    assert.equal(res.body.data.user.role, 'OWNER');
  });

  it('mật khẩu đúng 8 ký tự được chấp nhận', async () => {
    const res = await post('/auth/register', newUser({ password: '12345678' }));
    assert.equal(res.status, 201);
  });

  it('email được chuẩn hóa chữ thường, trùng email (khác hoa thường) bị 409', async () => {
    const input = newUser();
    await post('/auth/register', input);
    const res = await post('/auth/register', newUser({ email: `  ${input.email.toUpperCase()} ` }));
    assert.equal(res.status, 409);
    assert.equal(res.body.message, 'Email đã được sử dụng');
    assert.equal(res.body.errors.email, 'Email đã được sử dụng');
  });

  // [tên ca, dữ liệu sai, trường phải có lỗi]
  const invalidCases = [
    ['thiếu họ tên', { fullName: '   ' }, 'fullName'],
    ['họ tên quá 100 ký tự', { fullName: 'a'.repeat(101) }, 'fullName'],
    ['thiếu email', { email: undefined }, 'email'],
    ['email sai định dạng', { email: 'khongphaiemail' }, 'email'],
    ['mật khẩu 7 ký tự', { password: '1234567' }, 'password'],
    ['số điện thoại sai', { phone: '12345' }, 'phone'],
    ['vai trò ADMIN', { role: 'ADMIN' }, 'role'],
    ['thiếu vai trò', { role: undefined }, 'role'],
    ['sai kiểu dữ liệu', { password: 12345678 }, 'password'],
  ];
  for (const [name, overrides, field] of invalidCases) {
    it(`từ chối khi ${name} (400, lỗi ở trường ${field})`, async () => {
      const res = await post('/auth/register', newUser(overrides));
      assert.equal(res.status, 400);
      assert.ok(res.body.message);
      assert.deepEqual(Object.keys(res.body.errors), [field]);
    });
  }

  it('sai nhiều trường cùng lúc: trả đủ lỗi của từng trường', async () => {
    const res = await post('/auth/register', { fullName: '', email: 'x', password: '1', phone: '1', role: 'ADMIN' });
    assert.equal(res.status, 400);
    assert.deepEqual(Object.keys(res.body.errors).sort(), ['email', 'fullName', 'password', 'phone', 'role']);
  });
});

describe('UC-02 Đăng nhập', () => {
  let account;

  beforeAll(async () => {
    account = newUser({ role: 'OWNER' });
    await post('/auth/register', account);
  });

  it('đăng nhập đúng: 200, token chỉ chứa id, role và dấu vân tay mật khẩu (không chứa hash)', async () => {
    const res = await post('/auth/login', { email: account.email.toUpperCase(), password: PASSWORD });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.user.password, undefined);

    const payload = jwt.verify(res.body.data.token, process.env.JWT_SECRET);
    assert.equal(payload.id, res.body.data.user.id);
    assert.equal(payload.role, 'OWNER');
    assert.deepEqual(Object.keys(payload).sort(), ['exp', 'iat', 'id', 'pwd', 'role']);
    // pwd chỉ là 16 ký tự hex của SHA-256(hash), không phải hash bcrypt
    assert.match(payload.pwd, /^[0-9a-f]{16}$/);
  });

  it('sai mật khẩu và email không tồn tại trả cùng thông báo 401', async () => {
    const wrongPass = await post('/auth/login', { email: account.email, password: 'saimatkhau' });
    const noEmail = await post('/auth/login', { email: `khongco${TEST_DOMAIN}`, password: PASSWORD });
    assert.equal(wrongPass.status, 401);
    assert.equal(noEmail.status, 401);
    assert.equal(wrongPass.body.message, noEmail.body.message);
  });

  it('thiếu email hoặc mật khẩu (400)', async () => {
    const res = await post('/auth/login', { email: account.email });
    assert.equal(res.status, 400);
  });

  it('tài khoản bị khóa (403)', async () => {
    const locked = newUser();
    await post('/auth/register', locked);
    await prisma.user.update({ where: { email: locked.email }, data: { status: 'LOCKED' } });

    const res = await post('/auth/login', { email: locked.email, password: PASSWORD });
    assert.equal(res.status, 403);
    assert.equal(res.body.message, 'Tài khoản đã bị khóa');
  });

  const seedAccounts = [
    ['ADMIN', () => process.env.SEED_ADMIN_EMAIL, () => process.env.SEED_ADMIN_PASSWORD],
    ['TENANT', () => process.env.SEED_TENANT_EMAIL, () => process.env.SEED_DEMO_PASSWORD],
    ['OWNER', () => process.env.SEED_OWNER_EMAIL, () => process.env.SEED_DEMO_PASSWORD],
  ];
  for (const [role, email, password] of seedAccounts) {
    it(`tài khoản seed ${role} đăng nhập được`, async () => {
      const res = await post('/auth/login', { email: email(), password: password() });
      assert.equal(res.status, 200);
      assert.equal(res.body.data.user.role, role);
    });
  }
});

describe('GET /auth/me và GET /auth/admin-ping', () => {
  let tenantToken;
  let tenantEmail;
  let adminToken;

  beforeAll(async () => {
    const tenant = newUser({ role: 'TENANT' });
    tenantEmail = tenant.email;
    tenantToken = (await post('/auth/register', tenant)).body.data.token;
    const admin = await post('/auth/login', {
      email: process.env.SEED_ADMIN_EMAIL,
      password: process.env.SEED_ADMIN_PASSWORD,
    });
    adminToken = admin.body.data.token;
  });

  it('/me không có token (401)', async () => {
    const res = await get('/auth/me');
    assert.equal(res.status, 401);
  });

  it('/me token sai chữ ký (401)', async () => {
    const fake = jwt.sign({ id: 1, role: 'ADMIN' }, 'sai-secret');
    const res = await get('/auth/me', fake);
    assert.equal(res.status, 401);
  });

  it('/me token hết hạn (401)', async () => {
    const { id } = jwt.decode(tenantToken);
    const expired = jwt.sign({ id, role: 'TENANT' }, process.env.JWT_SECRET, { expiresIn: -10 });
    const res = await get('/auth/me', expired);
    assert.equal(res.status, 401);
  });

  it('/me token hợp lệ: 200, trả user hiện tại không có mật khẩu', async () => {
    const res = await get('/auth/me', tenantToken);
    assert.equal(res.status, 200);
    assert.equal(res.body.data.email, tenantEmail);
    assert.equal(res.body.data.role, 'TENANT');
    assert.equal(res.body.data.password, undefined);
  });

  it('admin-ping bằng token TENANT (403), ADMIN (200)', async () => {
    const denied = await get('/auth/admin-ping', tenantToken);
    const ok = await get('/auth/admin-ping', adminToken);
    assert.equal(denied.status, 403);
    assert.equal(ok.status, 200);
    assert.equal(ok.body.data.message, 'pong');
  });

  it('bị khóa sau khi đã có token thì /me bị chặn ngay (403)', async () => {
    await prisma.user.update({ where: { email: tenantEmail }, data: { status: 'LOCKED' } });
    const res = await get('/auth/me', tenantToken);
    assert.equal(res.status, 403);
  });
});
