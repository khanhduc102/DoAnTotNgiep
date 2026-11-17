// Test UC-10 Cập nhật hồ sơ cá nhân: GET/PUT /api/users/me và tải ảnh đại diện.
// Chạy: npm test (database kiểm thử riêng <tên>_test, tự xóa tài khoản và ảnh test sau khi chạy)
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const app = require('../src/app');
const prisma = require('../src/config/prisma');
const { removeAvatarFile, AVATAR_DIR } = require('../src/utils/fileStorage');

// Đuôi email riêng: auth.test.js chạy song song và tự xóa user đuôi "@test.duchome.local"
const TEST_DOMAIN = '@profile.test.duchome.local';
// Ảnh PNG 1x1 pixel
const PNG_BYTES = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

let server;
let baseUrl;
let token;
let email;

async function call(method, urlPath, { json, form, auth = token } = {}) {
  const headers = {};
  if (auth) headers.Authorization = `Bearer ${auth}`;
  let body;
  if (json) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(json);
  } else if (form) {
    body = form;
  }
  const res = await fetch(baseUrl + urlPath, { method, headers, body });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

function profileForm(fields, file) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.append(key, value);
  if (file) form.append('avatar', new Blob([file.bytes], { type: file.type }), file.name);
  return form;
}

const avatarPath = (url) => path.join(AVATAR_DIR, path.basename(url));

async function cleanUp() {
  const users = await prisma.user.findMany({ where: { email: { endsWith: TEST_DOMAIN } } });
  for (const user of users) await removeAvatarFile(user.avatar);
  await prisma.user.deleteMany({ where: { email: { endsWith: TEST_DOMAIN } } });
}

beforeAll(async () => {
  await cleanUp();
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  baseUrl = `http://localhost:${server.address().port}`;

  email = `profile${Date.now()}${TEST_DOMAIN}`;
  const res = await call('POST', '/api/auth/register', {
    auth: null,
    json: { fullName: 'Hồ Sơ Test', email, password: 'matkhau123', phone: '0912345678', role: 'TENANT' },
  });
  token = res.body.data.token;
});

afterAll(async () => {
  await cleanUp();
  server.close();
  await prisma.$disconnect();
});

describe('GET /api/users/me', () => {
  it('không có token (401)', async () => {
    const res = await call('GET', '/api/users/me', { auth: null });
    assert.equal(res.status, 401);
  });

  it('có token: 200, trả hồ sơ không có mật khẩu', async () => {
    const res = await call('GET', '/api/users/me');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.email, email);
    assert.equal(res.body.data.password, undefined);
  });
});

describe('PUT /api/users/me (JSON)', () => {
  it('không có token (401)', async () => {
    const res = await call('PUT', '/api/users/me', { auth: null, json: { fullName: 'A', phone: '0912345678' } });
    assert.equal(res.status, 401);
  });

  it('dữ liệu đúng: 200, DB được cập nhật, họ tên và SĐT được trim', async () => {
    const res = await call('PUT', '/api/users/me', { json: { fullName: '  Tên Mới  ', phone: ' 0987654321 ' } });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.fullName, 'Tên Mới');
    assert.equal(res.body.data.password, undefined);

    const saved = await prisma.user.findUnique({ where: { email } });
    assert.equal(saved.fullName, 'Tên Mới');
    assert.equal(saved.phone, '0987654321');
  });

  it('họ tên trống và SĐT sai: 400, lỗi đúng từng trường', async () => {
    const res = await call('PUT', '/api/users/me', { json: { fullName: '  ', phone: '123' } });
    assert.equal(res.status, 400);
    assert.ok(res.body.errors.fullName);
    assert.ok(res.body.errors.phone);
  });

  it('thiếu cả hai trường (400)', async () => {
    const res = await call('PUT', '/api/users/me', { json: {} });
    assert.equal(res.status, 400);
    assert.deepEqual(Object.keys(res.body.errors).sort(), ['fullName', 'phone']);
  });

  it('gửi email, role, status, password, avatar: 400, DB không đổi', async () => {
    const before = await prisma.user.findUnique({ where: { email } });
    const res = await call('PUT', '/api/users/me', {
      json: {
        fullName: 'Tên Hợp Lệ',
        phone: '0912345678',
        email: `hacker${TEST_DOMAIN}`,
        role: 'ADMIN',
        status: 'ACTIVE',
        password: 'matkhaumoi1',
        avatar: 'http://evil/a.png',
      },
    });
    assert.equal(res.status, 400);
    assert.deepEqual(Object.keys(res.body.errors).sort(), ['avatar', 'email', 'password', 'role', 'status']);

    const after = await prisma.user.findUnique({ where: { email } });
    assert.deepEqual(after, before);
  });
});

describe('PUT /api/users/me (multipart, ảnh đại diện)', () => {
  it('ảnh PNG hợp lệ: 200, lưu file, phục vụ được qua /uploads', async () => {
    const form = profileForm({ fullName: 'Có Ảnh', phone: '0912345678' }, { bytes: PNG_BYTES, type: 'image/png', name: 'a.png' });
    const res = await call('PUT', '/api/users/me', { form });
    assert.equal(res.status, 200);
    assert.match(res.body.data.avatar, /^\/uploads\/avatars\/avatar-\d+-\d+\.png$/);
    assert.ok(fs.existsSync(avatarPath(res.body.data.avatar)));

    const image = await fetch(baseUrl + res.body.data.avatar);
    assert.equal(image.status, 200);
    assert.equal(image.headers.get('content-type'), 'image/png');
  });

  it('thay ảnh mới thì file ảnh cũ bị xóa', async () => {
    const oldAvatar = (await call('GET', '/api/users/me')).body.data.avatar;
    const form = profileForm({ fullName: 'Có Ảnh', phone: '0912345678' }, { bytes: PNG_BYTES, type: 'image/png', name: 'b.png' });
    const res = await call('PUT', '/api/users/me', { form });
    assert.equal(res.status, 200);
    assert.notEqual(res.body.data.avatar, oldAvatar);
    assert.equal(fs.existsSync(avatarPath(oldAvatar)), false);
    assert.ok(fs.existsSync(avatarPath(res.body.data.avatar)));
  });

  it('file .txt: 400 errors.avatar, ảnh cũ giữ nguyên', async () => {
    const current = (await call('GET', '/api/users/me')).body.data.avatar;
    const form = profileForm({ fullName: 'Có Ảnh', phone: '0912345678' }, { bytes: Buffer.from('xin chao'), type: 'text/plain', name: 'a.txt' });
    const res = await call('PUT', '/api/users/me', { form });
    assert.equal(res.status, 400);
    assert.ok(res.body.errors.avatar);
    assert.equal((await call('GET', '/api/users/me')).body.data.avatar, current);
  });

  it('ảnh lớn hơn 2 MB: 400 errors.avatar', async () => {
    const big = Buffer.alloc(2 * 1024 * 1024 + 1);
    const form = profileForm({ fullName: 'Có Ảnh', phone: '0912345678' }, { bytes: big, type: 'image/png', name: 'big.png' });
    const res = await call('PUT', '/api/users/me', { form });
    assert.equal(res.status, 400);
    assert.equal(res.body.errors.avatar, 'Ảnh đại diện tối đa 2 MB');
  });

  it('ảnh hợp lệ nhưng SĐT sai: 400 và không để lại file vừa tải lên', async () => {
    const filesBefore = fs.readdirSync(AVATAR_DIR).length;
    const form = profileForm({ fullName: 'Có Ảnh', phone: 'sai' }, { bytes: PNG_BYTES, type: 'image/png', name: 'c.png' });
    const res = await call('PUT', '/api/users/me', { form });
    assert.equal(res.status, 400);
    assert.ok(res.body.errors.phone);
    assert.equal(fs.readdirSync(AVATAR_DIR).length, filesBefore);
  });
});
