// Test UC-03 Gửi yêu cầu thuê, UC-13 Theo dõi yêu cầu, danh sách chủ trọ nhận được và hủy yêu cầu:
// /api/rental-requests. Chạy: npm test (database kiểm thử riêng <tên>_test, tự xóa dữ liệu test sau khi chạy)
const assert = require('node:assert/strict');
const app = require('../src/app');
const prisma = require('../src/config/prisma');
const { todayInVietnam } = require('../src/services/RentalRequestService');

// Đuôi email riêng: các file test khác chạy song song và tự xóa dữ liệu của mình
const TEST_DOMAIN = '@rental.test.duchome.local';

let server;
let baseUrl;
const tokens = {};
const ids = {};
let roomSeq = 0;

// Ngày "YYYY-MM-DD" cách hôm nay (giờ Việt Nam) n ngày
function dayFromToday(n) {
  const [y, m, d] = todayInVietnam().split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
}

async function api(method, path, { token, json } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (json !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${baseUrl}/api${path}`, { method, headers, body: json === undefined ? undefined : JSON.stringify(json) });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

const send = (roomId, token = tokens.tenantA, extra = {}) =>
  api('POST', '/rental-requests', { token, json: { roomId, expectedMoveIn: dayFromToday(7), note: 'Tôi muốn xem phòng', ...extra } });
const mine = (query = '', token = tokens.tenantA) => api('GET', `/rental-requests/mine${query}`, { token });
const received = (query = '', token = tokens.ownerA) => api('GET', `/rental-requests/received${query}`, { token });

async function register(name, role) {
  const res = await api('POST', '/auth/register', {
    json: { fullName: `Người ${name}`, email: `${name}${Date.now()}${TEST_DOMAIN}`, password: 'matkhau123', phone: '0912345678', role },
  });
  return res.body.data;
}

// Phòng của chủ trọ (propertyKey: A hoặc B); postStatus null = không có tin
async function createRoom(propertyKey = 'A', { status = 'AVAILABLE', postStatus = 'APPROVED' } = {}) {
  roomSeq += 1;
  const room = await prisma.room.create({
    data: {
      propertyId: ids[`property${propertyKey}`],
      code: `RQ${roomSeq}`,
      area: 20,
      price: 2000000,
      deposit: 1000000,
      maxOccupants: 2,
      status,
      images: { create: [{ url: '/uploads/rooms/khong-co.png', sortOrder: 0 }] },
    },
  });
  if (postStatus) {
    await prisma.post.create({
      data: { roomId: room.id, title: `Tin ${room.code}`, status: postStatus, publishedAt: postStatus === 'APPROVED' ? new Date() : null },
    });
  }
  return room;
}

async function cleanUp() {
  const users = await prisma.user.findMany({ where: { email: { endsWith: TEST_DOMAIN } }, select: { id: true } });
  const userIds = users.map((u) => u.id);
  const roomIds = (await prisma.room.findMany({ where: { property: { ownerId: { in: userIds } } }, select: { id: true } })).map((r) => r.id);
  await prisma.contract.deleteMany({ where: { OR: [{ roomId: { in: roomIds } }, { tenantId: { in: userIds } }] } });
  await prisma.rentalRequest.deleteMany({ where: { OR: [{ roomId: { in: roomIds } }, { tenantId: { in: userIds } }] } });
  await prisma.post.deleteMany({ where: { roomId: { in: roomIds } } });
  await prisma.room.deleteMany({ where: { id: { in: roomIds } } });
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
  for (const key of ['A', 'B']) {
    const property = await prisma.property.create({
      data: {
        ownerId: ids[`owner${key}`],
        name: `Nhà ${key}`,
        address: '3 Trần Phú',
        province: 'Đà Nẵng',
        district: 'Hải Châu',
        ward: 'Thạch Thang',
        electricPrice: 3500,
        waterPrice: 15000,
      },
    });
    ids[`property${key}`] = property.id;
  }
});

afterAll(async () => {
  await cleanUp();
  server.close();
  await prisma.$disconnect();
});

describe('UC-03 Gửi yêu cầu thuê', () => {
  it('thành công: 201, trạng thái chờ, lưu đúng ngày và lời nhắn', async () => {
    const room = await createRoom();
    const res = await send(room.id, tokens.tenantA, { note: '  Tôi đi làm gần đây  ' });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    const data = res.body.data;
    assert.equal(data.status, 'PENDING');
    assert.equal(data.expectedMoveIn, dayFromToday(7));
    assert.equal(data.note, 'Tôi đi làm gần đây');
    assert.equal(data.room.id, room.id);
    assert.equal(data.room.coverImage, '/uploads/rooms/khong-co.png');
    assert.equal(data.contractId, null);
    const saved = await prisma.rentalRequest.findUnique({ where: { id: data.id } });
    assert.equal(saved.tenantId, ids.tenantA);
    assert.equal(saved.expectedMoveIn.toISOString().slice(0, 10), dayFromToday(7));
  });

  it('gửi lại cùng phòng khi đang chờ (409); người thuê khác vẫn gửi được', async () => {
    const room = await createRoom();
    assert.equal((await send(room.id)).status, 201);
    const again = await send(room.id);
    assert.equal(again.status, 409);
    assert.equal(again.body.message, 'Bạn đã gửi yêu cầu thuê phòng này, đang chờ chủ trọ phản hồi');
    assert.equal((await send(room.id, tokens.tenantB)).status, 201);
  });

  it('gửi cùng lúc 3 lệnh cho một phòng: đúng một 201, còn lại 409, DB chỉ có 1 yêu cầu', async () => {
    const room = await createRoom();
    const results = await Promise.all([send(room.id), send(room.id), send(room.id)]);
    assert.deepEqual(results.map((r) => r.status).sort(), [201, 409, 409]);
    assert.equal(await prisma.rentalRequest.count({ where: { roomId: room.id, tenantId: ids.tenantA } }), 1);
  });

  it('đã bị từ chối thì được gửi lại (201)', async () => {
    const room = await createRoom();
    const first = await send(room.id);
    await prisma.rentalRequest.update({ where: { id: first.body.data.id }, data: { status: 'REJECTED' } });
    assert.equal((await send(room.id)).status, 201);
  });

  it('phòng đã thuê (409)', async () => {
    const room = await createRoom('A', { status: 'RENTED' });
    const res = await send(room.id);
    assert.equal(res.status, 409);
    assert.equal(res.body.message, 'Phòng đã cho thuê, không thể gửi yêu cầu');
  });

  it('phòng không tồn tại, tin chờ duyệt, phòng chưa có tin, chủ trọ bị khóa (404)', async () => {
    assert.equal((await send(2147483000)).status, 404);
    assert.equal((await send((await createRoom('A', { postStatus: 'PENDING' })).id)).status, 404);
    assert.equal((await send((await createRoom('A', { postStatus: null })).id)).status, 404);
    const lockedRoom = await createRoom('B');
    await prisma.user.update({ where: { id: ids.ownerB }, data: { status: 'LOCKED' } });
    try {
      assert.equal((await send(lockedRoom.id)).status, 404);
    } finally {
      await prisma.user.update({ where: { id: ids.ownerB }, data: { status: 'ACTIVE' } });
    }
  });

  it('OWNER (kể cả chủ của phòng) gửi (403); không có token (401)', async () => {
    const room = await createRoom();
    assert.equal((await send(room.id, tokens.ownerA)).status, 403);
    assert.equal((await send(room.id, tokens.ownerB)).status, 403);
    assert.equal((await api('POST', '/rental-requests', { json: { roomId: room.id } })).status, 401);
  });

  it('hôm nay được chấp nhận (201)', async () => {
    const room = await createRoom();
    assert.equal((await send(room.id, tokens.tenantA, { expectedMoveIn: dayFromToday(0) })).status, 201);
  });

  const invalidCases = [
    ['ngày trong quá khứ', { expectedMoveIn: () => dayFromToday(-1) }, 'expectedMoveIn'],
    ['quá 1 năm', { expectedMoveIn: () => dayFromToday(400) }, 'expectedMoveIn'],
    ['thiếu ngày', { expectedMoveIn: () => '' }, 'expectedMoveIn'],
    ['sai định dạng ngày', { expectedMoveIn: () => '15/12/2026' }, 'expectedMoveIn'],
    ['ngày không có thật', { expectedMoveIn: () => '2026-02-30' }, 'expectedMoveIn'],
    ['lời nhắn quá 191 ký tự', { note: () => 'a'.repeat(192) }, 'note'],
    ['phòng không phải số', { roomId: () => 'abc' }, 'roomId'],
  ];
  for (const [name, overrides, field] of invalidCases) {
    it(`${name} (400, lỗi ở ${field})`, async () => {
      const room = await createRoom();
      const extra = Object.fromEntries(Object.entries(overrides).map(([key, make]) => [key, make()]));
      const res = await send(extra.roomId ?? room.id, tokens.tenantA, extra);
      assert.equal(res.status, 400);
      assert.ok(res.body.errors[field], JSON.stringify(res.body));
      assert.equal(await prisma.rentalRequest.count({ where: { roomId: room.id } }), 0);
    });
  }
});

describe('UC-13 Yêu cầu của tôi', () => {
  it('chỉ thấy yêu cầu của mình, mới nhất trước, lọc theo phòng và trạng thái', async () => {
    const room1 = await createRoom();
    const room2 = await createRoom();
    const a1 = (await send(room1.id)).body.data;
    const a2 = (await send(room2.id)).body.data;
    const b1 = (await send(room1.id, tokens.tenantB)).body.data;

    const all = (await mine('?limit=50')).body.data.items;
    const myIds = all.map((r) => r.id);
    assert.ok(myIds.indexOf(a2.id) < myIds.indexOf(a1.id));
    assert.ok(!myIds.includes(b1.id));

    const byRoom = (await mine(`?roomId=${room1.id}&status=PENDING`)).body.data;
    assert.deepEqual(byRoom.items.map((r) => r.id), [a1.id]);
    assert.equal(byRoom.pagination.total, 1);
  });

  it('yêu cầu đã duyệt có phản hồi của chủ trọ và id hợp đồng', async () => {
    const room = await createRoom();
    const request = (await send(room.id)).body.data;
    await prisma.rentalRequest.update({
      where: { id: request.id },
      data: { status: 'APPROVED', ownerReply: 'Mời bạn qua ký hợp đồng', respondedAt: new Date() },
    });
    const contract = await prisma.contract.create({
      data: {
        code: `HD-RQ-${room.id}-${Date.now()}`,
        roomId: room.id,
        tenantId: ids.tenantA,
        ownerId: ids.ownerA,
        startDate: new Date('2026-12-01'),
        endDate: new Date('2027-11-30'),
        price: 2000000,
        deposit: 1000000,
      },
    });
    const item = (await mine('?status=APPROVED&limit=50')).body.data.items.find((r) => r.id === request.id);
    assert.equal(item.ownerReply, 'Mời bạn qua ký hợp đồng');
    assert.ok(item.respondedAt);
    assert.equal(item.contractId, contract.id);
  });

  it('phân trang và tham số sai (400); OWNER gọi /mine (403)', async () => {
    const page = (await mine('?limit=2')).body.data;
    assert.equal(page.items.length, 2);
    assert.equal(page.pagination.limit, 2);
    assert.equal(page.pagination.totalPages, Math.ceil(page.pagination.total / 2));
    assert.equal((await mine('?limit=100')).body.data.pagination.limit, 50);
    for (const query of ['?status=XYZ', '?page=0', '?roomId=abc']) assert.equal((await mine(query)).status, 400);
    assert.equal((await mine('', tokens.ownerA)).status, 403);
  });
});

describe('Yêu cầu chủ trọ nhận được', () => {
  it('OWNER chỉ thấy yêu cầu vào phòng của mình, kèm liên hệ người thuê (không có mật khẩu)', async () => {
    const roomA = await createRoom('A');
    const roomB = await createRoom('B');
    const toA = (await send(roomA.id, tokens.tenantB)).body.data;
    const toB = (await send(roomB.id, tokens.tenantB)).body.data;

    const res = await received('?limit=50');
    assert.equal(res.status, 200);
    const items = res.body.data.items;
    assert.ok(items.some((r) => r.id === toA.id));
    assert.ok(!items.some((r) => r.id === toB.id));
    assert.ok(items.every((r) => r.room.property.id === ids.propertyA));
    const item = items.find((r) => r.id === toA.id);
    // Hồ sơ cá nhân hóa (giới tính, tuổi, nghề nghiệp...) chưa điền thì trống; xem tests/profilePersonalization.test.js
    assert.deepEqual(item.tenant, {
      id: ids.tenantB,
      fullName: 'Người tenantB',
      phone: '0912345678',
      email: item.tenant.email,
      gender: null,
      age: null,
      bio: null,
      occupation: null,
      habits: [],
    });
    assert.equal(JSON.stringify(res.body).includes('password'), false);

    const ofB = (await received('?limit=50', tokens.ownerB)).body.data.items;
    assert.ok(ofB.some((r) => r.id === toB.id));
    assert.ok(!ofB.some((r) => r.id === toA.id));
  });

  it('lọc trạng thái; tham số sai (400); TENANT gọi /received (403)', async () => {
    const pending = (await received('?status=PENDING&limit=50')).body.data.items;
    assert.ok(pending.length > 0 && pending.every((r) => r.status === 'PENDING'));
    assert.equal((await received('?status=XYZ')).status, 400);
    assert.equal((await received('', tokens.tenantA)).status, 403);
  });
});

describe('Hủy yêu cầu', () => {
  it('hủy yêu cầu đang chờ: 200, bản ghi bị xóa, gửi lại được', async () => {
    const room = await createRoom();
    const request = (await send(room.id)).body.data;
    const res = await api('DELETE', `/rental-requests/${request.id}`, { token: tokens.tenantA });
    assert.equal(res.status, 200);
    assert.equal(await prisma.rentalRequest.findUnique({ where: { id: request.id } }), null);
    assert.equal((await send(room.id)).status, 201);
  });

  it('yêu cầu đã duyệt hoặc bị từ chối (409); của người khác (403); không tồn tại (404); OWNER (403)', async () => {
    const room = await createRoom();
    const request = (await send(room.id)).body.data;
    const del = (token = tokens.tenantA, id = request.id) => api('DELETE', `/rental-requests/${id}`, { token });

    assert.equal((await del(tokens.tenantB)).status, 403);
    assert.equal((await del(tokens.ownerA)).status, 403);
    assert.equal((await del(tokens.tenantA, 2147483000)).status, 404);
    assert.equal((await del(tokens.tenantA, 'abc')).status, 404);

    for (const status of ['APPROVED', 'REJECTED']) {
      await prisma.rentalRequest.update({ where: { id: request.id }, data: { status } });
      const res = await del();
      assert.equal(res.status, 409);
      assert.equal(res.body.message, 'Chỉ hủy được yêu cầu đang chờ chủ trọ phản hồi');
    }
    assert.ok(await prisma.rentalRequest.findUnique({ where: { id: request.id } }));
  });
});
