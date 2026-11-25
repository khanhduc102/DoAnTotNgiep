// Test UC-22 Đổi mật khẩu khi đã đăng nhập: POST /api/auth/change-password.
// Thư không gửi thật: MAIL_TRANSPORT=memory (tests/setup/env.js), test đọc mailService.outbox.
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/config/prisma');
const mailService = require('../src/services/MailService');

const TEST_DOMAIN = '@changepw.test.duchome.local';
const OLD_PASSWORD = 'matkhau-cu-123';
const NEW_PASSWORD = 'matkhau-moi-456';

const accounts = {};
const change = (token, body) => request(app).post('/api/auth/change-password').set('Authorization', `Bearer ${token}`).send(body);
const login = (email, password) => request(app).post('/api/auth/login').send({ email, password });
const me = (token) => request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);

async function register(name, role = 'TENANT') {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ fullName: `Người ${name}`, email: `${name}${TEST_DOMAIN}`, password: OLD_PASSWORD, phone: '0912345678', role });
  return res.body.data;
}

beforeAll(async () => {
  await prisma.user.deleteMany({ where: { email: { endsWith: TEST_DOMAIN } } });
  for (const [name, role] of [
    ['an', 'TENANT'],
    ['binh', 'OWNER'],
    ['cuong', 'TENANT'],
    ['dung', 'TENANT'],
  ]) {
    accounts[name] = await register(name, role);
  }
});

afterAll(async () => {
  await prisma.user.deleteMany({ where: { email: { endsWith: TEST_DOMAIN } } });
  await prisma.$disconnect();
});

beforeEach(() => {
  mailService.outbox.length = 0;
});

describe('Đổi mật khẩu (POST /auth/change-password)', () => {
  it('chưa đăng nhập: 401', async () => {
    const res = await request(app).post('/api/auth/change-password').send({ currentPassword: OLD_PASSWORD, newPassword: NEW_PASSWORD });
    assert.equal(res.status, 401);
  });

  it('đúng mật khẩu hiện tại: 200 kèm token mới dùng được; token cũ bị đăng xuất; mật khẩu mới đăng nhập được, mật khẩu cũ thì không', async () => {
    const email = `an${TEST_DOMAIN}`;
    const oldToken = accounts.an.token;
    // Một phiên khác (thiết bị khác) đăng nhập trước khi đổi
    const otherDevice = (await login(email, OLD_PASSWORD)).body.data.token;

    const res = await change(oldToken, { currentPassword: OLD_PASSWORD, newPassword: NEW_PASSWORD });
    assert.equal(res.status, 200);
    assert.equal(res.body.message, 'Đổi mật khẩu thành công');
    const { token, user } = res.body.data;
    assert.ok(token);
    assert.equal(user.email, email);
    assert.equal(user.password, undefined);

    assert.equal((await me(token)).status, 200);
    assert.equal((await me(oldToken)).status, 401);
    assert.equal((await me(otherDevice)).status, 401);
    assert.equal((await login(email, NEW_PASSWORD)).status, 200);
    assert.equal((await login(email, OLD_PASSWORD)).status, 401);
  });

  it('gửi 1 thư báo đổi mật khẩu tới đúng người, kèm liên kết Quên mật khẩu của frontend', async () => {
    const res = await change(accounts.binh.token, { currentPassword: OLD_PASSWORD, newPassword: NEW_PASSWORD });
    assert.equal(res.status, 200);
    assert.equal(mailService.outbox.length, 1);
    const mail = mailService.outbox[0];
    assert.equal(mail.to, `binh${TEST_DOMAIN}`);
    assert.equal(mail.subject, 'DUCHOME - Mật khẩu đã được đổi');
    const link = new URL(mail.text.match(/https?:\/\/\S+/)[0]);
    assert.equal(link.pathname, '/forgot-password');
    assert.doesNotMatch(mail.text, new RegExp(NEW_PASSWORD));
  });

  it('sai mật khẩu hiện tại: 400 errors.currentPassword (không phải 401), mật khẩu không đổi, phiên vẫn còn, không gửi thư', async () => {
    const { token } = accounts.cuong;
    const res = await change(token, { currentPassword: 'sai-mat-khau', newPassword: NEW_PASSWORD });
    assert.equal(res.status, 400);
    assert.equal(res.body.errors.currentPassword, 'Mật khẩu hiện tại không đúng');
    assert.equal((await me(token)).status, 200);
    assert.equal((await login(`cuong${TEST_DOMAIN}`, OLD_PASSWORD)).status, 200);
    assert.equal(mailService.outbox.length, 0);
  });

  it('mật khẩu mới trùng mật khẩu hiện tại: 400 errors.newPassword', async () => {
    const res = await change(accounts.cuong.token, { currentPassword: OLD_PASSWORD, newPassword: OLD_PASSWORD });
    assert.equal(res.status, 400);
    assert.equal(res.body.errors.newPassword, 'Mật khẩu mới phải khác mật khẩu hiện tại');
  });

  it('thiếu mật khẩu hiện tại, mật khẩu mới dưới 8 ký tự hoặc sai kiểu dữ liệu: 400 kèm lỗi từng trường', async () => {
    const { token } = accounts.cuong;
    const empty = await change(token, {});
    assert.equal(empty.status, 400);
    assert.ok(empty.body.errors.currentPassword);
    assert.ok(empty.body.errors.newPassword);

    const short = await change(token, { currentPassword: OLD_PASSWORD, newPassword: 'ngan' });
    assert.equal(short.status, 400);
    assert.equal(short.body.errors.newPassword, 'Mật khẩu mới phải có ít nhất 8 ký tự');

    const wrongType = await change(token, { currentPassword: 123, newPassword: ['matkhau-moi-456'] });
    assert.equal(wrongType.status, 400);
    assert.ok(wrongType.body.errors.currentPassword);
    assert.ok(wrongType.body.errors.newPassword);

    assert.equal((await login(`cuong${TEST_DOMAIN}`, OLD_PASSWORD)).status, 200);
  });

  it('bấm đổi 2 lần cùng lúc: đúng một lần thành công, lần còn lại không đổi được', async () => {
    const { token } = accounts.dung;
    const results = await Promise.all([
      change(token, { currentPassword: OLD_PASSWORD, newPassword: 'matkhau-lan-mot' }),
      change(token, { currentPassword: OLD_PASSWORD, newPassword: 'matkhau-lan-hai' }),
    ]);
    const ok = results.filter((res) => res.status === 200);
    assert.equal(ok.length, 1);
    const failed = results.find((res) => res.status !== 200);
    // Lần thua đọc thấy mật khẩu đã đổi (409), hoặc token cũ đã hết hiệu lực trước khi kịp xử lý (401)
    assert.ok([401, 409].includes(failed.status), `status ${failed.status}`);
    // Đúng một trong hai mật khẩu mới đăng nhập được
    const email = `dung${TEST_DOMAIN}`;
    const statuses = [(await login(email, 'matkhau-lan-mot')).status, (await login(email, 'matkhau-lan-hai')).status];
    assert.deepEqual([...statuses].sort(), [200, 401]);
  });
});
