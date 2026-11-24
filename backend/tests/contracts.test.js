// Test UC-14 Xem hợp đồng và hóa đơn: GET /api/contracts/mine, /api/contracts/:id, /api/invoices/mine, /api/invoices/:id.
// Chạy: npm test (database kiểm thử riêng <tên>_test, tự xóa dữ liệu test sau khi chạy)
const assert = require('node:assert/strict');
const app = require('../src/app');
const prisma = require('../src/config/prisma');
const { todayInVietnam } = require('../src/utils/dates');

// Đuôi email riêng: các file test khác tự xóa dữ liệu của mình
const TEST_DOMAIN = '@contract.test.duchome.local';

let server;
let baseUrl;
const tokens = {};
const ids = {};
const invoices = {};
let roomSeq = 0;

// Tháng cách tháng hiện tại (giờ Việt Nam) n tháng: { month, year }
function monthFromNow(n) {
  const [y, m] = todayInVietnam().split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1 + n, 1));
  return { month: date.getUTCMonth() + 1, year: date.getUTCFullYear() };
}
const firstDayOf = ({ month, year }) => new Date(Date.UTC(year, month - 1, 1));
const M1 = monthFromNow(-2);
const M2 = monthFromNow(-1);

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

// Phòng + hợp đồng giữa owner và tenant, bắt đầu 3 tháng trước
async function createContract({ owner, tenant, price, status = 'ACTIVE', createdAt = new Date() }) {
  roomSeq += 1;
  const room = await prisma.room.create({
    data: { propertyId: ids[`property_${owner}`], code: `CT${roomSeq}`, area: 20, price, deposit: price, maxOccupants: 2, status: 'RENTED' },
  });
  return prisma.contract.create({
    data: {
      code: `HD-CTTEST-${roomSeq}-${Date.now()}`,
      roomId: room.id,
      tenantId: ids[tenant],
      ownerId: ids[owner],
      startDate: firstDayOf(monthFromNow(-3)),
      endDate: firstDayOf(monthFromNow(12)),
      price,
      deposit: price,
      status,
      createdAt,
    },
  });
}

async function createInvoice(owner, contract, monthYear, [electricOld, electricNew, waterOld, waterNew]) {
  const res = await api('POST', '/invoices', {
    token: tokens[owner],
    json: { contractId: contract.id, ...monthYear, electricOld, electricNew, waterOld, waterNew },
  });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.data;
}

async function cleanUp() {
  const users = await prisma.user.findMany({ where: { email: { endsWith: TEST_DOMAIN } }, select: { id: true } });
  const userIds = users.map((u) => u.id);
  const contractIds = (await prisma.contract.findMany({ where: { ownerId: { in: userIds } }, select: { id: true } })).map((c) => c.id);
  await prisma.invoice.deleteMany({ where: { contractId: { in: contractIds } } });
  await prisma.meterReading.deleteMany({ where: { contractId: { in: contractIds } } });
  await prisma.contract.deleteMany({ where: { id: { in: contractIds } } });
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
  for (const owner of ['ownerA', 'ownerB']) {
    const property = await prisma.property.create({
      data: {
        ownerId: ids[owner],
        name: `Nhà của ${owner}`,
        address: '7 Phan Châu Trinh',
        province: 'Đà Nẵng',
        district: 'Hải Châu',
        ward: 'Phước Ninh',
        electricPrice: 3500,
        waterPrice: 15000,
      },
    });
    ids[`property_${owner}`] = property.id;
  }

  // tenantA: 1 hợp đồng đã kết thúc (cũ) + 1 hợp đồng đang hiệu lực với ownerA; tenantB: 1 hợp đồng với ownerB
  ids.ended = (await createContract({ owner: 'ownerA', tenant: 'tenantA', price: 1500000, status: 'TERMINATED', createdAt: new Date('2025-01-01') })).id;
  const active = await createContract({ owner: 'ownerA', tenant: 'tenantA', price: 2000000 });
  ids.active = active.id;
  const other = await createContract({ owner: 'ownerB', tenant: 'tenantB', price: 3000000 });
  ids.other = other.id;

  invoices.m1 = await createInvoice('ownerA', active, M1, [100, 150, 10, 14]); // 2.235.000
  invoices.m2 = await createInvoice('ownerA', active, M2, [0, 230, 0, 17]); // 2.325.000 (chỉ số cũ tự lấy 150, 14)
  invoices.other = await createInvoice('ownerB', other, M1, [0, 10, 5, 5]); // 3.035.000, tháng không dùng nước
  const paid = await api('PATCH', `/invoices/${invoices.m1.id}/pay`, { token: tokens.ownerA, json: {} });
  assert.equal(paid.status, 200);
});

afterAll(async () => {
  await cleanUp();
  server.close();
  await prisma.$disconnect();
});

describe('Hợp đồng', () => {
  it('TENANT thấy đúng hợp đồng của mình (cả đã kết thúc), mới nhất trước, kèm tiền còn nợ và chủ nhà', async () => {
    const res = await api('GET', '/contracts/mine', { token: tokens.tenantA });
    assert.equal(res.status, 200);
    const contracts = res.body.data;
    assert.deepEqual(contracts.map((c) => c.id), [ids.active, ids.ended]);
    const active = contracts[0];
    assert.equal(active.status, 'ACTIVE');
    assert.equal(active.price, 2000000);
    assert.equal(active.deposit, 2000000);
    assert.equal(active.unpaidCount, 1);
    assert.equal(active.unpaidAmount, 2325000);
    assert.deepEqual(active.owner, { id: ids.ownerA, fullName: 'Người ownerA', phone: '0912345678' });
    assert.equal(active.property.electricPrice, 3500);
    // ảnh bìa của phòng: có trường room.coverImage (phòng test chưa có ảnh nên là null)
    assert.ok('coverImage' in active.room);
    assert.equal(active.room.coverImage, null);
    assert.equal(contracts[1].status, 'TERMINATED');
    assert.equal(contracts[1].unpaidAmount, 0);
    for (const secret of ['password', 'email']) assert.equal(JSON.stringify(res.body).includes(secret), false, secret);
  });

  it('OWNER thấy hợp đồng các phòng của mình, kèm người thuê; ADMIN (403); không có token (401)', async () => {
    const mine = (await api('GET', '/contracts/mine', { token: tokens.ownerA })).body.data;
    assert.deepEqual(mine.map((c) => c.id).sort(), [ids.active, ids.ended].sort());
    assert.equal(mine.find((c) => c.id === ids.active).tenant.id, ids.tenantA);
    const ofB = (await api('GET', '/contracts/mine', { token: tokens.ownerB })).body.data;
    assert.deepEqual(ofB.map((c) => c.id), [ids.other]);
    assert.equal((await api('GET', '/contracts/mine', { token: tokens.admin })).status, 403);
    assert.equal((await api('GET', '/contracts/mine')).status, 401);
  });

  it('chi tiết: người thuê và chủ trọ của hợp đồng xem được; người khác, id sai, không tồn tại -> 404', async () => {
    for (const token of [tokens.tenantA, tokens.ownerA]) {
      const res = await api('GET', `/contracts/${ids.active}`, { token });
      assert.equal(res.status, 200);
      assert.equal(res.body.data.code.startsWith('HD-CTTEST-'), true);
      assert.equal(res.body.data.unpaidAmount, 2325000);
    }
    for (const token of [tokens.tenantB, tokens.ownerB, tokens.admin]) {
      const res = await api('GET', `/contracts/${ids.active}`, { token });
      assert.equal(res.status, 404);
      assert.equal(res.body.message, 'Không tìm thấy hợp đồng');
    }
    assert.equal((await api('GET', '/contracts/abc', { token: tokens.tenantA })).status, 404);
    assert.equal((await api('GET', '/contracts/2147483000', { token: tokens.tenantA })).status, 404);
  });
});

describe('Hóa đơn của người thuê', () => {
  it('chỉ hóa đơn của mình, tháng mới nhất trước; tổng nợ = tổng hóa đơn chưa thanh toán', async () => {
    const res = await api('GET', '/invoices/mine', { token: tokens.tenantA });
    assert.equal(res.status, 200);
    const { items, summary } = res.body.data;
    assert.deepEqual(items.map((i) => i.id), [invoices.m2.id, invoices.m1.id]);
    assert.equal(items[0].status, 'UNPAID');
    assert.equal(items[1].status, 'PAID');
    assert.ok(items[1].paidAt);
    assert.equal(items[0].contract.id, ids.active);
    assert.deepEqual(summary, { count: 2, totalAmount: 4560000, paidAmount: 2235000, unpaidAmount: 2325000, unpaidCount: 1 });
    const ofB = (await api('GET', '/invoices/mine', { token: tokens.tenantB })).body.data;
    assert.deepEqual(ofB.items.map((i) => i.id), [invoices.other.id]);
  });

  it('lọc trạng thái không đổi tổng nợ; lọc năm, hợp đồng; hợp đồng của người khác -> rỗng', async () => {
    const unpaid = (await api('GET', '/invoices/mine?status=UNPAID', { token: tokens.tenantA })).body.data;
    assert.deepEqual(unpaid.items.map((i) => i.id), [invoices.m2.id]);
    assert.equal(unpaid.summary.unpaidAmount, 2325000);
    assert.equal(unpaid.summary.count, 2);
    const byYear = (await api('GET', `/invoices/mine?year=${M2.year}`, { token: tokens.tenantA })).body.data;
    assert.ok(byYear.items.some((i) => i.id === invoices.m2.id));
    const byContract = (await api('GET', `/invoices/mine?contractId=${ids.active}`, { token: tokens.tenantA })).body.data;
    assert.equal(byContract.items.length, 2);
    const notMine = (await api('GET', `/invoices/mine?contractId=${ids.other}`, { token: tokens.tenantA })).body.data;
    assert.deepEqual(notMine.items, []);
    assert.equal(notMine.summary.unpaidAmount, 0);
  });

  it('phân trang; tham số sai (400); OWNER gọi (403); không có token (401)', async () => {
    const page = (await api('GET', '/invoices/mine?limit=1&page=2', { token: tokens.tenantA })).body.data;
    assert.deepEqual(page.pagination, { page: 2, limit: 1, total: 2, totalPages: 2 });
    assert.deepEqual(page.items.map((i) => i.id), [invoices.m1.id]);
    for (const query of ['?status=XYZ', '?year=abc', '?contractId=0', '?page=0']) {
      assert.equal((await api('GET', `/invoices/mine${query}`, { token: tokens.tenantA })).status, 400, query);
    }
    assert.equal((await api('GET', '/invoices/mine', { token: tokens.ownerA })).status, 403);
    assert.equal((await api('GET', '/invoices/mine')).status, 401);
  });

  it('chi tiết hóa đơn khớp số đã tính ở UC-05, có đơn giá suy ra; người khác -> 404', async () => {
    const res = await api('GET', `/invoices/${invoices.m1.id}`, { token: tokens.tenantA });
    assert.equal(res.status, 200);
    const invoice = res.body.data;
    assert.deepEqual(
      [invoice.roomAmount, invoice.electricAmount, invoice.waterAmount, invoice.otherFees, invoice.totalAmount],
      [2000000, 175000, 60000, 0, 2235000],
    );
    assert.equal(invoice.status, 'PAID');
    assert.deepEqual(
      [invoice.reading.electricOld, invoice.reading.electricNew, invoice.reading.electricUnitPrice],
      [100, 150, 3500],
    );
    assert.deepEqual([invoice.reading.waterOld, invoice.reading.waterNew, invoice.reading.waterUnitPrice], [10, 14, 15000]);
    for (const token of [tokens.tenantB, tokens.ownerB]) {
      assert.equal((await api('GET', `/invoices/${invoices.m1.id}`, { token })).status, 404);
    }
  });

  it('tháng không dùng nước: đơn giá nước không suy ra được (null)', async () => {
    const res = await api('GET', `/invoices/${invoices.other.id}`, { token: tokens.tenantB });
    assert.equal(res.body.data.reading.waterUsed, 0);
    assert.equal(res.body.data.reading.waterUnitPrice, null);
    assert.equal(res.body.data.reading.electricUnitPrice, 3500);
  });
});
