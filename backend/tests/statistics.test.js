// Test UC-09 Thống kê (phần chủ trọ): GET /api/statistics/owner?from=&to=, so với số tính tay trên dữ liệu biết trước.
// Chạy: npm test (database kiểm thử riêng <tên>_test, tự xóa dữ liệu test sau khi chạy)
const assert = require('node:assert/strict');
const app = require('../src/app');
const prisma = require('../src/config/prisma');
const { currentMonthKey, addMonths } = require('../src/utils/dates');

// Đuôi email riêng: các file test khác tự xóa dữ liệu của mình
const TEST_DOMAIN = '@stats.test.duchome.local';
const RANGE = '?from=2026-08&to=2026-11';

let server;
let baseUrl;
const tokens = {};
const ids = {};
let seq = 0;

async function api(method, path, { token } = {}) {
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  const res = await fetch(`${baseUrl}/api${path}`, { method, headers });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}
const report = (query = RANGE, token = tokens.ownerA) => api('GET', `/statistics/owner${query}`, { token });
// Thời điểm theo giờ Việt Nam, vd vn('2026-11-01T00:00') = 00:00 ngày 01/11 giờ VN
const vn = (text) => new Date(`${text}:00+07:00`);

async function register(name, role) {
  const created = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fullName: `Người ${name}`, email: `${name}${Date.now()}${TEST_DOMAIN}`, password: 'matkhau123', phone: '0912345678', role }),
  });
  return JSON.parse(await created.text()).data;
}

async function createRoom(owner, status) {
  seq += 1;
  return prisma.room.create({
    data: { propertyId: ids[`property_${owner}`], code: `ST${seq}`, area: 20, price: 2000000, deposit: 0, maxOccupants: 2, status },
  });
}

async function createContract(room, owner, tenant, price) {
  seq += 1;
  return prisma.contract.create({
    data: {
      code: `HD-STTEST-${seq}-${Date.now()}`,
      roomId: room.id,
      tenantId: ids[tenant],
      ownerId: ids[owner],
      startDate: new Date('2026-06-01'),
      endDate: new Date('2027-06-01'),
      price,
      deposit: 0,
    },
  });
}

// amounts = [tiền phòng, điện, nước, phí khác]; paidAt null = chưa thanh toán
function createInvoice(contract, month, year, [roomAmount, electricAmount, waterAmount, otherFees], paidAt = null) {
  return prisma.invoice.create({
    data: {
      contractId: contract.id,
      month,
      year,
      roomAmount,
      electricAmount,
      waterAmount,
      otherFees,
      totalAmount: roomAmount + electricAmount + waterAmount + otherFees,
      status: paidAt ? 'PAID' : 'UNPAID',
      paidAt,
    },
  });
}

function createRequest(room, tenant, status, createdAt) {
  return prisma.rentalRequest.create({ data: { roomId: room.id, tenantId: ids[tenant], status, createdAt } });
}

async function cleanUp() {
  const users = await prisma.user.findMany({ where: { email: { endsWith: TEST_DOMAIN } }, select: { id: true } });
  const userIds = users.map((u) => u.id);
  const contractIds = (await prisma.contract.findMany({ where: { ownerId: { in: userIds } }, select: { id: true } })).map((c) => c.id);
  await prisma.invoice.deleteMany({ where: { contractId: { in: contractIds } } });
  await prisma.contract.deleteMany({ where: { id: { in: contractIds } } });
  await prisma.rentalRequest.deleteMany({ where: { tenantId: { in: userIds } } });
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
  const admin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: process.env.SEED_ADMIN_EMAIL, password: process.env.SEED_ADMIN_PASSWORD }),
  });
  tokens.admin = JSON.parse(await admin.text()).data.token;
  for (const owner of ['ownerA', 'ownerB']) {
    const property = await prisma.property.create({
      data: { ownerId: ids[owner], name: `Nhà ${owner}`, address: '1 Test', province: 'Đà Nẵng', district: 'Hải Châu', ward: 'Hải Châu 1', electricPrice: 3500, waterPrice: 15000 },
    });
    ids[`property_${owner}`] = property.id;
  }

  // ownerA: 4 phòng (2 đã thuê), 2 hợp đồng, 4 hóa đơn, 5 yêu cầu thuê
  const r1 = await createRoom('ownerA', 'RENTED');
  const r2 = await createRoom('ownerA', 'RENTED');
  const r3 = await createRoom('ownerA', 'AVAILABLE');
  const r4 = await createRoom('ownerA', 'AVAILABLE');
  const c1 = await createContract(r1, 'ownerA', 'tenantA', 2000000);
  const c2 = await createContract(r2, 'ownerA', 'tenantA', 3000000);
  await createInvoice(c1, 9, 2026, [2000000, 175000, 60000, 0], vn('2026-10-05T10:00')); // A: 2.235.000, trả tháng 10
  await createInvoice(c2, 9, 2026, [3000000, 35000, 15000, 120000], vn('2026-11-01T00:00')); // B: 3.170.000, trả đúng 00:00 01/11 giờ VN
  await createInvoice(c1, 10, 2026, [2000000, 280000, 45000, 0]); // C: 2.325.000, chưa trả
  await createInvoice(c2, 7, 2026, [3000000, 0, 0, 0], vn('2026-07-31T23:59')); // D: trả tháng 7, ngoài khoảng
  await createRequest(r3, 'tenantA', 'PENDING', vn('2026-09-10T09:00'));
  await createRequest(r3, 'tenantB', 'PENDING', vn('2026-10-01T00:00'));
  await createRequest(r1, 'tenantA', 'APPROVED', vn('2026-08-15T08:00'));
  await createRequest(r4, 'tenantB', 'REJECTED', vn('2026-11-20T20:00'));
  await createRequest(r3, 'tenantB', 'PENDING', vn('2026-07-31T23:00')); // ngoài khoảng

  // ownerB: 1 phòng đã thuê, 1 hóa đơn đã trả, 1 chưa trả
  const rb = await createRoom('ownerB', 'RENTED');
  const cb = await createContract(rb, 'ownerB', 'tenantB', 5000000);
  await createInvoice(cb, 9, 2026, [5000000, 1000000, 999, 0], vn('2026-10-10T12:00')); // 6.000.999
  await createInvoice(cb, 10, 2026, [1000000, 0, 0, 0]);
});

afterAll(async () => {
  await cleanUp();
  server.close();
  await prisma.$disconnect();
});

describe('Số liệu khớp tính tay (ownerA, 08/2026 - 11/2026)', () => {
  let data;
  beforeAll(async () => {
    const res = await report();
    assert.equal(res.status, 200, JSON.stringify(res.body));
    data = res.body.data;
  });

  it('khoảng: 4 tháng', () => {
    assert.deepEqual(data.range, { from: '2026-08', to: '2026-11', months: 4 });
  });

  it('doanh thu theo tháng nhận tiền (giờ VN): T10 = 2.235.000, T11 = 3.170.000 (trả 00:00 01/11), T8, T9 = 0', () => {
    const byMonth = Object.fromEntries(data.revenue.monthly.map((m) => [m.month, m]));
    assert.deepEqual(Object.keys(byMonth), ['2026-08', '2026-09', '2026-10', '2026-11']);
    assert.equal(byMonth['2026-10'].total, 2235000);
    assert.equal(byMonth['2026-11'].total, 3170000);
    assert.deepEqual(byMonth['2026-08'], {
      month: '2026-08', total: 0, roomAmount: 0, electricAmount: 0, waterAmount: 0, otherFees: 0, invoiceCount: 0,
    });
    assert.equal(byMonth['2026-09'].total, 0);
    assert.equal(byMonth['2026-11'].otherFees, 120000);
  });

  it('tổng doanh thu 5.405.000 và phân rã: phòng 5.000.000, điện 210.000, nước 75.000, phí 120.000', () => {
    assert.equal(data.revenue.total, 5405000);
    assert.equal(data.revenue.invoiceCount, 2);
    assert.deepEqual(data.revenue.breakdown, { roomAmount: 5000000, electricAmount: 210000, waterAmount: 75000, otherFees: 120000 });
  });

  it('công nợ 2.325.000 (1 hóa đơn), nằm ở tháng 10 của hóa đơn', () => {
    assert.equal(data.debt.total, 2325000);
    assert.equal(data.debt.invoiceCount, 1);
    assert.deepEqual(
      data.debt.monthly.map((m) => [m.month, m.total, m.invoiceCount]),
      [['2026-08', 0, 0], ['2026-09', 0, 0], ['2026-10', 2325000, 1], ['2026-11', 0, 0]],
    );
  });

  it('tỷ lệ lấp đầy 2/4 = 50%', () => {
    assert.deepEqual(data.occupancy, { totalRooms: 4, rentedRooms: 2, availableRooms: 2, rate: 50 });
  });

  it('yêu cầu thuê trong khoảng: tổng 4 (chờ 2, duyệt 1, từ chối 1); yêu cầu 31/07 không tính', () => {
    assert.deepEqual(data.rentalRequests, { total: 4, PENDING: 2, APPROVED: 1, REJECTED: 1 });
  });
});

describe('Tách dữ liệu, khoảng thời gian, phân quyền', () => {
  it('ownerB chỉ thấy số của mình; số của ownerA không lẫn vào', async () => {
    const data = (await report(RANGE, tokens.ownerB)).body.data;
    assert.equal(data.revenue.total, 6000999);
    assert.deepEqual(data.revenue.breakdown, { roomAmount: 5000000, electricAmount: 1000000, waterAmount: 999, otherFees: 0 });
    assert.equal(data.debt.total, 1000000);
    assert.deepEqual(data.occupancy, { totalRooms: 1, rentedRooms: 1, availableRooms: 0, rate: 100 });
    assert.deepEqual(data.rentalRequests, { total: 0, PENDING: 0, APPROVED: 0, REJECTED: 0 });
  });

  it('khoảng chỉ 1 tháng không có dữ liệu: mọi số bằng 0 (công nợ hiện tại vẫn là tổng nợ)', async () => {
    const data = (await report('?from=2026-01&to=2026-01')).body.data;
    assert.equal(data.revenue.total, 0);
    assert.deepEqual(data.revenue.monthly.map((m) => m.month), ['2026-01']);
    assert.equal(data.debt.monthly[0].total, 0);
    assert.equal(data.debt.total, 2325000);
    assert.equal(data.rentalRequests.total, 0);
  });

  it('khoảng gồm tháng 7: tính thêm hóa đơn trả 23:59 31/07 giờ VN và yêu cầu 31/07', async () => {
    const data = (await report('?from=2026-07&to=2026-07')).body.data;
    assert.equal(data.revenue.total, 3000000);
    assert.equal(data.rentalRequests.PENDING, 1);
  });

  it('không gửi khoảng: mặc định 6 tháng gần nhất đến tháng hiện tại', async () => {
    const data = (await report('')).body.data;
    assert.equal(data.range.months, 6);
    assert.equal(data.range.to, currentMonthKey());
    assert.equal(data.range.from, addMonths(currentMonthKey(), -5));
    assert.equal(data.revenue.monthly.length, 6);
  });

  it('24 tháng được; 25 tháng, tháng 13, sai định dạng, from sau to, thiếu một đầu -> 400', async () => {
    const ok = await report('?from=2024-12&to=2026-11');
    assert.equal(ok.status, 200);
    assert.equal(ok.body.data.range.months, 24);
    const cases = [
      ['?from=2024-11&to=2026-11', 'to'],
      ['?from=2026-13&to=2026-14', 'from'],
      ['?from=abc&to=2026-11', 'from'],
      ['?from=2026-11&to=2026-08', 'to'],
      ['?from=2026-08', 'to'],
      ['?to=2026-08', 'from'],
      ['?from=2026-8&to=2026-11', 'from'],
    ];
    for (const [query, field] of cases) {
      const res = await report(query);
      assert.equal(res.status, 400, query);
      assert.ok(res.body.errors[field], `${query}: ${JSON.stringify(res.body)}`);
    }
  });

  it('TENANT, ADMIN (403); không có token (401)', async () => {
    assert.equal((await report(RANGE, tokens.tenantA)).status, 403);
    assert.equal((await report(RANGE, tokens.admin)).status, 403);
    assert.equal((await api('GET', `/statistics/owner${RANGE}`)).status, 401);
  });
});
