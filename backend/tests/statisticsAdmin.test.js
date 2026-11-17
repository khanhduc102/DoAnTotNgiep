// Test UC-09 Thống kê (phần Admin): GET /api/statistics/admin?from=&to=, số liệu toàn hệ thống.
// Database dùng chung với dữ liệu seed nên test lấy báo cáo TRƯỚC khi thêm dữ liệu biết trước, rồi so phần CHÊNH LỆCH
// với số tính tay; số hiện tại còn được so với COUNT trực tiếp trong database.
// Chạy: npm test (database kiểm thử riêng <tên>_test, tự xóa dữ liệu test sau khi chạy)
const assert = require('node:assert/strict');
const app = require('../src/app');
const prisma = require('../src/config/prisma');
const statisticsService = require('../src/services/StatisticsService');
const { currentMonthKey, addMonths } = require('../src/utils/dates');

// Đuôi email riêng: các file test khác tự xóa dữ liệu của mình
const TEST_DOMAIN = '@statsadmin.test.duchome.local';
const RANGE = '?from=2025-01&to=2025-03';

let server;
let baseUrl;
const tokens = {};
const ids = {};
let before_;
let after_;
let seq = 0;

async function api(method, path, { token } = {}) {
  const headers = token ? { Authorization: `Bearer ${token}` } : {};
  const res = await fetch(`${baseUrl}/api${path}`, { method, headers });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}
const report = (query = RANGE, token = tokens.admin) => api('GET', `/statistics/admin${query}`, { token });
// Thời điểm theo giờ Việt Nam, vd vn('2025-02-01T00:00') = 00:00 ngày 01/02 giờ VN (= 17:00 31/01 UTC)
const vn = (text) => new Date(`${text}:00+07:00`);

async function register(name, role) {
  const created = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fullName: `Người ${name}`, email: `${name}${Date.now()}${TEST_DOMAIN}`, password: 'matkhau123', phone: '0912345678', role }),
  });
  return JSON.parse(await created.text()).data;
}

// Tài khoản chèn thẳng vào DB để đặt được ngày đăng ký (không đăng nhập nên mật khẩu chỉ là chuỗi giữ chỗ)
function createUser(name, role, status, createdAt) {
  return prisma.user.create({
    data: { email: `${name}${Date.now()}${TEST_DOMAIN}`, phone: '0912345678', password: 'x', fullName: `Người ${name}`, role, status, createdAt },
  });
}

async function createRoom(status) {
  seq += 1;
  return prisma.room.create({
    data: { propertyId: ids.property, code: `SA${seq}`, area: 20, price: 2000000, deposit: 0, maxOccupants: 2, status },
  });
}

async function createContract(room, tenant, status) {
  seq += 1;
  return prisma.contract.create({
    data: {
      code: `HD-SATEST-${seq}-${Date.now()}`,
      roomId: room.id,
      tenantId: tenant.id,
      ownerId: ids.O1,
      startDate: new Date('2025-01-01'),
      endDate: new Date('2026-01-01'),
      price: 2000000,
      deposit: 0,
      status,
      terminatedAt: status === 'TERMINATED' ? vn('2025-06-01T00:00') : null,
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

async function cleanUp() {
  const users = await prisma.user.findMany({ where: { email: { endsWith: TEST_DOMAIN } }, select: { id: true } });
  const userIds = users.map((u) => u.id);
  const contractIds = (await prisma.contract.findMany({ where: { ownerId: { in: userIds } }, select: { id: true } })).map((c) => c.id);
  await prisma.invoice.deleteMany({ where: { contractId: { in: contractIds } } });
  await prisma.contract.deleteMany({ where: { id: { in: contractIds } } });
  await prisma.post.deleteMany({ where: { room: { property: { ownerId: { in: userIds } } } } });
  await prisma.room.deleteMany({ where: { property: { ownerId: { in: userIds } } } });
  await prisma.property.deleteMany({ where: { ownerId: { in: userIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
}

// Chênh lệch sau - trước của từng khóa số (cùng cấu trúc object)
function diff(afterObj, beforeObj) {
  return Object.fromEntries(Object.keys(afterObj).map((key) => [key, afterObj[key] - beforeObj[key]]));
}
// Chênh lệch theo từng tháng của một mảng monthly, chỉ lấy các field cần so
function diffMonthly(afterRows, beforeRows, fields) {
  return afterRows.map((row, index) => ({
    month: row.month,
    ...Object.fromEntries(fields.map((field) => [field, row[field] - beforeRows[index][field]])),
  }));
}

beforeAll(async () => {
  await cleanUp();
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  baseUrl = `http://localhost:${server.address().port}`;
  // Tài khoản đăng ký qua API để kiểm tra phân quyền (tạo trước khi lấy số liệu gốc nên không ảnh hưởng phần chênh lệch)
  for (const [name, role] of [['apiOwner', 'OWNER'], ['apiTenant', 'TENANT']]) {
    tokens[name] = (await register(name, role)).token;
  }
  const admin = await fetch(`${baseUrl}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: process.env.SEED_ADMIN_EMAIL, password: process.env.SEED_ADMIN_PASSWORD }),
  });
  tokens.admin = JSON.parse(await admin.text()).data.token;

  // Số liệu gốc trước khi thêm dữ liệu biết trước
  before_ = (await report()).body.data;

  // 3 tài khoản: ngày đăng ký sát ranh giới tháng theo giờ Việt Nam
  const t1 = await createUser('T1', 'TENANT', 'ACTIVE', vn('2025-01-10T09:00'));
  const t2 = await createUser('T2', 'TENANT', 'LOCKED', vn('2025-02-01T00:00')); // UTC vẫn là 31/01 -> phải tính tháng 02
  const o1 = await createUser('O1', 'OWNER', 'ACTIVE', vn('2025-03-31T23:59')); // UTC đã là 31/03 16:59 -> tháng 03
  ids.O1 = o1.id;
  const property = await prisma.property.create({
    data: { ownerId: o1.id, name: 'Nhà O1', address: '1 Test', province: 'Đà Nẵng', district: 'Hải Châu', ward: 'Hải Châu 1', electricPrice: 3500, waterPrice: 15000 },
  });
  ids.property = property.id;

  // 3 tin đăng, mỗi trạng thái một tin
  const r1 = await createRoom('RENTED');
  const r2 = await createRoom('AVAILABLE');
  for (const [room, status] of [[r1, 'PENDING'], [r2, 'APPROVED'], [r2, 'REJECTED']]) {
    await prisma.post.create({ data: { roomId: room.id, title: `Tin ${status}`, status } });
  }

  // 2 hợp đồng (1 hiệu lực, 1 đã kết thúc), 4 hóa đơn
  const c1 = await createContract(r1, t1, 'ACTIVE');
  const c2 = await createContract(r2, t2, 'TERMINATED');
  await createInvoice(c1, 1, 2025, [2000000, 100000, 30000, 50000], vn('2025-02-15T10:00')); // I1: 2.180.000, trả tháng 02
  await createInvoice(c2, 2, 2025, [1500000, 70000, 15000, 0], vn('2025-03-01T00:00')); // I2: 1.585.000, trả đúng 00:00 01/03 giờ VN
  await createInvoice(c1, 2, 2025, [2000000, 90000, 20000, 0]); // I3: chưa trả -> không tính
  await createInvoice(c1, 3, 2025, [2000000, 0, 0, 0], vn('2025-04-01T00:00')); // I4: trả tháng 04, ngoài khoảng

  after_ = (await report()).body.data;
});

afterAll(async () => {
  await cleanUp();
  await new Promise((resolve) => server.close(resolve));
  await prisma.$disconnect();
});

describe('GET /api/statistics/admin - phân quyền', () => {
  it('chưa đăng nhập -> 401', async () => {
    assert.equal((await report(RANGE, null)).status, 401);
  });

  it('OWNER -> 403', async () => {
    assert.equal((await report(RANGE, tokens.apiOwner)).status, 403);
  });

  it('TENANT -> 403', async () => {
    assert.equal((await report(RANGE, tokens.apiTenant)).status, 403);
  });
});

describe('GET /api/statistics/admin - khoảng thời gian', () => {
  it('bỏ trống from/to -> 6 tháng gần nhất', async () => {
    const res = await report('');
    assert.equal(res.status, 200);
    const to = currentMonthKey();
    assert.deepEqual(res.body.data.range, { from: addMonths(to, -5), to, months: 6 });
    assert.equal(res.body.data.users.newByMonth.length, 6);
    assert.equal(res.body.data.transactionValue.monthly.length, 6);
  });

  it('thiếu một đầu, sai định dạng, from sau to, quá 24 tháng -> 400', async () => {
    const cases = [
      ['?from=2025-01', 'to'],
      ['?from=2025-13&to=2025-03', 'from'],
      ['?from=abc&to=2025-03', 'from'],
      ['?from=2025-05&to=2025-03', 'to'],
      ['?from=2023-01&to=2025-01', 'to'],
    ];
    for (const [query, field] of cases) {
      const res = await report(query);
      assert.equal(res.status, 400, query);
      assert.ok(res.body.errors[field], `${query} phải báo lỗi ở ${field}`);
    }
  });
});

describe('GET /api/statistics/admin - số liệu khớp tay', () => {
  it('khoảng tháng trả về đúng', () => {
    assert.deepEqual(after_.range, { from: '2025-01', to: '2025-03', months: 3 });
  });

  it('người dùng: +2 TENANT, +1 OWNER; +2 ACTIVE, +1 LOCKED', () => {
    assert.deepEqual(diff(after_.users.byRole, before_.users.byRole), { TENANT: 2, OWNER: 1, ADMIN: 0 });
    assert.deepEqual(diff(after_.users.byStatus, before_.users.byStatus), { ACTIVE: 2, LOCKED: 1 });
    assert.equal(after_.users.total - before_.users.total, 3);
  });

  it('tài khoản mới theo tháng giờ Việt Nam (ranh giới đầu/cuối tháng)', () => {
    assert.deepEqual(diffMonthly(after_.users.newByMonth, before_.users.newByMonth, ['total', 'TENANT', 'OWNER', 'ADMIN']), [
      { month: '2025-01', total: 1, TENANT: 1, OWNER: 0, ADMIN: 0 },
      { month: '2025-02', total: 1, TENANT: 1, OWNER: 0, ADMIN: 0 },
      { month: '2025-03', total: 1, TENANT: 0, OWNER: 1, ADMIN: 0 },
    ]);
  });

  it('tin đăng: +1 mỗi trạng thái, chờ duyệt +1', () => {
    assert.deepEqual(diff(after_.posts.byStatus, before_.posts.byStatus), { PENDING: 1, APPROVED: 1, REJECTED: 1 });
    assert.equal(after_.posts.total - before_.posts.total, 3);
    assert.equal(after_.posts.pending - before_.posts.pending, 1);
    assert.equal(after_.posts.pending, after_.posts.byStatus.PENDING);
  });

  it('tổng giá trị giao dịch: chỉ hóa đơn đã trả trong khoảng, theo tháng nhận tiền', () => {
    const tv = after_.transactionValue;
    const base = before_.transactionValue;
    assert.equal(tv.total - base.total, 3765000);
    assert.equal(tv.invoiceCount - base.invoiceCount, 2);
    assert.deepEqual(diff(tv.breakdown, base.breakdown), { roomAmount: 3500000, electricAmount: 170000, waterAmount: 45000, otherFees: 50000 });
    assert.deepEqual(diffMonthly(tv.monthly, base.monthly, ['total', 'invoiceCount']), [
      { month: '2025-01', total: 0, invoiceCount: 0 },
      { month: '2025-02', total: 2180000, invoiceCount: 1 },
      { month: '2025-03', total: 1585000, invoiceCount: 1 },
    ]);
    // Tổng = cộng các tháng; phân rã cộng lại = tổng
    assert.equal(tv.monthly.reduce((sum, row) => sum + row.total, 0), tv.total);
    const { roomAmount, electricAmount, waterAmount, otherFees } = tv.breakdown;
    assert.equal(roomAmount + electricAmount + waterAmount + otherFees, tv.total);
  });

  it('hợp đồng: +1 hiệu lực, +1 đã kết thúc', () => {
    assert.deepEqual(diff(after_.contracts, before_.contracts), { active: 1, terminated: 1 });
  });

  it('số hiện tại khớp COUNT trực tiếp trong database', async () => {
    const [users, locked, owners, posts, pendingPosts, activeContracts, terminatedContracts] = await Promise.all([
      prisma.user.count(),
      prisma.user.count({ where: { status: 'LOCKED' } }),
      prisma.user.count({ where: { role: 'OWNER' } }),
      prisma.post.count(),
      prisma.post.count({ where: { status: 'PENDING' } }),
      prisma.contract.count({ where: { status: 'ACTIVE' } }),
      prisma.contract.count({ where: { status: 'TERMINATED' } }),
    ]);
    assert.equal(after_.users.total, users);
    assert.equal(after_.users.byStatus.LOCKED, locked);
    assert.equal(after_.users.byRole.OWNER, owners);
    assert.equal(after_.posts.total, posts);
    assert.equal(after_.posts.pending, pendingPosts);
    assert.deepEqual(after_.contracts, { active: activeContracts, terminated: terminatedContracts });
  });

  it('tổng giá trị giao dịch khớp SUM trực tiếp trong database', async () => {
    const sum = await prisma.invoice.aggregate({
      where: { status: 'PAID', paidAt: { gte: vn('2025-01-01T00:00'), lt: vn('2025-04-01T00:00') } },
      _sum: { totalAmount: true },
      _count: { _all: true },
    });
    assert.equal(after_.transactionValue.total, sum._sum.totalAmount ?? 0);
    assert.equal(after_.transactionValue.invoiceCount, sum._count._all);
  });

  it('thống kê chủ trọ (dùng chung sumInvoices) vẫn chỉ tính hóa đơn của chủ trọ đó', async () => {
    const owner = await statisticsService.generate(ids.O1, { from: '2025-01', to: '2025-03' });
    assert.equal(owner.revenue.total, 3765000);
    assert.equal(owner.revenue.invoiceCount, 2);
    assert.equal(owner.debt.total, 2110000);
    assert.equal(owner.occupancy.rate, 50);
  });
});
