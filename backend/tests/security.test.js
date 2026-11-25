// Kiểm thử bảo mật cơ bản: header bảo mật (helmet), giới hạn số lần đăng nhập sai / đăng ký / đổi mật khẩu sai,
// kiểm tra biến môi trường khi chạy production.
// File này đặt ngưỡng thấp TRƯỚC khi nạp app (Jest nạp lại module riêng cho từng file).
process.env.LOGIN_RATE_LIMIT = '3';
process.env.REGISTER_RATE_LIMIT = '2';
process.env.FORGOT_PASSWORD_RATE_LIMIT = '2';
process.env.CHANGE_PASSWORD_RATE_LIMIT = '2';

const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/config/prisma');
const { validateEnv } = require('../src/config/env');

const TEST_DOMAIN = '@security.test.duchome.local';
const PASSWORD = 'matkhau123';
const login = (email, password) => request(app).post('/api/auth/login').send({ email, password });

beforeAll(async () => {
  await prisma.user.deleteMany({ where: { email: { endsWith: TEST_DOMAIN } } });
  // Tạo tài khoản thẳng trong DB để không tốn lượt đăng ký (ngưỡng đăng ký của file này chỉ là 2)
  const bcrypt = require('bcryptjs');
  const hashed = await bcrypt.hash(PASSWORD, 10);
  for (const name of ['nannhan', 'khac']) {
    await prisma.user.create({ data: { email: `${name}${TEST_DOMAIN}`, password: hashed, fullName: 'Người test', phone: '0912345678', role: 'TENANT' } });
  }
});

afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { endsWith: TEST_DOMAIN } } });
  await prisma.$disconnect();
});

describe('Header bảo mật (helmet)', () => {
  it('không lộ X-Powered-By; có nosniff, chặn nhúng khung, HSTS', async () => {
    const res = await request(app).get('/api/health');
    assert.equal(res.headers['x-powered-by'], undefined);
    assert.equal(res.headers['x-content-type-options'], 'nosniff');
    assert.equal(res.headers['x-frame-options'], 'SAMEORIGIN');
    assert.ok(res.headers['strict-transport-security']);
    assert.ok(res.headers['content-security-policy']);
  });

  it('ảnh /uploads cho phép trang frontend ở origin khác nhúng vào', async () => {
    const res = await request(app).get('/uploads/khong-ton-tai.png');
    assert.equal(res.headers['cross-origin-resource-policy'], 'cross-origin');
  });
});

describe('Giới hạn đăng nhập sai (ngưỡng thử nghiệm: 3 lần)', () => {
  const victim = `nannhan${TEST_DOMAIN}`;

  it('đăng nhập đúng nhiều lần không bị tính', async () => {
    for (let i = 0; i < 5; i += 1) assert.equal((await login(victim, PASSWORD)).status, 200);
  });

  it('3 lần sai -> 401; lần thứ 4 -> 429 kèm thông báo, kể cả khi nhập đúng mật khẩu', async () => {
    for (let i = 0; i < 3; i += 1) assert.equal((await login(victim, 'sai-mat-khau')).status, 401);
    const blocked = await login(victim, 'sai-mat-khau');
    assert.equal(blocked.status, 429);
    assert.match(blocked.body.message, /đăng nhập sai quá nhiều lần/);
    assert.ok(blocked.headers['ratelimit-policy'] || blocked.headers.ratelimit);
    assert.equal((await login(victim, PASSWORD)).status, 429);
  });

  it('chỉ khóa đúng cặp IP + email: email khác vẫn đăng nhập được; email viết hoa vẫn bị tính chung', async () => {
    assert.equal((await login(`khac${TEST_DOMAIN}`, PASSWORD)).status, 200);
    assert.equal((await login(victim.toUpperCase(), PASSWORD)).status, 429);
  });
});

describe('Giới hạn đăng ký (ngưỡng thử nghiệm: 2 lần mỗi IP)', () => {
  it('lần thứ 3 trong giờ -> 429', async () => {
    const body = { fullName: '', email: 'sai', password: '1', phone: '1', role: 'TENANT' };
    assert.equal((await request(app).post('/api/auth/register').send(body)).status, 400);
    assert.equal((await request(app).post('/api/auth/register').send(body)).status, 400);
    const blocked = await request(app).post('/api/auth/register').send(body);
    assert.equal(blocked.status, 429);
    assert.match(blocked.body.message, /đăng ký quá nhiều lần/);
  });
});

describe('Giới hạn quên mật khẩu (ngưỡng thử nghiệm: 2 lần / IP + email)', () => {
  it('lần thứ 3 cho cùng email -> 429; email khác vẫn gửi được', async () => {
    const forgot = (email) => request(app).post('/api/auth/forgot-password').send({ email });
    const email = `nannhan${TEST_DOMAIN}`;
    assert.equal((await forgot(email)).status, 200);
    assert.equal((await forgot(email)).status, 200);
    const blocked = await forgot(email);
    assert.equal(blocked.status, 429);
    assert.match(blocked.body.message, /đặt lại mật khẩu quá nhiều lần/);
    assert.equal((await forgot(`khac${TEST_DOMAIN}`)).status, 200);
  });
});

describe('Giới hạn đổi mật khẩu (ngưỡng thử nghiệm: 2 lần nhập sai / tài khoản)', () => {
  it('2 lần sai mật khẩu hiện tại -> 400; lần thứ 3 -> 429 kèm thông báo, kể cả khi nhập đúng', async () => {
    const token = (await login(`khac${TEST_DOMAIN}`, PASSWORD)).body.data.token;
    const change = (currentPassword) =>
      request(app)
        .post('/api/auth/change-password')
        .set('Authorization', `Bearer ${token}`)
        .send({ currentPassword, newPassword: 'matkhau-moi-456' });
    assert.equal((await change('sai-1')).status, 400);
    assert.equal((await change('sai-2')).status, 400);
    const blocked = await change(PASSWORD);
    assert.equal(blocked.status, 429);
    assert.match(blocked.body.message, /sai mật khẩu quá nhiều lần/);
    // Mật khẩu không đổi
    assert.equal((await login(`khac${TEST_DOMAIN}`, PASSWORD)).status, 200);
  });
});

describe('Biến môi trường khi chạy production', () => {
  const base = { DATABASE_URL: 'mysql://u:p@h:3306/db', JWT_EXPIRES_IN: '1d' };

  it('dev: chỉ cần 3 biến bắt buộc', () => {
    assert.deepEqual(validateEnv({ ...base, JWT_SECRET: 'ngan' }), []);
    assert.match(validateEnv({ JWT_SECRET: 'x' })[0], /DATABASE_URL, JWT_EXPIRES_IN/);
  });

  it('production: thiếu CLIENT_URL hoặc JWT_SECRET ngắn hơn 32 ký tự -> không khởi động', () => {
    const problems = validateEnv({ ...base, NODE_ENV: 'production', JWT_SECRET: 'bimat-ngan' });
    assert.equal(problems.length, 2);
    assert.match(problems.join(' '), /CLIENT_URL/);
    assert.match(problems.join(' '), /ít nhất 32 ký tự/);
    const ok = validateEnv({ ...base, NODE_ENV: 'production', JWT_SECRET: 'a'.repeat(32), CLIENT_URL: 'http://localhost:8080' });
    assert.deepEqual(ok, []);
  });
});
