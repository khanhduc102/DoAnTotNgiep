// Test UC-12 Xem chi tiết phòng: GET /api/rooms/:id (công khai, 404, đếm lượt xem không trùng).
// Chạy: npm test (database kiểm thử riêng <tên>_test, tự xóa dữ liệu test sau khi chạy)
const assert = require('node:assert/strict');
const app = require('../src/app');
const prisma = require('../src/config/prisma');
const roomService = require('../src/services/RoomService');

const TEST_DOMAIN = '@detail.test.duchome.local';

let server;
let baseUrl;
const rooms = {};
const posts = {};
let amenities;

async function detail(id) {
  const res = await fetch(`${baseUrl}/api/rooms/${id}`);
  return { status: res.status, body: JSON.parse(await res.text()) };
}

async function cleanUp() {
  const users = await prisma.user.findMany({ where: { email: { endsWith: TEST_DOMAIN } }, select: { id: true } });
  const userIds = users.map((u) => u.id);
  const roomIds = (await prisma.room.findMany({ where: { property: { ownerId: { in: userIds } } }, select: { id: true } })).map((r) => r.id);
  await prisma.post.deleteMany({ where: { roomId: { in: roomIds } } });
  await prisma.room.deleteMany({ where: { id: { in: roomIds } } });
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

  const user = (name, status = 'ACTIVE') =>
    prisma.user.create({
      data: { email: `${name}${Date.now()}${TEST_DOMAIN}`, password: 'khong-dung', fullName: `Chủ ${name}`, phone: '0933333333', role: 'OWNER', status },
    });
  const owner = await user('active');
  const lockedOwner = await user('locked', 'LOCKED');
  amenities = await prisma.amenity.findMany({ take: 2, orderBy: { id: 'asc' } });

  const property = (ownerId) =>
    prisma.property.create({
      data: {
        ownerId,
        name: 'Nhà Chi Tiết',
        address: '5 Lê Duẩn',
        province: 'Đà Nẵng',
        district: 'Hải Châu',
        ward: 'Thạch Thang',
        description: 'Gần trung tâm',
        electricPrice: 3500,
        waterPrice: 15000,
        serviceFees: { create: [{ name: 'Wifi', price: 100000, unit: 'tháng' }, { name: 'Rác', price: 20000, unit: 'tháng' }] },
      },
    });
  const p1 = await property(owner.id);
  const p2 = await property(lockedOwner.id);

  // [mã, nhà, trạng thái phòng, trạng thái tin (null = không có tin)]
  const specs = [
    ['OK', p1, 'AVAILABLE', 'APPROVED'],
    ['VIEW', p1, 'AVAILABLE', 'APPROVED'],
    ['RENTED', p1, 'RENTED', 'APPROVED'],
    ['PENDING', p1, 'AVAILABLE', 'PENDING'],
    ['REJECTED', p1, 'AVAILABLE', 'REJECTED'],
    ['NOPOST', p1, 'AVAILABLE', null],
    ['LOCKED', p2, 'AVAILABLE', 'APPROVED'],
  ];
  for (const [code, prop, status, postStatus] of specs) {
    rooms[code] = await prisma.room.create({
      data: {
        propertyId: prop.id,
        code,
        area: 25.5,
        price: 3000000,
        deposit: 1500000,
        maxOccupants: 3,
        status,
        description: 'Phòng thoáng mát',
        images: { create: [{ url: '/uploads/rooms/anh-2.png', sortOrder: 1 }, { url: '/uploads/rooms/anh-1.png', sortOrder: 0 }] },
        amenities: { create: amenities.map((a) => ({ amenityId: a.id })) },
      },
    });
    if (postStatus) {
      posts[code] = await prisma.post.create({
        data: {
          roomId: rooms[code].id,
          title: `Tin ${code}`,
          description: 'Mô tả tin',
          status: postStatus,
          publishedAt: postStatus === 'APPROVED' ? new Date() : null,
        },
      });
    }
  }
});

afterAll(async () => {
  await cleanUp();
  server.close();
  await prisma.$disconnect();
});

describe('Chi tiết phòng (công khai)', () => {
  it('không cần đăng nhập; đủ ảnh theo thứ tự, tiện ích, giá, nhà trọ, phí dịch vụ, liên hệ', async () => {
    const res = await detail(rooms.OK.id);
    assert.equal(res.status, 200, JSON.stringify(res.body));
    const room = res.body.data;
    assert.equal(room.code, 'OK');
    assert.equal(room.price, 3000000);
    assert.equal(room.deposit, 1500000);
    assert.equal(room.area, 25.5);
    assert.equal(room.maxOccupants, 3);
    assert.equal(room.status, 'AVAILABLE');
    assert.deepEqual(room.images.map((i) => i.url), ['/uploads/rooms/anh-1.png', '/uploads/rooms/anh-2.png']);
    assert.deepEqual(room.amenities.map((a) => a.id).sort(), amenities.map((a) => a.id).sort());
    assert.equal(room.property.electricPrice, 3500);
    assert.equal(room.property.waterPrice, 15000);
    assert.equal(room.property.ward, 'Thạch Thang');
    assert.deepEqual(room.property.serviceFees.map((f) => [f.name, f.price, f.unit]), [['Wifi', 100000, 'tháng'], ['Rác', 20000, 'tháng']]);
    assert.equal(room.post.title, 'Tin OK');
    assert.equal(room.owner.fullName, 'Chủ active');
    assert.equal(room.owner.phone, '0933333333');
  });

  it('không lộ email, mật khẩu, id chủ trọ, trạng thái tài khoản', async () => {
    const json = JSON.stringify((await detail(rooms.OK.id)).body);
    for (const secret of ['email', 'password', 'ownerId', TEST_DOMAIN, 'ACTIVE']) assert.equal(json.includes(secret), false, secret);
  });

  it('phòng đã thuê nhưng tin còn duyệt: vẫn xem được, status RENTED', async () => {
    const res = await detail(rooms.RENTED.id);
    assert.equal(res.status, 200);
    assert.equal(res.body.data.status, 'RENTED');
  });
});

describe('Lượt xem', () => {
  it('lần đầu tăng 1; cùng người xem lại ngay không tăng', async () => {
    const first = await detail(rooms.VIEW.id);
    assert.equal(first.body.data.post.viewCount, 1);
    const second = await detail(rooms.VIEW.id);
    assert.equal(second.body.data.post.viewCount, 1);
    const inDb = await prisma.post.findUnique({ where: { id: posts.VIEW.id } });
    assert.equal(inDb.viewCount, 1);
  });

  it('sau 30 phút hoặc người xem khác thì được tính lại', () => {
    const now = Date.now();
    assert.equal(roomService.shouldCountView(-1, 'ip-a', now), true);
    assert.equal(roomService.shouldCountView(-1, 'ip-a', now + 60 * 1000), false);
    assert.equal(roomService.shouldCountView(-1, 'ip-b', now + 60 * 1000), true);
    assert.equal(roomService.shouldCountView(-1, 'ip-a', now + 30 * 60 * 1000), true);
  });
});

describe('Không xem được (404)', () => {
  const cases = [
    ['id không phải số', () => 'abc'],
    ['id 0', () => 0],
    ['id không tồn tại', () => 2147483000],
    ['tin chờ duyệt', () => rooms.PENDING.id],
    ['tin bị từ chối', () => rooms.REJECTED.id],
    ['phòng chưa có tin', () => rooms.NOPOST.id],
    ['chủ trọ đang bị khóa', () => rooms.LOCKED.id],
  ];
  for (const [name, id] of cases) {
    it(name, async () => {
      const res = await detail(id());
      assert.equal(res.status, 404);
      assert.equal(res.body.message, 'Không tìm thấy phòng');
    });
  }

  it('tin không duyệt thì không tăng lượt xem', async () => {
    await detail(rooms.PENDING.id);
    const inDb = await prisma.post.findUnique({ where: { id: posts.PENDING.id } });
    assert.equal(inDb.viewCount, 0);
  });
});
