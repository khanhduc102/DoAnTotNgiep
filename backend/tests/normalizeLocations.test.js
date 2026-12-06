// Test lệnh chuẩn hóa tên khu vực (npm run data:normalize-locations): ghép tên nhập tay về tên chính thức,
// chạy thử không ghi gì, --apply mới ghi, tên không đoán được thì bỏ qua.
// Chạy: npm test (database kiểm thử riêng <tên>_test, tự xóa dữ liệu test sau khi chạy)
const assert = require('node:assert/strict');
const prisma = require('../src/config/prisma');
const { nameKey, planLocationFix, run } = require('../src/tools/normalizeLocations');

const TEST_DOMAIN = '@normalize.test.duchome.local';
let owner;
const ids = {};

async function cleanUp() {
  const users = await prisma.user.findMany({ where: { email: { endsWith: TEST_DOMAIN } }, select: { id: true } });
  const userIds = users.map((u) => u.id);
  await prisma.property.deleteMany({ where: { ownerId: { in: userIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
}

const property = (key, province, ward) =>
  prisma.property
    .create({ data: { ownerId: owner.id, name: `Nhà ${key}`, address: '1 Đường Test', province, ward, electricPrice: 3500, waterPrice: 15000 } })
    .then((p) => {
      ids[key] = p.id;
    });

const read = (key) => prisma.property.findUnique({ where: { id: ids[key] }, select: { province: true, ward: true } });

beforeAll(async () => {
  await cleanUp();
  owner = await prisma.user.create({
    data: { email: `owner${Date.now()}${TEST_DOMAIN}`, password: 'khong-dung', fullName: 'Chủ Trọ Chuẩn Hóa', phone: '0933333333', role: 'OWNER' },
  });
  await property('thuong', 'Đà Nẵng', 'cẩm lệ');
  await property('thieuTienTo', 'Đà Nẵng', 'Hòa Cường');
  await property('khoangTrang', '  thành phố  đà nẵng ', 'phường thanh khê');
  await property('dung', 'Thành phố Đà Nẵng', 'Phường Hải Châu');
  await property('phuongLa', 'Đà Nẵng', 'Phường Không Có Thật');
  await property('tinhLa', 'Tỉnh Không Có Thật', 'Phường A');
});

afterAll(async () => {
  await cleanUp();
  await prisma.$disconnect();
});

const where = () => ({ ownerId: owner.id });
const quiet = () => {};

test('nameKey bỏ tiền tố cấp hành chính, chữ hoa và khoảng trắng thừa', () => {
  assert.equal(nameKey('Thành phố Đà Nẵng'), 'đà nẵng');
  assert.equal(nameKey('  PHƯỜNG   Cẩm Lệ '), 'cẩm lệ');
  assert.equal(nameKey('TP. Hồ Chí Minh'), 'hồ chí minh');
  assert.equal(nameKey('Đặc khu Phú Quốc'), 'phú quốc');
});

test('planLocationFix: tên đúng trả null, tên lệch trả tên chính thức, tên lạ bỏ qua', () => {
  assert.equal(planLocationFix({ province: 'Thành phố Đà Nẵng', ward: 'Phường Hải Châu' }), null);
  assert.deepEqual(planLocationFix({ province: 'Đà Nẵng', ward: 'cẩm lệ' }), { province: 'Thành phố Đà Nẵng', ward: 'Phường Cẩm Lệ' });
  // Phường chỉ tìm trong đúng tỉnh: Cẩm Lệ không thuộc Hà Nội
  assert.match(planLocationFix({ province: 'Hà Nội', ward: 'Cẩm Lệ' }).skip, /Phường\/xã "Cẩm Lệ" không có trong danh mục của Thành phố Hà Nội/);
  assert.match(planLocationFix({ province: 'Tỉnh Không Có Thật', ward: 'Phường A' }).skip, /Tỉnh\/thành/);
});

test('chạy thử chỉ in danh sách, không ghi gì vào database', async () => {
  const lines = [];
  const result = await run({ prisma, where: where(), log: (line) => lines.push(line) });
  assert.equal(result.checked, 6);
  assert.equal(result.changes.length, 3);
  assert.equal(result.skipped.length, 2);
  assert.equal(result.applied, false);
  assert.ok(lines.some((l) => l.includes('"cẩm lệ, Đà Nẵng" -> "Phường Cẩm Lệ, Thành phố Đà Nẵng"')), lines.join('\n'));
  assert.ok(lines.some((l) => l.includes('Thêm --apply')));
  assert.deepEqual(await read('thuong'), { province: 'Đà Nẵng', ward: 'cẩm lệ' });
});

test('--apply ghi tên chính thức, giữ nguyên khu trọ đã đúng hoặc không đoán được', async () => {
  const result = await run({ prisma, where: where(), apply: true, log: quiet });
  assert.equal(result.applied, true);
  assert.deepEqual(await read('thuong'), { province: 'Thành phố Đà Nẵng', ward: 'Phường Cẩm Lệ' });
  assert.deepEqual(await read('thieuTienTo'), { province: 'Thành phố Đà Nẵng', ward: 'Phường Hòa Cường' });
  assert.deepEqual(await read('khoangTrang'), { province: 'Thành phố Đà Nẵng', ward: 'Phường Thanh Khê' });
  assert.deepEqual(await read('dung'), { province: 'Thành phố Đà Nẵng', ward: 'Phường Hải Châu' });
  assert.deepEqual(await read('phuongLa'), { province: 'Đà Nẵng', ward: 'Phường Không Có Thật' });
  assert.deepEqual(await read('tinhLa'), { province: 'Tỉnh Không Có Thật', ward: 'Phường A' });

  // Chạy lại không còn gì để đổi
  const again = await run({ prisma, where: where(), apply: true, log: quiet });
  assert.equal(again.changes.length, 0);
  assert.equal(again.applied, false);
});
