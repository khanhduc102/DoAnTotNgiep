// Test UC-20 Phòng của tôi (GET /api/rooms/mine): chủ trọ biết mình có bao nhiêu phòng,
// phòng nào còn trống, phòng nào đã có người thuê (kèm hợp đồng), tin đăng của từng phòng.
// Chạy: npm test (database kiểm thử riêng <tên>_test, tự xóa dữ liệu test sau khi chạy)
const assert = require('node:assert/strict');
const app = require('../src/app');
const prisma = require('../src/config/prisma');

// Đuôi email riêng: các file test khác tự xóa dữ liệu của mình
const TEST_DOMAIN = '@myrooms.test.duchome.local';

let server;
let baseUrl;
const tokens = {};
const ids = {};

async function api(method, path, { token } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}/api${path}`, { method, headers });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

async function register(name, role) {
  const res = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fullName: `Người ${name}`, email: `${name}${Date.now()}${TEST_DOMAIN}`, password: 'matkhau123', phone: '0912345678', role }),
  });
  return JSON.parse(await res.text()).data;
}

const property = (ownerId, name) =>
  prisma.property.create({
    data: { ownerId, name, address: '1 Đường Thử', province: 'Thành phố Đà Nẵng', ward: 'Phường Hải Châu', electricPrice: 3500, waterPrice: 15000 },
  });

async function room(propertyId, code, { status = 'AVAILABLE', posts = [] } = {}) {
  const created = await prisma.room.create({ data: { propertyId, code, area: 20, price: 2000000, deposit: 2000000, maxOccupants: 2, status } });
  for (const [index, post] of posts.entries()) {
    await prisma.post.create({
      data: {
        roomId: created.id,
        title: `Tin ${code} số ${index + 1}`,
        status: post,
        publishedAt: post === 'APPROVED' ? new Date() : null,
        // Tin sau tạo sau: tin mới nhất là phần tử cuối
        createdAt: new Date(Date.UTC(2026, 0, index + 1)),
      },
    });
  }
  return created;
}

async function cleanUp() {
  const users = await prisma.user.findMany({ where: { email: { endsWith: TEST_DOMAIN } }, select: { id: true } });
  const userIds = users.map((u) => u.id);
  const roomWhere = { property: { ownerId: { in: userIds } } };
  await prisma.contract.deleteMany({ where: { ownerId: { in: userIds } } });
  await prisma.post.deleteMany({ where: { room: roomWhere } });
  await prisma.roomImage.deleteMany({ where: { room: roomWhere } });
  await prisma.room.deleteMany({ where: roomWhere });
  await prisma.property.deleteMany({ where: { ownerId: { in: userIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
}

beforeAll(async () => {
  await cleanUp();
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  baseUrl = `http://localhost:${server.address().port}`;
  for (const [name, role] of [['ownerA', 'OWNER'], ['ownerB', 'OWNER'], ['tenant', 'TENANT']]) {
    const account = await register(name, role);
    tokens[name] = account.token;
    ids[name] = account.user.id;
  }

  const hoaSen = await property(ids.ownerA, 'Nhà Hoa Sen');
  const bienXanh = await property(ids.ownerA, 'Căn hộ Biển Xanh');
  // HS-01: còn trống, tin đã duyệt -> đang hiện trên trang tìm phòng
  const hs1 = await room(hoaSen.id, 'HS-01', { posts: ['APPROVED'] });
  await prisma.roomImage.create({ data: { roomId: hs1.id, url: '/uploads/rooms/bia.png', sortOrder: 0 } });
  // HS-02: còn trống, tin cũ bị từ chối rồi gửi tin mới đang chờ duyệt -> lấy tin mới nhất (chờ duyệt)
  await room(hoaSen.id, 'HS-02', { posts: ['REJECTED', 'PENDING'] });
  // HS-03: còn trống, chưa có tin
  await room(hoaSen.id, 'HS-03');
  // BX-01: đã thuê, có hợp đồng hiệu lực; một hợp đồng cũ đã kết thúc không được lấy
  const bx1 = await room(bienXanh.id, 'BX-01', { status: 'RENTED', posts: ['APPROVED'] });
  await prisma.contract.create({
    data: {
      code: `HD-MYROOMS-OLD-${Date.now()}`,
      roomId: bx1.id,
      tenantId: ids.tenant,
      ownerId: ids.ownerA,
      startDate: new Date('2025-01-01'),
      endDate: new Date('2025-12-31'),
      price: 1800000,
      deposit: 1800000,
      status: 'TERMINATED',
    },
  });
  const active = await prisma.contract.create({
    data: {
      code: `HD-MYROOMS-${Date.now()}`,
      roomId: bx1.id,
      tenantId: ids.tenant,
      ownerId: ids.ownerA,
      startDate: new Date('2026-01-01'),
      endDate: new Date('2026-12-31'),
      price: 2000000,
      deposit: 2000000,
    },
  });
  ids.activeContract = active.id;
  // Phòng của chủ trọ khác: không được lẫn vào
  const other = await property(ids.ownerB, 'Nhà của B');
  await room(other.id, 'B-01', { posts: ['APPROVED'] });
});

afterAll(async () => {
  await cleanUp();
  server.close();
  await prisma.$disconnect();
});

describe('UC-20 Phòng của tôi: GET /api/rooms/mine', () => {
  it('đếm tổng, còn trống, đã thuê, còn trống mà chưa hiện trên trang tìm phòng', async () => {
    const res = await api('GET', '/rooms/mine', { token: tokens.ownerA });
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.data.summary, { total: 4, available: 3, rented: 1, unlisted: 2 });
    const codes = res.body.data.items.map((item) => item.code).sort();
    assert.deepEqual(codes, ['BX-01', 'HS-01', 'HS-02', 'HS-03']);
  });

  it('mỗi phòng có nhà trọ, ảnh bìa, tin mới nhất, hợp đồng hiệu lực và người thuê', async () => {
    const { items } = (await api('GET', '/rooms/mine', { token: tokens.ownerA })).body.data;
    const byCode = Object.fromEntries(items.map((item) => [item.code, item]));

    assert.equal(byCode['HS-01'].property.name, 'Nhà Hoa Sen');
    assert.equal(byCode['HS-01'].coverImage, '/uploads/rooms/bia.png');
    assert.equal(byCode['HS-01'].post.status, 'APPROVED');
    assert.equal(byCode['HS-01'].listed, true);
    assert.equal(byCode['HS-01'].contract, null);

    assert.equal(byCode['HS-02'].post.status, 'PENDING');
    assert.equal(byCode['HS-02'].listed, false);
    assert.equal(byCode['HS-03'].post, null);
    assert.equal(byCode['HS-03'].coverImage, null);

    const rented = byCode['BX-01'];
    assert.equal(rented.status, 'RENTED');
    assert.equal(rented.listed, false);
    assert.equal(rented.contract.id, ids.activeContract);
    assert.deepEqual(rented.contract.tenant, { fullName: 'Người tenant', phone: '0912345678' });
    assert.equal(rented.contract.endDate.slice(0, 10), '2026-12-31');
    // Không lộ email người thuê
    assert.equal(rented.contract.tenant.email, undefined);
  });

  it('chủ trọ khác chỉ thấy phòng của mình; TENANT (403); chưa đăng nhập (401)', async () => {
    const other = await api('GET', '/rooms/mine', { token: tokens.ownerB });
    assert.deepEqual(other.body.data.items.map((item) => item.code), ['B-01']);

    assert.equal((await api('GET', '/rooms/mine', { token: tokens.tenant })).status, 403);
    assert.equal((await api('GET', '/rooms/mine')).status, 401);
  });
});
