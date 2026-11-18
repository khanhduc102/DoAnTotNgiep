// Seed (prisma/seed.js): email tài khoản mẫu lấy từ .env; database cũ còn tài khoản @duchome.local thì
// đổi sang email mới, giữ nguyên id, mật khẩu, dữ liệu. Chạy seed thật trên database kiểm thử.
const assert = require('node:assert/strict');
const { execFileSync } = require('child_process');
const path = require('path');
const prisma = require('../src/config/prisma');

const SEED = path.join(__dirname, '..', 'prisma', 'seed.js');
const NEW_EMAIL = 'nguoithue.moi@seed2.test.duchome.local';
const LEGACY = 'tenant@duchome.local';

function runSeed(env) {
  return execFileSync(process.execPath, [SEED], { env: { ...process.env, ...env }, encoding: 'utf8', stdio: 'pipe' });
}

async function cleanUp() {
  await prisma.user.deleteMany({ where: { email: { in: [NEW_EMAIL, LEGACY] } } });
}

beforeAll(cleanUp);
afterAll(async () => {
  await cleanUp();
  await prisma.$disconnect();
});

describe('Seed tài khoản mẫu', () => {
  it('còn tài khoản cũ tenant@duchome.local: đổi sang email trong .env, giữ id và mật khẩu', async () => {
    const legacy = await prisma.user.create({
      data: { email: LEGACY, password: 'hash-cu', fullName: 'Người thuê mẫu', phone: '0900000001', role: 'TENANT' },
    });
    const output = runSeed({ SEED_TENANT_EMAIL: NEW_EMAIL });
    assert.match(output, new RegExp(`Đã đổi email ${LEGACY} -> ${NEW_EMAIL}`));
    assert.equal(await prisma.user.findUnique({ where: { email: LEGACY } }), null);
    const renamed = await prisma.user.findUnique({ where: { email: NEW_EMAIL } });
    assert.equal(renamed.id, legacy.id);
    assert.equal(renamed.password, 'hash-cu');
  });

  it('chạy lại: không tạo trùng, không đổi gì', async () => {
    const before = await prisma.user.count();
    const output = runSeed({ SEED_TENANT_EMAIL: NEW_EMAIL });
    assert.doesNotMatch(output, /Đã đổi email/);
    assert.equal(await prisma.user.count(), before);
  });

  it('thiếu hoặc sai email trong .env: dừng kèm hướng dẫn', () => {
    assert.throws(() => runSeed({ SEED_OWNER_EMAIL: '' }), (err) => /Thiếu hoặc sai SEED_OWNER_EMAIL/.test(err.stderr));
    assert.throws(() => runSeed({ SEED_OWNER_EMAIL: 'khong-phai-email' }), (err) => /Thiếu hoặc sai SEED_OWNER_EMAIL/.test(err.stderr));
  });
});
