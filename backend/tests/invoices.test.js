// Test UC-05 Nhập chỉ số điện nước và tạo hóa đơn: POST/GET/PUT /api/invoices, GET /api/contracts/active.
// Chạy: npm test (database kiểm thử riêng <tên>_test, tự xóa dữ liệu test sau khi chạy)
const assert = require('node:assert/strict');
const app = require('../src/app');
const prisma = require('../src/config/prisma');
const invoiceRepository = require('../src/repositories/InvoiceRepository');
const { todayInVietnam } = require('../src/utils/dates');

// Đuôi email riêng: các file test khác chạy song song và tự xóa dữ liệu của mình
const TEST_DOMAIN = '@invoice.test.duchome.local';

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

const createInvoice = (json, token = tokens.ownerA) => api('POST', '/invoices', { token, json });
const updateInvoice = (id, json, token = tokens.ownerA) => api('PUT', `/invoices/${id}`, { token, json });

async function register(name, role) {
  const res = await api('POST', '/auth/register', {
    json: { fullName: `Người ${name}`, email: `${name}${Date.now()}${TEST_DOMAIN}`, password: 'matkhau123', phone: '0912345678', role },
  });
  return res.body.data;
}

// Phòng (giá 2.000.000) đã cho thuê + hợp đồng giữa ownerA và tenantA, hiệu lực từ 3 tháng trước đến 1 năm sau
async function createContract({ propertyKey = 'plain', status = 'ACTIVE' } = {}) {
  roomSeq += 1;
  const room = await prisma.room.create({
    data: { propertyId: ids[propertyKey], code: `IV${roomSeq}`, area: 20, price: 2000000, deposit: 2000000, maxOccupants: 2, status: 'RENTED' },
  });
  return prisma.contract.create({
    data: {
      code: `HD-IVTEST-${roomSeq}-${Date.now()}`,
      roomId: room.id,
      tenantId: ids.tenantA,
      ownerId: ids.ownerA,
      startDate: firstDayOf(monthFromNow(-3)),
      endDate: firstDayOf(monthFromNow(12)),
      price: 2000000,
      deposit: 2000000,
      status,
    },
  });
}

async function cleanUp() {
  const users = await prisma.user.findMany({ where: { email: { endsWith: TEST_DOMAIN } }, select: { id: true } });
  const userIds = users.map((u) => u.id);
  const contracts = await prisma.contract.findMany({ where: { ownerId: { in: userIds } }, select: { id: true } });
  const contractIds = contracts.map((c) => c.id);
  await prisma.invoice.deleteMany({ where: { contractId: { in: contractIds } } });
  await prisma.meterReading.deleteMany({ where: { contractId: { in: contractIds } } });
  await prisma.contract.deleteMany({ where: { id: { in: contractIds } } });
  await prisma.room.deleteMany({ where: { property: { ownerId: { in: userIds } } } });
  await prisma.serviceFee.deleteMany({ where: { property: { ownerId: { in: userIds } } } });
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
  const property = (name, serviceFees) =>
    prisma.property.create({
      data: {
        ownerId: ids.ownerA,
        name,
        address: '5 Hùng Vương',
        province: 'Đà Nẵng',
        district: 'Hải Châu',
        ward: 'Hải Châu 1',
        electricPrice: 3500,
        waterPrice: 15000,
        ...(serviceFees && { serviceFees: { create: serviceFees } }),
      },
    });
  ids.plain = (await property('Nhà không phí')).id;
  ids.withFees = (
    await property('Nhà có phí', [
      { name: 'Internet', price: 100000, unit: 'phòng' },
      { name: 'Rác', price: 20000, unit: 'phòng' },
    ])
  ).id;
});

afterAll(async () => {
  await cleanUp();
  server.close();
  await prisma.$disconnect();
});

describe('Lập hóa đơn (số liệu theo spec)', () => {
  let contract;
  const first = {};

  beforeAll(async () => {
    contract = await createContract();
  });

  it('tháng đầu: điện 100→150, nước 10→14 -> điện 175.000, nước 60.000, tổng 2.235.000, chưa thanh toán', async () => {
    const res = await createInvoice({ contractId: contract.id, ...M1, electricOld: 100, electricNew: 150, waterOld: 10, waterNew: 14 });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    const invoice = res.body.data;
    Object.assign(first, invoice);
    assert.deepEqual(
      [invoice.roomAmount, invoice.electricAmount, invoice.waterAmount, invoice.otherFees, invoice.totalAmount],
      [2000000, 175000, 60000, 0, 2235000],
    );
    assert.equal(invoice.status, 'UNPAID');
    assert.deepEqual(invoice.reading, {
      electricOld: 100,
      electricNew: 150,
      electricUsed: 50,
      electricUnitPrice: 3500,
      waterOld: 10,
      waterNew: 14,
      waterUsed: 4,
      waterUnitPrice: 15000,
      firstMonth: true,
    });
    const saved = await prisma.meterReading.findUnique({ where: { contractId_month_year: { contractId: contract.id, ...M1 } } });
    assert.deepEqual([saved.electricOld, saved.electricNew, saved.waterOld, saved.waterNew], [100, 150, 10, 14]);
  });

  it('tháng sau: điện →230, nước →17; chỉ số cũ tự lấy 150, 14 (bỏ qua chỉ số cũ gửi lên) -> tổng 2.325.000', async () => {
    const res = await createInvoice({ contractId: contract.id, ...M2, electricOld: 999, electricNew: 230, waterOld: 999, waterNew: 17 });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    const invoice = res.body.data;
    assert.equal(invoice.reading.electricOld, 150);
    assert.equal(invoice.reading.waterOld, 14);
    assert.equal(invoice.reading.firstMonth, false);
    assert.deepEqual([invoice.electricAmount, invoice.waterAmount, invoice.totalAmount], [280000, 45000, 2325000]);
  });

  it('GET /contracts/active: có chỉ số và hóa đơn gần nhất, đơn giá để xem trước', async () => {
    const res = await api('GET', '/contracts/active', { token: tokens.ownerA });
    assert.equal(res.status, 200);
    const item = res.body.data.find((c) => c.id === contract.id);
    assert.deepEqual(item.latestReading, { ...M2, electricNew: 230, waterNew: 17 });
    assert.equal(item.latestInvoice.month, M2.month);
    assert.equal(item.latestInvoice.totalAmount, 2325000);
    assert.equal(item.property.electricPrice, 3500);
    assert.equal(item.property.serviceFeeTotal, 0);
    assert.equal(item.tenant.id, ids.tenantA);
  });

  it('tạo trùng tháng (409); lập tháng sớm hơn tháng đã có (409)', async () => {
    const dup = await createInvoice({ contractId: contract.id, ...M2, electricNew: 300, waterNew: 20 });
    assert.equal(dup.status, 409);
    assert.equal(dup.body.message, 'Tháng này đã có hóa đơn');
    const earlier = await createInvoice({ contractId: contract.id, ...monthFromNow(-3), electricOld: 1, electricNew: 2, waterOld: 1, waterNew: 2 });
    assert.equal(earlier.status, 409);
    assert.match(earlier.body.message, /theo thứ tự tháng/);
  });

  it('chủ trọ và người thuê của hợp đồng xem được chi tiết; người khác và không tồn tại 404', async () => {
    assert.equal((await api('GET', `/invoices/${first.id}`, { token: tokens.ownerA })).status, 200);
    const asTenant = await api('GET', `/invoices/${first.id}`, { token: tokens.tenantA });
    assert.equal(asTenant.status, 200);
    assert.equal(asTenant.body.data.totalAmount, 2235000);
    // UC-14: hóa đơn của người khác trả 404 (không lộ sự tồn tại)
    assert.equal((await api('GET', `/invoices/${first.id}`, { token: tokens.ownerB })).status, 404);
    assert.equal((await api('GET', `/invoices/${first.id}`, { token: tokens.tenantB })).status, 404);
    assert.equal((await api('GET', '/invoices/2147483000', { token: tokens.ownerA })).status, 404);
  });

  it('sửa hóa đơn mới nhất chưa thanh toán: tính lại; hóa đơn cũ hơn (409); đã thanh toán (409)', async () => {
    const latest = (await api('GET', '/contracts/active', { token: tokens.ownerA })).body.data.find((c) => c.id === contract.id).latestInvoice;
    const res = await updateInvoice(latest.id, { electricNew: 240, waterNew: 18 });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.deepEqual([res.body.data.electricAmount, res.body.data.waterAmount, res.body.data.totalAmount], [315000, 60000, 2375000]);
    assert.equal(res.body.data.reading.electricOld, 150);

    const older = await updateInvoice(first.id, { electricNew: 160, waterNew: 15 });
    assert.equal(older.status, 409);
    assert.equal(older.body.message, 'Chỉ sửa được hóa đơn mới nhất của hợp đồng');

    await prisma.invoice.update({ where: { id: latest.id }, data: { status: 'PAID', paidAt: new Date() } });
    const paid = await updateInvoice(latest.id, { electricNew: 250, waterNew: 19 });
    assert.equal(paid.status, 409);
    assert.equal(paid.body.message, 'Hóa đơn đã thanh toán, không sửa được');
    assert.equal(await prisma.invoice.count({ where: { id: latest.id, totalAmount: 2375000 } }), 1);
  });

  it('sửa chỉ số mới nhỏ hơn cũ (400); OWNER khác sửa (403)', async () => {
    const other = await createContract();
    const created = (await createInvoice({ contractId: other.id, ...M1, electricOld: 50, electricNew: 60, waterOld: 5, waterNew: 6 })).body.data;
    const bad = await updateInvoice(created.id, { electricNew: 40, waterNew: 6 });
    assert.equal(bad.status, 400);
    assert.ok(bad.body.errors.electricNew);
    assert.equal((await updateInvoice(created.id, { electricNew: 70, waterNew: 7 }, tokens.ownerB)).status, 403);
  });

  it('tháng đầu sửa được cả chỉ số cũ', async () => {
    const other = await createContract();
    const created = (await createInvoice({ contractId: other.id, ...M2, electricOld: 0, electricNew: 10, waterOld: 0, waterNew: 1 })).body.data;
    const res = await updateInvoice(created.id, { electricOld: 5, electricNew: 10, waterOld: 0, waterNew: 1 });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.reading.electricUsed, 5);
    assert.equal(res.body.data.electricAmount, 17500);
  });
});

describe('Giá và phí', () => {
  it('phí dịch vụ 100.000 + 20.000 -> otherFees 120.000, cộng vào tổng', async () => {
    const contract = await createContract({ propertyKey: 'withFees' });
    const res = await createInvoice({ contractId: contract.id, ...M1, electricOld: 100, electricNew: 150, waterOld: 10, waterNew: 14 });
    assert.equal(res.status, 201);
    assert.equal(res.body.data.otherFees, 120000);
    assert.equal(res.body.data.totalAmount, 2355000);
  });

  it('đổi giá phòng sau khi ký: hóa đơn vẫn theo giá hợp đồng', async () => {
    const contract = await createContract();
    await prisma.room.update({ where: { id: contract.roomId }, data: { price: 9999999 } });
    const res = await createInvoice({ contractId: contract.id, ...M1, electricOld: 0, electricNew: 0, waterOld: 0, waterNew: 0 });
    assert.equal(res.status, 201);
    assert.equal(res.body.data.roomAmount, 2000000);
    assert.equal(res.body.data.totalAmount, 2000000);
  });
});

describe('Dữ liệu sai và trạng thái', () => {
  const base = (contractId) => ({ contractId, ...M1, electricOld: 100, electricNew: 150, waterOld: 10, waterNew: 14 });
  const cases = [
    ['chỉ số điện mới nhỏ hơn cũ', { electricNew: 90 }, 'electricNew'],
    ['chỉ số nước mới nhỏ hơn cũ', { waterNew: 9 }, 'waterNew'],
    ['tháng đầu thiếu chỉ số cũ', { electricOld: undefined, waterOld: undefined }, 'electricOld'],
    ['tháng ngoài thời hạn hợp đồng', monthFromNow(-4), 'month'],
    ['tháng ở tương lai', monthFromNow(1), 'month'],
    ['tháng 13', { month: 13 }, 'month'],
    ['chỉ số âm', { electricNew: -1 }, 'electricNew'],
    ['chỉ số không phải số', { waterNew: 'abc' }, 'waterNew'],
    ['thiếu hợp đồng', { contractId: undefined }, 'contractId'],
  ];
  for (const [name, overrides, field] of cases) {
    it(`${name} (400, lỗi ở ${field}), không lưu gì`, async () => {
      const contract = await createContract();
      const res = await createInvoice({ ...base(contract.id), ...overrides });
      assert.equal(res.status, 400);
      assert.ok(res.body.errors[field], JSON.stringify(res.body));
      assert.equal(await prisma.meterReading.count({ where: { contractId: contract.id } }), 0);
      assert.equal(await prisma.invoice.count({ where: { contractId: contract.id } }), 0);
    });
  }

  it('hợp đồng đã kết thúc (409); không tồn tại (404); của chủ trọ khác (403); TENANT gọi (403)', async () => {
    const ended = await createContract({ status: 'TERMINATED' });
    const res = await createInvoice(base(ended.id));
    assert.equal(res.status, 409);
    assert.equal(res.body.message, 'Hợp đồng không còn hiệu lực');
    assert.equal((await createInvoice(base(2147483000))).status, 404);
    const contract = await createContract();
    assert.equal((await createInvoice(base(contract.id), tokens.ownerB)).status, 403);
    assert.equal((await createInvoice(base(contract.id), tokens.tenantA)).status, 403);
  });

  it('/contracts/active: chỉ hợp đồng ACTIVE của chính chủ trọ; TENANT (403)', async () => {
    const ended = await createContract({ status: 'TERMINATED' });
    const mine = (await api('GET', '/contracts/active', { token: tokens.ownerA })).body.data;
    assert.ok(mine.length > 0 && mine.every((c) => c.id !== ended.id));
    assert.deepEqual((await api('GET', '/contracts/active', { token: tokens.ownerB })).body.data, []);
    assert.equal((await api('GET', '/contracts/active', { token: tokens.tenantA })).status, 403);
  });
});

describe('Đồng thời và rollback', () => {
  it('gửi 2 lệnh cùng tháng cùng lúc: một 201, một 409; chỉ 1 chỉ số và 1 hóa đơn', async () => {
    const contract = await createContract();
    const body = { contractId: contract.id, ...M1, electricOld: 100, electricNew: 150, waterOld: 10, waterNew: 14 };
    const results = await Promise.all([createInvoice(body), createInvoice(body)]);
    assert.deepEqual(results.map((r) => r.status).sort(), [201, 409]);
    assert.equal(await prisma.meterReading.count({ where: { contractId: contract.id } }), 1);
    assert.equal(await prisma.invoice.count({ where: { contractId: contract.id } }), 1);
  });

  it('lỗi khi lưu hóa đơn giữa transaction: không còn chỉ số mồ côi', async () => {
    const contract = await createContract();
    const proto = Object.getPrototypeOf(invoiceRepository);
    const originalCreate = proto.create;
    proto.create = async () => {
      throw new Error('Giả lỗi khi lưu hóa đơn');
    };
    try {
      const res = await createInvoice({ contractId: contract.id, ...M1, electricOld: 100, electricNew: 150, waterOld: 10, waterNew: 14 });
      assert.equal(res.status, 500);
    } finally {
      proto.create = originalCreate;
    }
    assert.equal(await prisma.meterReading.count({ where: { contractId: contract.id } }), 0);
    assert.equal(await prisma.invoice.count({ where: { contractId: contract.id } }), 0);
    // Hết lỗi thì lập lại được bình thường
    const retry = await createInvoice({ contractId: contract.id, ...M1, electricOld: 100, electricNew: 150, waterOld: 10, waterNew: 14 });
    assert.equal(retry.status, 201);
  });
});
