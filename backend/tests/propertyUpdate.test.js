// Test UC-19 Sửa thông tin nhà trọ (PUT /api/properties/:id) và chuyển phòng sang nhà trọ khác (PUT /api/rooms/:id).
// Chạy: npm test (database kiểm thử riêng <tên>_test, tự xóa dữ liệu test sau khi chạy)
const assert = require('node:assert/strict');
const app = require('../src/app');
const prisma = require('../src/config/prisma');

// Đuôi email riêng: các file test khác tự xóa dữ liệu của mình
const TEST_DOMAIN = '@property.test.duchome.local';

let server;
let baseUrl;
const tokens = {};
const ids = {};
let seq = 0;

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

const PROPERTY = {
  name: 'Nhà trọ Hoa Sen',
  address: '8 Lê Lợi',
  province: 'Thành phố Đà Nẵng',
  ward: 'Phường Hải Châu',
  electricPrice: 3500,
  waterPrice: 15000,
  serviceFees: [{ name: 'Internet', price: 100000, unit: 'tháng' }],
};

async function createProperty(owner = 'ownerA', overrides = {}) {
  const res = await api('POST', '/properties', { token: tokens[owner], json: { ...PROPERTY, ...overrides } });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.data;
}

// Phòng có tin đã duyệt (tạo thẳng bằng Prisma cho nhanh)
async function roomWithApprovedPost(propertyId, code) {
  seq += 1;
  const room = await prisma.room.create({
    data: { propertyId, code: code ?? `P${seq}`, area: 20, price: 2000000, deposit: 2000000, maxOccupants: 2 },
  });
  const post = await prisma.post.create({
    data: { roomId: room.id, title: `Phòng ${room.code} test sửa nhà trọ`, status: 'APPROVED', publishedAt: new Date() },
  });
  return { room, post };
}

const roomBody = (room, extra = {}) => ({
  code: room.code,
  area: room.area,
  price: room.price,
  deposit: room.deposit,
  maxOccupants: room.maxOccupants,
  amenityIds: [],
  ...extra,
});

const postStatus = async (postId) => (await prisma.post.findUnique({ where: { id: postId } })).status;

async function cleanUp() {
  const users = await prisma.user.findMany({ where: { email: { endsWith: TEST_DOMAIN } }, select: { id: true } });
  const userIds = users.map((u) => u.id);
  const roomWhere = { property: { ownerId: { in: userIds } } };
  await prisma.contract.deleteMany({ where: { ownerId: { in: userIds } } });
  await prisma.post.deleteMany({ where: { room: roomWhere } });
  await prisma.room.deleteMany({ where: roomWhere });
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
  for (const [name, role] of [['ownerA', 'OWNER'], ['ownerB', 'OWNER'], ['tenant', 'TENANT']]) {
    const account = await register(name, role);
    tokens[name] = account.token;
    ids[name] = account.user.id;
  }
});

afterAll(async () => {
  await cleanUp();
  server.close();
  await prisma.$disconnect();
});

describe('UC-19 Sửa thông tin nhà trọ: PUT /api/properties/:id', () => {
  it('sửa tên, giá điện nước, thay phí dịch vụ: 200; không đổi địa chỉ thì tin đã duyệt giữ nguyên', async () => {
    const property = await createProperty();
    const { post } = await roomWithApprovedPost(property.id);
    const res = await api('PUT', `/properties/${property.id}`, {
      token: tokens.ownerA,
      json: {
        ...PROPERTY,
        name: 'Nhà trọ Hoa Sen 2',
        electricPrice: 3800,
        serviceFees: [
          { name: 'Rác', price: 30000, unit: 'tháng' },
          { name: 'Gửi xe', price: 100000, unit: 'xe/tháng' },
        ],
      },
    });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.data.name, 'Nhà trọ Hoa Sen 2');
    assert.equal(res.body.data.electricPrice, 3800);
    assert.deepEqual(res.body.data.serviceFees.map((fee) => fee.name), ['Rác', 'Gửi xe']);
    assert.equal(res.body.data.resubmittedPosts, 0);
    assert.equal(await prisma.serviceFee.count({ where: { propertyId: property.id } }), 2);
    assert.equal(await postStatus(post.id), 'APPROVED');
  });

  it('đổi địa chỉ: tin đã duyệt của mọi phòng trong nhà trọ về chờ duyệt, báo số tin', async () => {
    const property = await createProperty();
    const first = await roomWithApprovedPost(property.id);
    const second = await roomWithApprovedPost(property.id);
    const res = await api('PUT', `/properties/${property.id}`, {
      token: tokens.ownerA,
      json: { ...PROPERTY, address: '25 Võ Nguyên Giáp', ward: 'Phường Sơn Trà' },
    });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.data.ward, 'Phường Sơn Trà');
    assert.equal(res.body.data.resubmittedPosts, 2);
    assert.match(res.body.message, /2 tin đăng đã chuyển về chờ duyệt/);
    assert.equal(await postStatus(first.post.id), 'PENDING');
    assert.equal(await postStatus(second.post.id), 'PENDING');
  });

  it('đang có hợp đồng hiệu lực: không đổi được địa chỉ (409), vẫn đổi được giá điện nước (200)', async () => {
    const property = await createProperty();
    const { room } = await roomWithApprovedPost(property.id);
    await prisma.contract.create({
      data: {
        code: `HD-PROPTEST-${Date.now()}`,
        roomId: room.id,
        tenantId: ids.tenant,
        ownerId: ids.ownerA,
        startDate: new Date('2026-01-01'),
        endDate: new Date('2027-01-01'),
        price: 2000000,
        deposit: 2000000,
      },
    });
    const moved = await api('PUT', `/properties/${property.id}`, { token: tokens.ownerA, json: { ...PROPERTY, province: 'Tỉnh Quảng Ngãi', ward: 'Phường Cẩm Thành' } });
    assert.equal(moved.status, 409);
    assert.equal((await prisma.property.findUnique({ where: { id: property.id } })).province, 'Thành phố Đà Nẵng');

    const price = await api('PUT', `/properties/${property.id}`, { token: tokens.ownerA, json: { ...PROPERTY, waterPrice: 18000 } });
    assert.equal(price.status, 200);
    assert.equal(price.body.data.waterPrice, 18000);
  });

  it('địa chỉ kiểu cũ (trước sáp nhập) phải chọn lại theo danh mục mới: 400', async () => {
    const property = await createProperty();
    const old = await api('PUT', `/properties/${property.id}`, {
      token: tokens.ownerA,
      json: { ...PROPERTY, province: 'Đà Nẵng', district: 'Cẩm Lệ', ward: 'Hòa Thọ Đông' },
    });
    assert.equal(old.status, 400);
    assert.ok(old.body.errors.province);
  });

  it('nhà trọ đang lưu địa chỉ kiểu cũ: giữ nguyên tỉnh/phường thì vẫn sửa được (200), kể cả khi có hợp đồng; đổi sang địa chỉ cũ khác thì 400', async () => {
    const legacy = { province: 'Đà Nẵng', district: 'Cẩm Lệ', ward: 'Hòa Thọ Đông' };
    const property = await prisma.property.create({
      data: { ...PROPERTY, ...legacy, ownerId: ids.ownerA, serviceFees: { create: PROPERTY.serviceFees } },
    });
    const { room, post } = await roomWithApprovedPost(property.id);
    await prisma.contract.create({
      data: {
        code: `HD-PROPLEGACY-${Date.now()}`,
        roomId: room.id,
        tenantId: ids.tenant,
        ownerId: ids.ownerA,
        startDate: new Date('2026-01-01'),
        endDate: new Date('2027-01-01'),
        price: 2000000,
        deposit: 2000000,
      },
    });
    const price = await api('PUT', `/properties/${property.id}`, { token: tokens.ownerA, json: { ...PROPERTY, ...legacy, electricPrice: 4000 } });
    assert.equal(price.status, 200, JSON.stringify(price.body));
    assert.equal(price.body.data.electricPrice, 4000);
    assert.equal(price.body.data.district, 'Cẩm Lệ');
    assert.equal(await postStatus(post.id), 'APPROVED');

    const otherOld = await api('PUT', `/properties/${property.id}`, { token: tokens.ownerA, json: { ...PROPERTY, ...legacy, ward: 'Hòa Xuân' } });
    assert.equal(otherOld.status, 400);
    assert.ok(otherOld.body.errors.province);
  });

  it('dữ liệu sai (400); OWNER khác (403); TENANT (403); không tồn tại, id sai (404); chưa đăng nhập (401)', async () => {
    const property = await createProperty();
    const bad = await api('PUT', `/properties/${property.id}`, {
      token: tokens.ownerA,
      json: { ...PROPERTY, name: ' ', electricPrice: -1, serviceFees: [{ name: 'Rác', price: 'abc', unit: 'tháng' }] },
    });
    assert.equal(bad.status, 400);
    assert.ok(bad.body.errors.name);
    assert.ok(bad.body.errors.electricPrice);
    assert.ok(bad.body.errors.serviceFees);

    assert.equal((await api('PUT', `/properties/${property.id}`, { token: tokens.ownerB, json: PROPERTY })).status, 403);
    assert.equal((await api('PUT', `/properties/${property.id}`, { token: tokens.tenant, json: PROPERTY })).status, 403);
    assert.equal((await api('PUT', '/properties/999999', { token: tokens.ownerA, json: PROPERTY })).status, 404);
    assert.equal((await api('PUT', '/properties/abc', { token: tokens.ownerA, json: PROPERTY })).status, 404);
    assert.equal((await api('PUT', `/properties/${property.id}`, { json: PROPERTY })).status, 401);
    assert.equal((await prisma.property.findUnique({ where: { id: property.id } })).name, PROPERTY.name);
  });
});

describe('UC-19 Chuyển phòng sang nhà trọ khác: PUT /api/rooms/:id kèm propertyId', () => {
  it('chuyển sang nhà trọ khác của mình: 200, phòng đổi nhà trọ, tin đã duyệt về chờ duyệt', async () => {
    const from = await createProperty();
    const to = await createProperty('ownerA', { name: 'Căn hộ Biển Xanh', ward: 'Phường Sơn Trà' });
    const { room, post } = await roomWithApprovedPost(from.id);
    const res = await api('PUT', `/rooms/${room.id}`, { token: tokens.ownerA, json: roomBody(room, { propertyId: to.id }) });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.data.propertyId, to.id);
    assert.equal(await postStatus(post.id), 'PENDING');
  });

  it('gửi propertyId như cũ (hoặc bỏ trống) và chỉ đổi giá: tin vẫn đã duyệt', async () => {
    const property = await createProperty();
    const { room, post } = await roomWithApprovedPost(property.id);
    const same = await api('PUT', `/rooms/${room.id}`, { token: tokens.ownerA, json: roomBody(room, { propertyId: property.id, price: 2200000 }) });
    assert.equal(same.status, 200);
    assert.equal(same.body.data.propertyId, property.id);
    assert.equal(await postStatus(post.id), 'APPROVED');
  });

  it('nhà trọ của người khác (403); không tồn tại (404); trùng mã phòng ở nhà trọ mới (409); đang có hợp đồng (409)', async () => {
    const from = await createProperty();
    const to = await createProperty();
    const others = await createProperty('ownerB');
    const { room } = await roomWithApprovedPost(from.id, 'TRUNG-MA');
    await roomWithApprovedPost(to.id, 'TRUNG-MA');

    assert.equal((await api('PUT', `/rooms/${room.id}`, { token: tokens.ownerA, json: roomBody(room, { propertyId: others.id }) })).status, 403);
    assert.equal((await api('PUT', `/rooms/${room.id}`, { token: tokens.ownerA, json: roomBody(room, { propertyId: 999999 }) })).status, 404);
    const duplicate = await api('PUT', `/rooms/${room.id}`, { token: tokens.ownerA, json: roomBody(room, { propertyId: to.id }) });
    assert.equal(duplicate.status, 409);
    assert.ok(duplicate.body.errors.code);

    const free = await createProperty();
    await prisma.contract.create({
      data: {
        code: `HD-PROPTEST-MOVE-${Date.now()}`,
        roomId: room.id,
        tenantId: ids.tenant,
        ownerId: ids.ownerA,
        startDate: new Date('2026-01-01'),
        endDate: new Date('2027-01-01'),
        price: 2000000,
        deposit: 2000000,
      },
    });
    assert.equal((await api('PUT', `/rooms/${room.id}`, { token: tokens.ownerA, json: roomBody(room, { propertyId: free.id }) })).status, 409);
    assert.equal((await prisma.room.findUnique({ where: { id: room.id } })).propertyId, from.id);
  });
});
