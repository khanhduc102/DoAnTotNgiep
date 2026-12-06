// Seed (prisma/seed.js): email tài khoản mẫu lấy từ .env; database cũ còn tài khoản @duchome.local thì
// đổi sang email mới, giữ nguyên id, mật khẩu, dữ liệu. Chạy seed thật trên database kiểm thử.
const assert = require('node:assert/strict');
const { execFileSync, spawnSync } = require('child_process');
const path = require('path');
const prisma = require('../src/config/prisma');

const SEED = path.join(__dirname, '..', 'prisma', 'seed.js');
const NEW_EMAIL = 'nguoithue.moi@seed2.test.duchome.local';
const LEGACY = 'tenant@duchome.local';
const LEGACY_OWNER = 'owner@duchome.local';
const REAL_USER = 'nguoithat@seed2.test.duchome.local';
const DUPLICATE = 'trung@seed2.test.duchome.local';

function runSeed(env) {
  return execFileSync(process.execPath, [SEED], { env: { ...process.env, ...env }, encoding: 'utf8', stdio: 'pipe' });
}

// Như runSeed nhưng không ném lỗi: trả mã thoát, stdout, stderr (cảnh báo in ra stderr)
function runSeedResult(env) {
  return spawnSync(process.execPath, [SEED], { env: { ...process.env, ...env }, encoding: 'utf8' });
}

async function cleanUp() {
  await prisma.user.deleteMany({ where: { email: { in: [NEW_EMAIL, LEGACY, LEGACY_OWNER, REAL_USER, DUPLICATE] } } });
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

  it('hai email mẫu đặt ngược (người thuê = owner@, chủ trọ = tenant@): vai trò đúng, chạy lại không đổi qua đổi lại', async () => {
    await prisma.user.deleteMany({ where: { email: { in: [LEGACY, LEGACY_OWNER] } } });
    const legacy = await prisma.user.create({
      data: { email: LEGACY, password: 'hash-cu', fullName: 'Người thuê mẫu', phone: '0900000001', role: 'TENANT' },
    });
    const swapped = { SEED_TENANT_EMAIL: LEGACY_OWNER, SEED_OWNER_EMAIL: LEGACY };

    const first = runSeed(swapped);
    // Người thuê cũ nhận email người thuê trong .env; tài khoản đó không phải chủ trọ nên không bị đổi tiếp
    assert.ok(first.includes(`TENANT: ${LEGACY_OWNER} (id=${legacy.id})`), first);
    assert.ok(first.includes(`OWNER: ${LEGACY} `), first);
    const tenant = await prisma.user.findUnique({ where: { email: LEGACY_OWNER } });
    const owner = await prisma.user.findUnique({ where: { email: LEGACY } });
    assert.equal(tenant.id, legacy.id);
    assert.equal(tenant.role, 'TENANT');
    assert.equal(owner.role, 'OWNER');

    const second = runSeed(swapped);
    assert.doesNotMatch(second, /Đã đổi email/);
    assert.equal((await prisma.user.findUnique({ where: { email: LEGACY_OWNER } })).id, tenant.id);
    assert.equal((await prisma.user.findUnique({ where: { email: LEGACY } })).id, owner.id);
  });

  it('email trong .env trùng người dùng khác vai trò: không đổi mật khẩu, vai trò của họ; cảnh báo và vẫn chạy tiếp', async () => {
    const realUser = await prisma.user.create({
      data: { email: REAL_USER, password: 'hash-that', fullName: 'Người thuê thật', phone: '0911111111', role: 'TENANT' },
    });
    const result = runSeedResult({ SEED_OWNER_EMAIL: REAL_USER, SEED_RESET_PASSWORDS: 'true' });
    assert.equal(result.status, 0, result.stderr);
    assert.ok(result.stderr.includes(`Bỏ qua SEED_OWNER_EMAIL: email ${REAL_USER} là tài khoản TENANT (id=${realUser.id}), không phải OWNER`), result.stderr);
    assert.match(result.stdout, /Amenity:/, 'các bước sau vẫn chạy');
    const after = await prisma.user.findUnique({ where: { email: REAL_USER } });
    assert.equal(after.password, 'hash-that');
    assert.equal(after.role, 'TENANT');
  });

  it('hai email mẫu trùng nhau: dừng trước khi ghi gì vào database', async () => {
    const before = await prisma.user.count();
    assert.throws(
      () => runSeed({ SEED_OWNER_EMAIL: DUPLICATE, SEED_TENANT_EMAIL: DUPLICATE }),
      (err) => /SEED_TENANT_EMAIL và SEED_OWNER_EMAIL trùng email/.test(err.stderr),
    );
    assert.equal(await prisma.user.count(), before);
    assert.equal(await prisma.user.findUnique({ where: { email: DUPLICATE } }), null);
  });

  it('thiếu hoặc sai email trong .env: dừng kèm hướng dẫn', () => {
    assert.throws(() => runSeed({ SEED_OWNER_EMAIL: '' }), (err) => /Thiếu hoặc sai SEED_OWNER_EMAIL/.test(err.stderr));
    assert.throws(() => runSeed({ SEED_OWNER_EMAIL: 'khong-phai-email' }), (err) => /Thiếu hoặc sai SEED_OWNER_EMAIL/.test(err.stderr));
  });
});
