// Test UC-06 Ghi nhận thanh toán hóa đơn: GET /api/invoices (danh sách, lọc, tổng), PATCH /api/invoices/:id/pay.
// Chạy: npm test (database kiểm thử riêng <tên>_test, tự xóa dữ liệu test sau khi chạy)
const assert = require('node:assert/strict');
const app = require('../src/app');
const prisma = require('../src/config/prisma');
const { todayInVietnam } = require('../src/utils/dates');

// Đuôi email riêng: các file test khác tự xóa dữ liệu của mình
const TEST_DOMAIN = '@payment.test.duchome.local';

let server;
let baseUrl;
const tokens = {};
const ids = {};
let roomSeq = 0;

// Tháng cách tháng hiện tại (giờ Việt Nam) n tháng: { month, year }
function monthFromNow(n) {
  const [y, m] = todayInVietnam().split('-').map(Number);
  const date = new Date(Date.UTC(y, m - 1 + n, 1));
  return { month: date.getUTCMonth() + 1, year: date.getUTCFullYear() };
}
// "YYYY-MM-DD" cách hôm nay (giờ Việt Nam) n ngày
function dayFromToday(n) {
  const [y, m, d] = todayInVietnam().split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}
const firstDayOf = ({ month, year }) => new Date(Date.UTC(year, month - 1, 1));
// Lưu ngày nhận tiền lúc 00:00 giờ Việt Nam
const vietnamMidnight = (day) => new Date(`${day}T00:00:00+07:00`).toISOString();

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

const pay = (id, json, token = tokens.ownerA) => api('PATCH', `/invoices/${id}/pay`, { token, json });
const list = (query = '', token = tokens.ownerA) => api('GET', `/invoices${query}`, { token });

async function register(name, role) {
  const res = await api('POST', '/auth/register', {
    json: { fullName: `Người ${name}`, email: `${name}${Date.now()}${TEST_DOMAIN}`, password: 'matkhau123', phone: '0912345678', role },
  });
  return res.body.data;
}

// Phòng đã cho thuê + hợp đồng ACTIVE giữa ownerA và tenantA (giá theo tham số), bắt đầu 3 tháng trước
async function createContract(price = 2000000) {
  roomSeq += 1;
  const room = await prisma.room.create({
    data: { propertyId: ids.property, code: `PM${roomSeq}`, area: 20, price, deposit: price, maxOccupants: 2, status: 'RENTED' },
  });
  return prisma.contract.create({
    data: {
      code: `HD-PMTEST-${roomSeq}-${Date.now()}`,
      roomId: room.id,
      tenantId: ids.tenantA,
      ownerId: ids.ownerA,
      startDate: firstDayOf(monthFromNow(-3)),
      endDate: firstDayOf(monthFromNow(12)),
      price,
      deposit: price,
    },
  });
}

// Lập hóa đơn qua API (UC-05); readings = [điện cũ, điện mới, nước cũ, nước mới]
async function createInvoice(contract, monthYear, [electricOld, electricNew, waterOld, waterNew]) {
  const res = await api('POST', '/invoices', {
    token: tokens.ownerA,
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
  for (const [name, role] of [['ownerA', 'OWNER'], ['ownerB', 'OWNER'], ['tenantA', 'TENANT']]) {
    const account = await register(name, role);
    tokens[name] = account.token;
    ids[name] = account.user.id;
  }
  const property = await prisma.property.create({
    data: {
      ownerId: ids.ownerA,
      name: 'Nhà Thanh Toán',
      address: '2 Lý Tự Trọng',
      province: 'Đà Nẵng',
      district: 'Hải Châu',
      ward: 'Thạch Thang',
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

describe('Danh sách hóa đơn và tổng tiền', () => {
  const invoices = {};

  beforeAll(async () => {
    const contract1 = await createContract(2000000);
    const contract2 = await createContract(3000000);
    ids.room1 = contract1.roomId;
    invoices.c1m1 = await createInvoice(contract1, M1, [100, 150, 10, 14]); // 2.235.000
    invoices.c1m2 = await createInvoice(contract1, M2, [0, 230, 0, 17]); // 2.325.000 (chỉ số cũ tự lấy 150, 14)
    invoices.c2m1 = await createInvoice(contract2, M1, [0, 10, 0, 1]); // 3.050.000
  });

  it('chỉ hóa đơn của mình, tháng mới nhất trước, kèm phòng, nhà trọ, người thuê; tổng đúng', async () => {
    const res = await list('?limit=50');
    assert.equal(res.status, 200);
    const { items, summary } = res.body.data;
    assert.deepEqual(items.map((i) => i.id).sort(), [invoices.c1m1.id, invoices.c1m2.id, invoices.c2m1.id].sort());
    assert.equal(items[0].id, invoices.c1m2.id);
    assert.equal(items[0].room.id, ids.room1);
    assert.equal(items[0].property.name, 'Nhà Thanh Toán');
    assert.equal(items[0].tenant.id, ids.tenantA);
    assert.deepEqual(summary, { count: 3, totalAmount: 7610000, paidAmount: 0, unpaidAmount: 7610000 });
    const other = await list('', tokens.ownerB);
    assert.deepEqual(other.body.data.items, []);
    assert.equal(other.body.data.summary.totalAmount, 0);
  });

  it('ghi nhận một hóa đơn rồi lọc theo trạng thái: tổng đã thu / chưa thu cập nhật', async () => {
    assert.equal((await pay(invoices.c1m1.id)).status, 200);
    const unpaid = (await list('?status=UNPAID&limit=50')).body.data;
    assert.deepEqual(unpaid.items.map((i) => i.id).sort(), [invoices.c1m2.id, invoices.c2m1.id].sort());
    assert.deepEqual(unpaid.summary, { count: 2, totalAmount: 5375000, paidAmount: 0, unpaidAmount: 5375000 });
    const paid = (await list('?status=PAID')).body.data;
    assert.deepEqual(paid.items.map((i) => i.id), [invoices.c1m1.id]);
    assert.ok(paid.items[0].paidAt);
    const all = (await list('?limit=50')).body.data.summary;
    assert.deepEqual(all, { count: 3, totalAmount: 7610000, paidAmount: 2235000, unpaidAmount: 5375000 });
  });

  it('lọc theo tháng + năm, theo phòng; phân trang', async () => {
    const byMonth = (await list(`?month=${M1.month}&year=${M1.year}&limit=50`)).body.data.items;
    assert.deepEqual(byMonth.map((i) => i.id).sort(), [invoices.c1m1.id, invoices.c2m1.id].sort());
    const byRoom = (await list(`?roomId=${ids.room1}&limit=50`)).body.data.items;
    assert.deepEqual(byRoom.map((i) => i.id).sort(), [invoices.c1m1.id, invoices.c1m2.id].sort());
    const page2 = (await list('?limit=1&page=2')).body.data;
    assert.deepEqual(page2.pagination, { page: 2, limit: 1, total: 3, totalPages: 3 });
    assert.equal(page2.items.length, 1);
  });

  it('tham số sai (400); TENANT xem danh sách (403); không có token (401)', async () => {
    for (const query of ['?status=XYZ', '?month=13', '?month=0', '?year=abc', '?roomId=abc', '?page=0']) {
      assert.equal((await list(query)).status, 400, query);
    }
    assert.equal((await list('', tokens.tenantA)).status, 403);
    assert.equal((await api('GET', '/invoices')).status, 401);
  });
});

describe('Ghi nhận thanh toán', () => {
  it('không gửi ngày: ĐÃ THANH TOÁN, paidAt là lúc này; người thuê và trang hợp đồng thấy trạng thái mới', async () => {
    const contract = await createContract();
    const invoice = await createInvoice(contract, M1, [100, 150, 10, 14]);
    const startedAt = Date.now();
    const res = await pay(invoice.id);
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.data.status, 'PAID');
    assert.equal(res.body.message, `Đã ghi nhận thanh toán hóa đơn tháng ${M1.month}/${M1.year}`);
    const paidAt = new Date(res.body.data.paidAt).getTime();
    assert.ok(paidAt >= startedAt - 5000 && paidAt <= Date.now() + 5000);

    const asTenant = await api('GET', `/invoices/${invoice.id}`, { token: tokens.tenantA });
    assert.equal(asTenant.body.data.status, 'PAID');
    assert.equal(asTenant.body.data.paidAt, res.body.data.paidAt);
    const active = (await api('GET', '/contracts/active', { token: tokens.ownerA })).body.data.find((c) => c.id === contract.id);
    assert.equal(active.latestInvoice.status, 'PAID');
  });

  it('gửi ngày nhận tiền là hôm qua: lưu đúng ngày (00:00 giờ Việt Nam)', async () => {
    const contract = await createContract();
    const invoice = await createInvoice(contract, M1, [0, 1, 0, 1]);
    const res = await pay(invoice.id, { paidAt: dayFromToday(-1) });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.paidAt, vietnamMidnight(dayFromToday(-1)));
  });

  it('ghi nhận lại (409); sửa hóa đơn đã thanh toán (409); số tiền không đổi', async () => {
    const contract = await createContract();
    const invoice = await createInvoice(contract, M1, [100, 150, 10, 14]);
    assert.equal((await pay(invoice.id)).status, 200);
    const again = await pay(invoice.id);
    assert.equal(again.status, 409);
    assert.equal(again.body.message, 'Hóa đơn đã được ghi nhận thanh toán');
    const edit = await api('PUT', `/invoices/${invoice.id}`, { token: tokens.ownerA, json: { electricNew: 999, waterNew: 99 } });
    assert.equal(edit.status, 409);
    const saved = await prisma.invoice.findUnique({ where: { id: invoice.id } });
    assert.equal(saved.totalAmount, 2235000);
  });

  it('ngày nhận tiền ở tương lai, trước tháng hóa đơn, sai định dạng (400); hóa đơn vẫn chưa thanh toán', async () => {
    const contract = await createContract();
    const invoice = await createInvoice(contract, M1, [0, 1, 0, 1]);
    const beforeMonth = new Date(Date.UTC(M1.year, M1.month - 1, 0)).toISOString().slice(0, 10);
    for (const paidAt of [dayFromToday(1), beforeMonth, '15/11/2026', '2026-02-30']) {
      const res = await pay(invoice.id, { paidAt });
      assert.equal(res.status, 400, paidAt);
      assert.ok(res.body.errors.paidAt, JSON.stringify(res.body));
    }
    const saved = await prisma.invoice.findUnique({ where: { id: invoice.id } });
    assert.equal(saved.status, 'UNPAID');
    assert.equal(saved.paidAt, null);
  });

  it('bấm ghi nhận 2 lần cùng lúc: đúng một 200, một 409', async () => {
    const contract = await createContract();
    const invoice = await createInvoice(contract, M1, [0, 1, 0, 1]);
    const results = await Promise.all([pay(invoice.id), pay(invoice.id)]);
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
  });

  it('OWNER khác (403); TENANT (403); không có token (401); không tồn tại hoặc id sai (404)', async () => {
    const contract = await createContract();
    const invoice = await createInvoice(contract, M1, [0, 1, 0, 1]);
    assert.equal((await pay(invoice.id, {}, tokens.ownerB)).status, 403);
    assert.equal((await pay(invoice.id, {}, tokens.tenantA)).status, 403);
    assert.equal((await api('PATCH', `/invoices/${invoice.id}/pay`)).status, 401);
    assert.equal((await pay(2147483000)).status, 404);
    assert.equal((await pay('abc')).status, 404);
    assert.equal((await prisma.invoice.findUnique({ where: { id: invoice.id } })).status, 'UNPAID');
  });
});
