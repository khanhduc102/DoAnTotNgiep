// Test UC-15 Đăng tin phòng, UC-16 Quản lý tin đăng: nhà trọ, phòng (kèm ảnh), tin đăng, phân quyền.
// Chạy: npm test (database kiểm thử riêng <tên>_test, tự xóa dữ liệu và ảnh test sau khi chạy)
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const app = require('../src/app');
const prisma = require('../src/config/prisma');
const { ROOM_IMAGE_DIR, removeUploadedFile } = require('../src/utils/fileStorage');

// Đuôi email riêng: các file test khác chạy song song và tự xóa dữ liệu của mình
const TEST_DOMAIN = '@posts.test.duchome.local';
const PASSWORD = 'matkhau123';
// Ảnh PNG 1x1 pixel
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

let server;
let baseUrl;
const tokens = {};
let amenityIds;

async function api(method, urlPath, { json, form, token } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let body;
  if (json !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(json);
  } else if (form) {
    body = form;
  }
  const res = await fetch(`${baseUrl}/api${urlPath}`, { method, headers, body });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

// Form multipart cho phòng; images: số ảnh PNG, hoặc mảng { bytes, type, name }
function roomForm(fields, images = 0) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.append(key, String(value));
  const files = Array.isArray(images)
    ? images
    : Array.from({ length: images }, (_, i) => ({ bytes: PNG, type: 'image/png', name: `anh-${i}.png` }));
  for (const file of files) form.append('images', new Blob([file.bytes], { type: file.type }), file.name);
  return form;
}

const roomImageCount = () => fs.readdirSync(ROOM_IMAGE_DIR).length;
const imageExists = (url) => fs.existsSync(path.join(ROOM_IMAGE_DIR, path.basename(url)));

const PROPERTY = {
  name: 'Nhà trọ Test',
  address: '12 Nguyễn Văn Linh',
  // Địa giới sau sáp nhập 01/07/2025: tỉnh/thành -> phường/xã, không còn quận/huyện
  province: 'Thành phố Đà Nẵng',
  ward: 'Phường Hải Châu',
  electricPrice: 3500,
  waterPrice: 15000,
  serviceFees: [
    { name: 'Wifi', price: 100000, unit: 'tháng' },
    { name: 'Rác', price: 20000, unit: 'tháng' },
  ],
};

let roomSeq = 0;
const roomFields = (propertyId, extra = {}) => ({
  propertyId,
  code: `P${++roomSeq}`,
  area: '25.5',
  price: '2500000',
  deposit: '2500000',
  maxOccupants: '2',
  description: 'Phòng thoáng mát',
  amenityIds: JSON.stringify(amenityIds),
  ...extra,
});

async function createProperty(token = tokens.ownerA) {
  return (await api('POST', '/properties', { token, json: PROPERTY })).body.data;
}

async function createRoom(propertyId, extra = {}, images = 1, token = tokens.ownerA) {
  return (await api('POST', '/rooms', { token, form: roomForm(roomFields(propertyId, extra), images) })).body.data;
}

async function createPost(roomId, token = tokens.ownerA) {
  return (await api('POST', '/posts', { token, json: { roomId, title: 'Cho thuê phòng đẹp', description: 'Gần biển' } })).body
    .data;
}

async function register(name, role) {
  const res = await api('POST', '/auth/register', {
    json: { fullName: name, email: `${name}${Date.now()}${TEST_DOMAIN}`, password: PASSWORD, phone: '0912345678', role },
  });
  return res.body.data;
}

// Xóa dữ liệu của các user test theo đúng thứ tự khóa ngoại, kèm file ảnh phòng
async function cleanUp() {
  const users = await prisma.user.findMany({ where: { email: { endsWith: TEST_DOMAIN } }, select: { id: true } });
  const userIds = users.map((u) => u.id);
  const rooms = await prisma.room.findMany({
    where: { property: { ownerId: { in: userIds } } },
    include: { images: true },
  });
  const roomIds = rooms.map((r) => r.id);
  await prisma.contract.deleteMany({ where: { OR: [{ roomId: { in: roomIds } }, { tenantId: { in: userIds } }] } });
  await prisma.rentalRequest.deleteMany({ where: { OR: [{ roomId: { in: roomIds } }, { tenantId: { in: userIds } }] } });
  await prisma.post.deleteMany({ where: { roomId: { in: roomIds } } });
  await prisma.room.deleteMany({ where: { id: { in: roomIds } } });
  await prisma.serviceFee.deleteMany({ where: { property: { ownerId: { in: userIds } } } });
  await prisma.property.deleteMany({ where: { ownerId: { in: userIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  for (const room of rooms) for (const image of room.images) await removeUploadedFile(image.url);
}

beforeAll(async () => {
  await cleanUp();
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  baseUrl = `http://localhost:${server.address().port}`;
  amenityIds = (await prisma.amenity.findMany({ take: 2, orderBy: { id: 'asc' } })).map((a) => a.id);

  const ownerA = await register('ownerA', 'OWNER');
  const ownerB = await register('ownerB', 'OWNER');
  const ownerC = await register('ownerC', 'OWNER');
  const tenant = await register('tenant', 'TENANT');
  Object.assign(tokens, { ownerA: ownerA.token, ownerB: ownerB.token, ownerC: ownerC.token, tenant: tenant.token });
  tokens.tenantId = tenant.user.id;
  tokens.ownerAId = ownerA.user.id;
  tokens.ownerCId = ownerC.user.id;
});

afterAll(async () => {
  await cleanUp();
  server.close();
  await prisma.$disconnect();
});

describe('Nhà trọ: POST/GET /api/properties', () => {
  it('không có token (401), token TENANT (403)', async () => {
    assert.equal((await api('POST', '/properties', { json: PROPERTY })).status, 401);
    assert.equal((await api('POST', '/properties', { token: tokens.tenant, json: PROPERTY })).status, 403);
    assert.equal((await api('GET', '/properties', { token: tokens.tenant })).status, 403);
  });

  it('OWNER tạo nhà trọ kèm phí dịch vụ (201)', async () => {
    const res = await api('POST', '/properties', { token: tokens.ownerA, json: PROPERTY });
    assert.equal(res.status, 201);
    assert.equal(res.body.data.ownerId, tokens.ownerAId);
    assert.equal(res.body.data.serviceFees.length, 2);
  });

  it('không tin ownerId gửi từ client', async () => {
    const res = await api('POST', '/properties', { token: tokens.ownerA, json: { ...PROPERTY, ownerId: 1 } });
    assert.equal(res.status, 201);
    assert.equal(res.body.data.ownerId, tokens.ownerAId);
  });

  it('thiếu trường, giá âm, phí dịch vụ sai (400, lỗi theo trường)', async () => {
    const res = await api('POST', '/properties', {
      token: tokens.ownerA,
      json: { name: 'A', electricPrice: -1, waterPrice: 'abc', serviceFees: [{ name: 'Wifi', price: 1 }] },
    });
    assert.equal(res.status, 400);
    for (const field of ['address', 'province', 'ward', 'electricPrice', 'waterPrice', 'serviceFees']) {
      assert.ok(res.body.errors[field], `thiếu lỗi ở ${field}`);
    }
    // Quận/huyện không còn bắt buộc (địa giới mới không có cấp này)
    assert.equal(res.body.errors.district, undefined);
  });

  it('tỉnh/phường phải có trong danh mục địa giới hiện hành và phường thuộc đúng tỉnh (400); quận/huyện để trống', async () => {
    const wrongProvince = await api('POST', '/properties', { token: tokens.ownerA, json: { ...PROPERTY, province: 'Đà Nẵng' } });
    assert.equal(wrongProvince.status, 400);
    assert.ok(wrongProvince.body.errors.province);

    const wrongWard = await api('POST', '/properties', { token: tokens.ownerA, json: { ...PROPERTY, ward: 'Phường Bến Thành' } });
    assert.equal(wrongWard.status, 400);
    assert.match(wrongWard.body.errors.ward, /không thuộc Thành phố Đà Nẵng/);

    const ok = await api('POST', '/properties', { token: tokens.ownerA, json: PROPERTY });
    assert.equal(ok.status, 201);
    assert.equal(ok.body.data.district, null);
    assert.equal(ok.body.data.ward, 'Phường Hải Châu');
  });

  it('GET chỉ trả nhà trọ của mình, kèm phòng', async () => {
    const property = await createProperty(tokens.ownerB);
    await createRoom(property.id, {}, 1, tokens.ownerB);
    const mine = await api('GET', '/properties', { token: tokens.ownerB });
    assert.equal(mine.status, 200);
    assert.equal(mine.body.data.length, 1);
    assert.equal(mine.body.data[0].rooms.length, 1);
    assert.equal(mine.body.data[0].rooms[0].amenities.length, amenityIds.length);
  });
});

describe('Phòng: POST/PUT /api/rooms', () => {
  let property;
  beforeAll(async () => {
    property = await createProperty();
  });

  it('OWNER tạo phòng kèm 2 ảnh và tiện ích (201)', async () => {
    const res = await api('POST', '/rooms', { token: tokens.ownerA, form: roomForm(roomFields(property.id), 2) });
    assert.equal(res.status, 201);
    assert.equal(res.body.data.status, 'AVAILABLE');
    assert.equal(res.body.data.area, 25.5);
    assert.equal(res.body.data.images.length, 2);
    assert.ok(res.body.data.images.every((image) => imageExists(image.url)));
    assert.deepEqual(res.body.data.amenities.map((a) => a.id).sort(), [...amenityIds].sort());
  });

  it('giá 0, diện tích âm, diện tích không phải số: 400 và không để lại ảnh', async () => {
    const before = roomImageCount();
    for (const extra of [{ price: '0' }, { area: '-5' }, { area: 'abc' }]) {
      const res = await api('POST', '/rooms', { token: tokens.ownerA, form: roomForm(roomFields(property.id, extra), 1) });
      assert.equal(res.status, 400);
      assert.ok(res.body.errors[Object.keys(extra)[0]]);
    }
    assert.equal(roomImageCount(), before);
  });

  it('thiếu trường bắt buộc (400)', async () => {
    const res = await api('POST', '/rooms', { token: tokens.ownerA, json: { propertyId: property.id } });
    assert.equal(res.status, 400);
    for (const field of ['code', 'area', 'price', 'deposit', 'maxOccupants']) assert.ok(res.body.errors[field]);
  });

  it('tiện ích không tồn tại (400)', async () => {
    const res = await api('POST', '/rooms', {
      token: tokens.ownerA,
      form: roomForm(roomFields(property.id, { amenityIds: '[999999]' })),
    });
    assert.equal(res.status, 400);
    assert.ok(res.body.errors.amenityIds);
  });

  it('trùng mã phòng trong cùng nhà trọ (409)', async () => {
    await createRoom(property.id, { code: 'TRUNG' });
    const res = await api('POST', '/rooms', { token: tokens.ownerA, form: roomForm(roomFields(property.id, { code: 'TRUNG' })) });
    assert.equal(res.status, 409);
  });

  it('OWNER khác tạo phòng trong nhà trọ của người ta (403); nhà trọ không tồn tại (404)', async () => {
    const before = roomImageCount();
    const res = await api('POST', '/rooms', { token: tokens.ownerB, form: roomForm(roomFields(property.id), 1) });
    assert.equal(res.status, 403);
    assert.equal(roomImageCount(), before);
    const missing = await api('POST', '/rooms', { token: tokens.ownerA, form: roomForm(roomFields(999999)) });
    assert.equal(missing.status, 404);
  });

  it('ảnh sai loại, quá 5 MB, quá 10 ảnh (400 errors.images) và không để lại file', async () => {
    const before = roomImageCount();
    const txt = await api('POST', '/rooms', {
      token: tokens.ownerA,
      form: roomForm(roomFields(property.id), [{ bytes: Buffer.from('abc'), type: 'text/plain', name: 'a.txt' }]),
    });
    assert.equal(txt.status, 400);
    assert.ok(txt.body.errors.images);

    const big = await api('POST', '/rooms', {
      token: tokens.ownerA,
      form: roomForm(roomFields(property.id), [{ bytes: Buffer.alloc(5 * 1024 * 1024 + 1), type: 'image/png', name: 'big.png' }]),
    });
    assert.equal(big.status, 400);
    assert.equal(big.body.errors.images, 'Mỗi ảnh phòng tối đa 5 MB');

    const many = await api('POST', '/rooms', { token: tokens.ownerA, form: roomForm(roomFields(property.id), 11) });
    assert.equal(many.status, 400);
    assert.equal(many.body.errors.images, 'Tối đa 10 ảnh mỗi phòng');
    assert.equal(roomImageCount(), before);
  });

  it('PUT: xóa ảnh cũ (cả file), thêm ảnh mới, đổi tiện ích', async () => {
    const room = await createRoom(property.id, {}, 2);
    const [keep, remove] = room.images;
    const form = roomForm(
      roomFields(property.id, { code: room.code, amenityIds: `${amenityIds[0]}`, removeImageIds: `[${remove.id}]` }),
      1,
    );
    const res = await api('PUT', `/rooms/${room.id}`, { token: tokens.ownerA, form });
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.data.images.map((i) => i.id).includes(keep.id), true);
    assert.equal(res.body.data.images.length, 2);
    assert.equal(imageExists(remove.url), false);
    assert.deepEqual(res.body.data.amenities.map((a) => a.id), [amenityIds[0]]);
  });

  it('PUT: ảnh cần xóa không thuộc phòng (400); OWNER khác (403); không tồn tại (404)', async () => {
    const room = await createRoom(property.id);
    const bad = await api('PUT', `/rooms/${room.id}`, {
      token: tokens.ownerA,
      json: { ...roomFields(property.id, { code: room.code }), removeImageIds: [999999] },
    });
    assert.equal(bad.status, 400);
    assert.ok(bad.body.errors.removeImageIds);
    const other = await api('PUT', `/rooms/${room.id}`, { token: tokens.ownerB, json: roomFields(property.id) });
    assert.equal(other.status, 403);
    const missing = await api('PUT', '/rooms/999999', { token: tokens.ownerA, json: roomFields(property.id) });
    assert.equal(missing.status, 404);
  });
});

describe('Tin đăng: POST/PUT/DELETE /api/posts, GET /api/posts/mine', () => {
  let property;
  beforeAll(async () => {
    property = await createProperty();
  });

  it('OWNER tạo nhà, phòng, tin: 201 và tin ở trạng thái chờ duyệt', async () => {
    const room = await createRoom(property.id);
    const res = await api('POST', '/posts', { token: tokens.ownerA, json: { roomId: room.id, title: 'Phòng mới', description: 'Đẹp' } });
    assert.equal(res.status, 201);
    assert.equal(res.body.data.status, 'PENDING');
    assert.equal(res.body.data.publishedAt, null);
    assert.equal(res.body.data.room.id, room.id);
    assert.ok(res.body.data.room.coverImage);
  });

  it('phòng đã có tin đang hoạt động (409); thiếu tiêu đề (400); phòng không tồn tại (404)', async () => {
    const room = await createRoom(property.id);
    await createPost(room.id);
    assert.equal((await api('POST', '/posts', { token: tokens.ownerA, json: { roomId: room.id, title: 'Lần 2' } })).status, 409);
    const missingTitle = await api('POST', '/posts', { token: tokens.ownerA, json: { roomId: room.id } });
    assert.equal(missingTitle.status, 400);
    assert.ok(missingTitle.body.errors.title);
    assert.equal((await api('POST', '/posts', { token: tokens.ownerA, json: { roomId: 999999, title: 'X' } })).status, 404);
  });

  it('TENANT gọi API tin đăng (403); OWNER khác đăng tin cho phòng của người ta (403)', async () => {
    const room = await createRoom(property.id);
    assert.equal((await api('POST', '/posts', { token: tokens.tenant, json: { roomId: room.id, title: 'X' } })).status, 403);
    assert.equal((await api('GET', '/posts/mine', { token: tokens.tenant })).status, 403);
    assert.equal((await api('POST', '/posts', { token: tokens.ownerB, json: { roomId: room.id, title: 'X' } })).status, 403);
  });

  it('OWNER khác sửa hoặc xóa tin của người ta (403), tin vẫn còn', async () => {
    const post = await createPost((await createRoom(property.id)).id);
    assert.equal((await api('PUT', `/posts/${post.id}`, { token: tokens.ownerB, json: { title: 'Chiếm' } })).status, 403);
    assert.equal((await api('DELETE', `/posts/${post.id}`, { token: tokens.ownerB })).status, 403);
    assert.ok(await prisma.post.findUnique({ where: { id: post.id } }));
  });

  it('xóa tin không tồn tại (404), id không phải số (404)', async () => {
    assert.equal((await api('DELETE', '/posts/999999', { token: tokens.ownerA })).status, 404);
    assert.equal((await api('DELETE', '/posts/abc', { token: tokens.ownerA })).status, 404);
  });

  it('OWNER xóa tin của mình (200), tin biến mất', async () => {
    const post = await createPost((await createRoom(property.id)).id);
    assert.equal((await api('DELETE', `/posts/${post.id}`, { token: tokens.ownerA })).status, 200);
    assert.equal(await prisma.post.findUnique({ where: { id: post.id } }), null);
  });

  it('sửa tin đã duyệt: quay về chờ duyệt, xóa thông tin duyệt cũ', async () => {
    const post = await createPost((await createRoom(property.id)).id);
    await prisma.post.update({ where: { id: post.id }, data: { status: 'APPROVED', publishedAt: new Date() } });
    const res = await api('PUT', `/posts/${post.id}`, { token: tokens.ownerA, json: { title: 'Tiêu đề mới', description: 'Mô tả mới' } });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.status, 'PENDING');
    assert.equal(res.body.data.publishedAt, null);
  });

  it('sửa tin bị từ chối: gửi lại thành chờ duyệt; không được đổi phòng (400)', async () => {
    const post = await createPost((await createRoom(property.id)).id);
    await prisma.post.update({ where: { id: post.id }, data: { status: 'REJECTED', rejectReason: 'Ảnh mờ' } });
    const res = await api('PUT', `/posts/${post.id}`, { token: tokens.ownerA, json: { title: 'Đã sửa ảnh' } });
    assert.equal(res.body.data.status, 'PENDING');
    assert.equal(res.body.data.rejectReason, null);
    const moveRoom = await api('PUT', `/posts/${post.id}`, { token: tokens.ownerA, json: { title: 'X', roomId: 999999 } });
    assert.equal(moveRoom.status, 400);
  });

  it('sửa mô tả phòng đưa tin đã duyệt về chờ duyệt; chỉ sửa giá thì không', async () => {
    const room = await createRoom(property.id);
    const post = await createPost(room.id);
    await prisma.post.update({ where: { id: post.id }, data: { status: 'APPROVED' } });
    const base = { ...roomFields(property.id, { code: room.code }), description: room.description };

    await api('PUT', `/rooms/${room.id}`, { token: tokens.ownerA, json: { ...base, price: '3000000' } });
    assert.equal((await prisma.post.findUnique({ where: { id: post.id } })).status, 'APPROVED');

    await api('PUT', `/rooms/${room.id}`, { token: tokens.ownerA, json: { ...base, description: 'Mới sơn lại' } });
    assert.equal((await prisma.post.findUnique({ where: { id: post.id } })).status, 'PENDING');
  });
});

describe('Trạng thái phòng và xóa phòng (hợp đồng)', () => {
  let property;
  beforeAll(async () => {
    property = await createProperty();
  });

  async function addContract(roomId, status = 'ACTIVE') {
    return prisma.contract.create({
      data: {
        code: `HD-TEST-${roomId}-${Date.now()}`,
        roomId,
        tenantId: tokens.tenantId,
        ownerId: tokens.ownerAId,
        startDate: new Date('2026-01-01'),
        endDate: new Date('2026-12-31'),
        price: 2500000,
        deposit: 2500000,
        status,
      },
    });
  }

  it('PATCH trạng thái: RENTED (200); sai giá trị (400); phòng đã thuê không đăng tin được (409)', async () => {
    const room = await createRoom(property.id);
    const res = await api('PATCH', `/rooms/${room.id}/status`, { token: tokens.ownerA, json: { status: 'RENTED' } });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.status, 'RENTED');
    assert.equal((await api('PATCH', `/rooms/${room.id}/status`, { token: tokens.ownerA, json: { status: 'XYZ' } })).status, 400);
    assert.equal((await api('POST', '/posts', { token: tokens.ownerA, json: { roomId: room.id, title: 'X' } })).status, 409);
    assert.equal((await api('PATCH', `/rooms/${room.id}/status`, { token: tokens.ownerB, json: { status: 'AVAILABLE' } })).status, 403);
  });

  it('phòng đang có hợp đồng: không chuyển về còn trống (409), không xóa được (409)', async () => {
    const room = await createRoom(property.id);
    await addContract(room.id);
    const toAvailable = await api('PATCH', `/rooms/${room.id}/status`, { token: tokens.ownerA, json: { status: 'AVAILABLE' } });
    assert.equal(toAvailable.status, 409);
    const del = await api('DELETE', `/rooms/${room.id}`, { token: tokens.ownerA });
    assert.equal(del.status, 409);
    assert.equal(del.body.message, 'Phòng đang có hợp đồng hiệu lực, không thể xóa');
    assert.ok(await prisma.room.findUnique({ where: { id: room.id } }));
  });

  it('phòng có hợp đồng đã kết thúc: vẫn không xóa được vì cần giữ lịch sử (409)', async () => {
    const room = await createRoom(property.id);
    await addContract(room.id, 'TERMINATED');
    const del = await api('DELETE', `/rooms/${room.id}`, { token: tokens.ownerA });
    assert.equal(del.status, 409);
  });

  it('xóa phòng chưa có lịch sử (200): xóa luôn tin, ảnh và file ảnh', async () => {
    const room = await createRoom(property.id, {}, 2);
    const post = await createPost(room.id);
    assert.equal((await api('DELETE', `/rooms/${room.id}`, { token: tokens.ownerB })).status, 403);
    const res = await api('DELETE', `/rooms/${room.id}`, { token: tokens.ownerA });
    assert.equal(res.status, 200);
    assert.equal(await prisma.room.findUnique({ where: { id: room.id } }), null);
    assert.equal(await prisma.post.findUnique({ where: { id: post.id } }), null);
    assert.ok(room.images.every((image) => !imageExists(image.url)));
    assert.equal((await api('DELETE', `/rooms/${room.id}`, { token: tokens.ownerA })).status, 404);
  });
});

describe('Phân trang GET /api/posts/mine', () => {
  beforeAll(async () => {
    // 12 phòng, mỗi phòng 1 tin (5 tin đã duyệt) của ownerC, tạo thẳng bằng Prisma cho nhanh
    const property = await prisma.property.create({
      data: { ...PROPERTY, serviceFees: undefined, ownerId: tokens.ownerCId },
    });
    for (let i = 1; i <= 12; i += 1) {
      const room = await prisma.room.create({
        data: { propertyId: property.id, code: `PT${i}`, area: 20, price: 2000000, deposit: 0, maxOccupants: 2 },
      });
      await prisma.post.create({ data: { roomId: room.id, title: `Tin ${i}`, status: i <= 5 ? 'APPROVED' : 'PENDING' } });
    }
  });

  it('limit=5: 3 trang, tổng 12; trang 3 còn 2 tin', async () => {
    const first = await api('GET', '/posts/mine?limit=5', { token: tokens.ownerC });
    assert.equal(first.status, 200);
    assert.equal(first.body.data.items.length, 5);
    assert.deepEqual(first.body.data.pagination, { page: 1, limit: 5, total: 12, totalPages: 3 });
    assert.equal(first.body.data.items[0].title, 'Tin 12');

    const last = await api('GET', '/posts/mine?limit=5&page=3', { token: tokens.ownerC });
    assert.equal(last.body.data.items.length, 2);
  });

  it('mặc định 10 tin mỗi trang; limit=100 hạ về 50; lọc theo trạng thái', async () => {
    const defaults = await api('GET', '/posts/mine', { token: tokens.ownerC });
    assert.equal(defaults.body.data.items.length, 10);
    assert.equal(defaults.body.data.pagination.limit, 10);
    const capped = await api('GET', '/posts/mine?limit=100', { token: tokens.ownerC });
    assert.equal(capped.body.data.pagination.limit, 50);
    assert.equal(capped.body.data.items.length, 12);
    const approved = await api('GET', '/posts/mine?status=APPROVED', { token: tokens.ownerC });
    assert.equal(approved.body.data.pagination.total, 5);
    assert.ok(approved.body.data.items.every((post) => post.status === 'APPROVED'));
  });

  it('tham số sai (400); chỉ thấy tin của mình', async () => {
    assert.equal((await api('GET', '/posts/mine?page=0', { token: tokens.ownerC })).status, 400);
    assert.equal((await api('GET', '/posts/mine?limit=abc', { token: tokens.ownerC })).status, 400);
    assert.equal((await api('GET', '/posts/mine?status=XYZ', { token: tokens.ownerC })).status, 400);
    const ownerB = await api('GET', '/posts/mine?limit=50', { token: tokens.ownerB });
    assert.ok(ownerB.body.data.items.every((post) => !post.title.startsWith('Tin ')));
  });
});
