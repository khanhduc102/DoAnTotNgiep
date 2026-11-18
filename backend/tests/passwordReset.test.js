// Test UC-17 Quên mật khẩu: POST /api/auth/forgot-password, POST /api/auth/reset-password.
// Thư không gửi thật: MAIL_TRANSPORT=memory (tests/setup/env.js), test đọc mailService.outbox.
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/config/prisma');
const mailService = require('../src/services/MailService');

const TEST_DOMAIN = '@reset.test.duchome.local';
const OLD_PASSWORD = 'matkhau-cu-123';
const NEW_PASSWORD = 'matkhau-moi-456';
const GENERIC = /Nếu email này đã đăng ký, chúng tôi đã gửi liên kết đặt lại mật khẩu/;

const accounts = {};
const forgot = (email) => request(app).post('/api/auth/forgot-password').send({ email });
const reset = (token, password) => request(app).post('/api/auth/reset-password').send({ token, password });
const login = (email, password) => request(app).post('/api/auth/login').send({ email, password });
// Token trong liên kết của thư gần nhất gửi tới email
function tokenFromLastMail(email) {
  const mail = [...mailService.outbox].reverse().find((item) => item.to === email);
  assert.ok(mail, `chưa có thư gửi tới ${email}`);
  return new URL(mail.text.match(/https?:\/\/\S+/)[0]).searchParams.get('token');
}

async function register(name) {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ fullName: `Người ${name}`, email: `${name}${TEST_DOMAIN}`, password: OLD_PASSWORD, phone: '0912345678', role: 'TENANT' });
  return res.body.data;
}

beforeAll(async () => {
  await prisma.user.deleteMany({ where: { email: { endsWith: TEST_DOMAIN } } });
  for (const name of ['an', 'binh', 'khoa', 'dong']) accounts[name] = await register(name);
  await prisma.user.update({ where: { id: accounts.khoa.user.id }, data: { status: 'LOCKED' } });
});

afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { endsWith: TEST_DOMAIN } } });
  await prisma.$disconnect();
});

beforeEach(() => {
  mailService.outbox.length = 0;
});

describe('Gửi yêu cầu đặt lại (POST /auth/forgot-password)', () => {
  it('email đã đăng ký: 200, gửi 1 thư đúng người nhận, liên kết tới trang /reset-password của frontend', async () => {
    const res = await forgot(`an${TEST_DOMAIN}`);
    assert.equal(res.status, 200);
    assert.match(res.body.message, GENERIC);
    assert.equal(mailService.outbox.length, 1);
    const mail = mailService.outbox[0];
    assert.equal(mail.to, `an${TEST_DOMAIN}`);
    assert.equal(mail.subject, 'DUCHOME - Đặt lại mật khẩu');
    const link = new URL(mail.text.match(/https?:\/\/\S+/)[0]);
    const clientUrl = new URL((process.env.CLIENT_URL || 'http://localhost:5173').split(',')[0]);
    assert.equal(link.origin, clientUrl.origin);
    assert.equal(link.pathname, '/reset-password');
    assert.ok(link.searchParams.get('token'));
    assert.match(mail.html, /Đặt mật khẩu mới/);
  });

  it('email chưa đăng ký: cùng 200 và cùng thông báo, không gửi thư (không lộ email nào đã đăng ký)', async () => {
    const known = await forgot(`an${TEST_DOMAIN}`);
    mailService.outbox.length = 0;
    const unknown = await forgot(`khongco${TEST_DOMAIN}`);
    assert.equal(unknown.status, 200);
    assert.deepEqual(unknown.body, known.body);
    assert.equal(mailService.outbox.length, 0);
  });

  it('email viết hoa vẫn tìm đúng tài khoản', async () => {
    await forgot(`AN${TEST_DOMAIN.toUpperCase()}`);
    assert.equal(mailService.outbox[0]?.to, `an${TEST_DOMAIN}`);
  });

  it('tài khoản bị khóa: vẫn trả thông báo chung nhưng không gửi thư', async () => {
    const res = await forgot(`khoa${TEST_DOMAIN}`);
    assert.equal(res.status, 200);
    assert.match(res.body.message, GENERIC);
    assert.equal(mailService.outbox.length, 0);
  });

  it('thiếu hoặc sai định dạng email: 400 errors.email', async () => {
    for (const email of [undefined, '', 'khong-phai-email', 123]) {
      const res = await forgot(email);
      assert.equal(res.status, 400, String(email));
      assert.ok(res.body.errors.email);
    }
  });
});

describe('Đặt mật khẩu mới (POST /auth/reset-password)', () => {
  it('đúng liên kết: 200; mật khẩu mới đăng nhập được, mật khẩu cũ bị 401; phiên đăng nhập cũ bị đăng xuất', async () => {
    const email = `binh${TEST_DOMAIN}`;
    const oldSession = accounts.binh.token;
    assert.equal((await request(app).get('/api/auth/me').set('Authorization', `Bearer ${oldSession}`)).status, 200);

    await forgot(email);
    const res = await reset(tokenFromLastMail(email), NEW_PASSWORD);
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.match(res.body.message, /Đổi mật khẩu thành công/);

    assert.equal((await login(email, OLD_PASSWORD)).status, 401);
    assert.equal((await login(email, NEW_PASSWORD)).status, 200);
    const me = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${oldSession}`);
    assert.equal(me.status, 401);
    assert.match(me.body.message, /Phiên đăng nhập đã hết hạn/);
  });

  it('liên kết chỉ dùng được 1 lần', async () => {
    const email = `an${TEST_DOMAIN}`;
    await forgot(email);
    const token = tokenFromLastMail(email);
    assert.equal((await reset(token, NEW_PASSWORD)).status, 200);
    const again = await reset(token, 'matkhau-khac-789');
    assert.equal(again.status, 400);
    assert.ok(again.body.errors.token);
    assert.equal((await login(email, NEW_PASSWORD)).status, 200);
  });

  it('bấm đặt lại 2 lần cùng lúc với cùng liên kết: đúng một lần thành công', async () => {
    const email = `dong${TEST_DOMAIN}`;
    await forgot(email);
    const token = tokenFromLastMail(email);
    const results = await Promise.all([reset(token, 'song-song-111'), reset(token, 'song-song-222')]);
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 400]);
  });

  it('liên kết hết hạn, bị sửa, sai mục đích (token đăng nhập) hoặc ký sai bí mật: 400, mật khẩu không đổi', async () => {
    const email = `an${TEST_DOMAIN}`;
    const user = await prisma.user.findUnique({ where: { email } });
    const secret = `${process.env.JWT_SECRET}:${user.password}`;
    const expired = jwt.sign({ id: user.id, purpose: 'password-reset' }, secret, { expiresIn: -10 });
    const wrongSecret = jwt.sign({ id: user.id, purpose: 'password-reset' }, process.env.JWT_SECRET);
    const wrongPurpose = jwt.sign({ id: user.id, purpose: 'login' }, secret);
    await forgot(email);
    const good = tokenFromLastMail(email);
    const tampered = `${good.slice(0, -2)}${good.endsWith('a') ? 'bb' : 'aa'}`;
    for (const token of [expired, wrongSecret, wrongPurpose, tampered, 'abc', jwt.sign({ id: 999999999 }, 'x')]) {
      const res = await reset(token, 'khong-duoc-doi-1');
      assert.equal(res.status, 400);
      assert.equal(res.body.errors.token, 'Liên kết đặt lại mật khẩu không hợp lệ hoặc đã hết hạn');
    }
    assert.equal((await login(email, NEW_PASSWORD)).status, 200);
  });

  it('mật khẩu mới dưới 8 ký tự hoặc thiếu token: 400 kèm lỗi từng trường', async () => {
    const email = `an${TEST_DOMAIN}`;
    await forgot(email);
    const weak = await reset(tokenFromLastMail(email), '1234567');
    assert.equal(weak.status, 400);
    assert.match(weak.body.errors.password, /ít nhất 8 ký tự/);
    const missing = await request(app).post('/api/auth/reset-password').send({ password: 'hople-12345' });
    assert.equal(missing.status, 400);
    assert.ok(missing.body.errors.token);
  });
});
