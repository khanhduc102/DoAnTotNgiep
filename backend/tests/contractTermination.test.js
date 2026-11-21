// Test UC-18 Kết thúc hợp đồng (trả phòng): PATCH /api/contracts/:id/terminate { reason }.
// Chạy: npm test (database kiểm thử riêng <tên>_test, tự xóa dữ liệu test sau khi chạy)
const assert = require('node:assert/strict');
const app = require('../src/app');
const prisma = require('../src/config/prisma');
const { todayInVietnam } = require('../src/utils/dates');

// Đuôi email riêng: các file test khác tự xóa dữ liệu của mình
const TEST_DOMAIN = '@terminate.test.duchome.local';
// Tỉnh riêng để lọc trang tìm phòng chỉ ra phòng của file test này
const PROVINCE = 'Tỉnh Kết Thúc Hợp Đồng';

let server;
let baseUrl;
const tokens = {};
const ids = {};
let roomSeq = 0;

function monthFromNow(n) {
  const [y, m] = todayInVietnam().split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1 + n, 1));
  return { month: date.getUTCMonth() + 1, year: date.getUTCFullYear() };
}
const firstDayOf = ({ month, year }) => new Date(Date.UTC(year, month - 1, 1));

async function api(method, path, { token, json } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (json !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${baseUrl}/api${path}`, { method, headers, body: json === undefined ? undefined : JSON.stringify(json) });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

async function register(name, role) {
  const res = await api('POST', '/auth/register', {
    json: { fullName: `Người ${name}`, email: `${name}${Date.now()}${TEST_DOMAIN}`, password: 'matkhau123', phone: '0912345678', role },
  });
  return res.body.data;
}

// Phòng đã cho thuê có tin đã duyệt + hợp đồng ACTIVE giữa ownerA và tenant
async function rentedRoomWithContract(tenant = 'tenantA') {
  roomSeq += 1;
  const room = await prisma.room.create({
    data: { propertyId: ids.property, code: `KT${roomSeq}`, area: 20, price: 2000000, deposit: 2000000, maxOccupants: 2, status: 'RENTED' },
  });
  await prisma.post.create({
    data: { roomId: room.id, title: `Phòng KT${roomSeq} test kết thúc hợp đồng`, status: 'APPROVED', publishedAt: new Date() },
  });
  const contract = await prisma.contract.create({
    data: {
      code: `HD-KTTEST-${roomSeq}-${Date.now()}`,
      roomId: room.id,
      tenantId: ids[tenant],
      ownerId: ids.ownerA,
      startDate: firstDayOf(monthFromNow(-3)),
      endDate: firstDayOf(monthFromNow(9)),
      price: 2000000,
      deposit: 2000000,
    },
  });
  return { room, contract };
}

const searchIds = async () => {
  const res = await api('GET', `/rooms?province=${encodeURIComponent(PROVINCE)}`);
  assert.equal(res.status, 200);
  return res.body.data.items.map((item) => item.id);
};

async function cleanUp() {
  const users = await prisma.user.findMany({ where: { email: { endsWith: TEST_DOMAIN } }, select: { id: true } });
  const userIds = users.map((u) => u.id);
  const contractIds = (await prisma.contract.findMany({ where: { ownerId: { in: userIds } }, select: { id: true } })).map((c) => c.id);
  await prisma.invoice.deleteMany({ where: { contractId: { in: contractIds } } });
  await prisma.meterReading.deleteMany({ where: { contractId: { in: contractIds } } });
  await prisma.contract.deleteMany({ where: { id: { in: contractIds } } });
  await prisma.post.deleteMany({ where: { room: { property: { ownerId: { in: userIds } } } } });
  await prisma.room.deleteMany({ where: { property: { ownerId: { in: userIds } } } });
  await prisma.property.deleteMany({ where: { ownerId: { in: userIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
}

beforeAll(async () => {
  await cleanUp();
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  baseUrl = `http://localhost:${server.address().port}`;
  for (const [name, role] of [['ownerA', 'OWNER'], ['ownerB', 'OWNER'], ['tenantA', 'TENANT'], ['tenantB', 'TENANT']]) {
    const account = await register(name, role);
    tokens[name] = account.token;
    ids[name] = account.user.id;
  }
  const admin = await api('POST', '/auth/login', {
    json: { email: process.env.SEED_ADMIN_EMAIL, password: process.env.SEED_ADMIN_PASSWORD },
  });
  tokens.admin = admin.body.data.token;
  const property = await prisma.property.create({
    data: {
      ownerId: ids.ownerA,
      name: 'Nhà trọ test kết thúc',
      address: '1 Bạch Đằng',
      province: PROVINCE,
      district: 'Hải Châu',
      ward: 'Hải Châu 1',
      electricPrice: 3500,
      waterPrice: 15000,
    },
  });
  ids.property = property.id;
});

afterAll(async () => {
  await cleanUp();
  server.close();
  await prisma.$disconnect();
});

describe('UC-18 Kết thúc hợp đồng', () => {
  it('người thuê kết thúc: hợp đồng TERMINATED, ghi người kết thúc và lý do, phòng trống và hiện lại trên trang tìm phòng', async () => {
    const { room, contract } = await rentedRoomWithContract();
    assert.ok(!(await searchIds()).includes(room.id), 'phòng đang thuê không được hiện trên trang tìm phòng');

    const res = await api('PATCH', `/contracts/${contract.id}/terminate`, {
      token: tokens.tenantA,
      json: { reason: '  Chuyển công tác vào TP.HCM  ' },
    });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.data.status, 'TERMINATED');
    assert.equal(res.body.data.terminationNote, 'Người thuê kết thúc: Chuyển công tác vào TP.HCM');
    assert.ok(res.body.data.terminatedAt);

    const saved = await prisma.room.findUnique({ where: { id: room.id } });
    assert.equal(saved.status, 'AVAILABLE');
    assert.ok((await searchIds()).includes(room.id), 'phòng phải hiện lại trên trang tìm phòng');
  });

  it('chủ trọ kết thúc được; hợp đồng đã kết thúc thì gọi lại -> 409', async () => {
    const { contract } = await rentedRoomWithContract();
    const res = await api('PATCH', `/contracts/${contract.id}/terminate`, { token: tokens.ownerA, json: { reason: 'Người thuê đã dọn đi' } });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.terminationNote, 'Chủ trọ kết thúc: Người thuê đã dọn đi');

    for (const token of [tokens.ownerA, tokens.tenantA]) {
      const again = await api('PATCH', `/contracts/${contract.id}/terminate`, { token, json: { reason: 'Bấm lại' } });
      assert.equal(again.status, 409);
    }
  });

  it('thiếu lý do hoặc lý do quá dài -> 400, hợp đồng không đổi', async () => {
    const { contract } = await rentedRoomWithContract();
    for (const json of [{}, { reason: '   ' }, { reason: 'x'.repeat(161) }]) {
      const res = await api('PATCH', `/contracts/${contract.id}/terminate`, { token: tokens.tenantA, json });
      assert.equal(res.status, 400);
      assert.ok(res.body.errors.reason);
    }
    const saved = await prisma.contract.findUnique({ where: { id: contract.id } });
    assert.equal(saved.status, 'ACTIVE');
  });

  it('người không thuộc hợp đồng -> 404; ADMIN -> 403; không đăng nhập -> 401; id sai -> 404', async () => {
    const { contract } = await rentedRoomWithContract();
    const body = { json: { reason: 'Thử' } };
    assert.equal((await api('PATCH', `/contracts/${contract.id}/terminate`, { token: tokens.tenantB, ...body })).status, 404);
    assert.equal((await api('PATCH', `/contracts/${contract.id}/terminate`, { token: tokens.ownerB, ...body })).status, 404);
    assert.equal((await api('PATCH', `/contracts/${contract.id}/terminate`, { token: tokens.admin, ...body })).status, 403);
    assert.equal((await api('PATCH', `/contracts/${contract.id}/terminate`, body)).status, 401);
    assert.equal((await api('PATCH', '/contracts/abc/terminate', { token: tokens.tenantA, ...body })).status, 404);
    const saved = await prisma.contract.findUnique({ where: { id: contract.id } });
    assert.equal(saved.status, 'ACTIVE');
  });

  it('hóa đơn chưa thanh toán vẫn giữ để thu tiếp; không lập được hóa đơn mới cho hợp đồng đã kết thúc', async () => {
    const { contract } = await rentedRoomWithContract();
    const created = await api('POST', '/invoices', {
      token: tokens.ownerA,
      json: { contractId: contract.id, ...monthFromNow(-1), electricOld: 100, electricNew: 150, waterOld: 10, waterNew: 14 },
    });
    assert.equal(created.status, 201, JSON.stringify(created.body));

    const res = await api('PATCH', `/contracts/${contract.id}/terminate`, { token: tokens.tenantA, json: { reason: 'Hết nhu cầu' } });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.unpaidCount, 1);
    assert.equal(res.body.data.unpaidAmount, created.body.data.totalAmount);

    const paid = await api('PATCH', `/invoices/${created.body.data.id}/pay`, { token: tokens.ownerA, json: {} });
    assert.equal(paid.status, 200);
    const next = await api('POST', '/invoices', {
      token: tokens.ownerA,
      json: { contractId: contract.id, ...monthFromNow(0), electricNew: 200, waterNew: 18 },
    });
    assert.equal(next.status, 409);
  });

  it('hai bên cùng bấm kết thúc một lúc: chỉ một lần thành công, lần còn lại 409', async () => {
    const { room, contract } = await rentedRoomWithContract();
    const results = await Promise.all([
      api('PATCH', `/contracts/${contract.id}/terminate`, { token: tokens.tenantA, json: { reason: 'Người thuê trả phòng' } }),
      api('PATCH', `/contracts/${contract.id}/terminate`, { token: tokens.ownerA, json: { reason: 'Chủ trọ thu hồi phòng' } }),
    ]);
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
    const saved = await prisma.room.findUnique({ where: { id: room.id } });
    assert.equal(saved.status, 'AVAILABLE');
  });
});
