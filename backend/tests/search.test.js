// Test UC-11 Tìm kiếm phòng: GET /api/rooms (công khai, lọc, sắp xếp, phân trang).
// Các file test khác chạy song song cũng tạo tin đã duyệt, nên mọi ca đều lọc theo một tỉnh riêng
// của file này (trừ ca "không tiêu chí" - ca đó duyệt hết các trang rồi mới kiểm).
// Chạy: npm test (database kiểm thử riêng <tên>_test, tự xóa dữ liệu test sau khi chạy)
const assert = require('node:assert/strict');
const app = require('../src/app');
const prisma = require('../src/config/prisma');

const TEST_DOMAIN = '@search.test.duchome.local';
const PROVINCE = `Tỉnh Kiểm Thử ${Date.now()}`;

let server;
let baseUrl;
const rooms = {};
let amenityA;
let amenityB;

async function search(query = '') {
  const res = await fetch(`${baseUrl}/api/rooms${query ? `?${query}` : ''}`);
  return { status: res.status, body: JSON.parse(await res.text()) };
}

// Tìm trong tỉnh của file test; trả về mã các phòng theo đúng thứ tự
async function codes(query = '') {
  const res = await search(`province=${encodeURIComponent(PROVINCE)}${query ? `&${query}` : ''}`);
  assert.equal(res.status, 200, JSON.stringify(res.body));
  return res.body.data.items.map((item) => item.code);
}

async function cleanUp() {
  const users = await prisma.user.findMany({ where: { email: { endsWith: TEST_DOMAIN } }, select: { id: true } });
  const userIds = users.map((u) => u.id);
  const roomIds = (await prisma.room.findMany({ where: { property: { ownerId: { in: userIds } } }, select: { id: true } })).map((r) => r.id);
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

  const owner = await prisma.user.create({
    data: { email: `owner${Date.now()}${TEST_DOMAIN}`, password: 'khong-dung', fullName: 'Chủ Trọ Tìm Kiếm', phone: '0911111111', role: 'OWNER' },
  });
  [amenityA, amenityB] = await prisma.amenity.findMany({ take: 2, orderBy: { id: 'asc' } });
  const property = (district, ward) =>
    prisma.property.create({
      data: { ownerId: owner.id, name: `Nhà ${district}`, address: '1 Đường Test', province: PROVINCE, district, ward, electricPrice: 3500, waterPrice: 15000 },
    });
  const p1 = await property('Quận Một', 'Phường A');
  const p2 = await property('Quận Hai', 'Phường B');
  // Chủ trọ bị Admin khóa (UC-08): phòng của họ không hiện trong kết quả
  const lockedOwner = await prisma.user.create({
    data: { email: `locked${Date.now()}${TEST_DOMAIN}`, password: 'khong-dung', fullName: 'Chủ Bị Khóa', phone: '0922222222', role: 'OWNER', status: 'LOCKED' },
  });
  const p3 = await prisma.property.create({
    data: { ownerId: lockedOwner.id, name: 'Nhà bị khóa', address: '2 Đường Test', province: PROVINCE, district: 'Quận Một', ward: 'Phường A', electricPrice: 3500, waterPrice: 15000 },
  });

  // [mã, nhà, giá, diện tích, trạng thái phòng, trạng thái tin (null = không có tin), tiện ích, ngày duyệt]
  const specs = [
    ['S1', p1, 1500000, 15, 'AVAILABLE', 'APPROVED', [amenityA], '2026-01-01'],
    ['S2', p1, 2500000, 25, 'AVAILABLE', 'APPROVED', [amenityA, amenityB], '2026-01-02'],
    ['S3', p2, 3500000, 35, 'AVAILABLE', 'APPROVED', [amenityB], '2026-01-03'],
    ['X4', p2, 2000000, 20, 'AVAILABLE', 'PENDING', [], null],
    ['X5', p2, 2200000, 22, 'RENTED', 'APPROVED', [], '2026-01-04'],
    ['X6', p1, 1800000, 18, 'AVAILABLE', 'REJECTED', [], null],
    ['X7', p1, 1900000, 19, 'AVAILABLE', null, [], null],
    ['X8', p3, 1700000, 17, 'AVAILABLE', 'APPROVED', [], '2026-01-05'],
  ];
  for (const [code, prop, price, area, status, postStatus, amenities, publishedAt] of specs) {
    const room = await prisma.room.create({
      data: {
        propertyId: prop.id,
        code,
        price,
        area,
        deposit: 1000000,
        maxOccupants: 2,
        status,
        amenities: { create: amenities.map((a) => ({ amenityId: a.id })) },
        images: code === 'S1' ? { create: [{ url: '/uploads/rooms/khong-co.png', sortOrder: 0 }] } : undefined,
      },
    });
    if (postStatus) {
      await prisma.post.create({
        data: { roomId: room.id, title: `Tin ${code}`, status: postStatus, publishedAt: publishedAt && new Date(publishedAt) },
      });
    }
    rooms[code] = room;
  }
});

afterAll(async () => {
  await cleanUp();
  server.close();
  await prisma.$disconnect();
});

describe('Điều kiện cố định và công khai', () => {
  it('không cần đăng nhập; chỉ phòng còn trống có tin đã duyệt; mặc định mới nhất trước', async () => {
    assert.deepEqual(await codes(), ['S3', 'S2', 'S1']);
  });

  it('không tiêu chí: duyệt hết các trang thấy đủ phòng hợp lệ, không thấy phòng loại', async () => {
    const seen = new Set();
    for (let page = 1, totalPages = 1; page <= totalPages; page += 1) {
      const res = await search(`limit=50&page=${page}`);
      assert.equal(res.status, 200);
      res.body.data.items.forEach((item) => seen.add(item.id));
      totalPages = res.body.data.pagination.totalPages;
    }
    for (const code of ['S1', 'S2', 'S3']) assert.ok(seen.has(rooms[code].id), `thiếu ${code}`);
    for (const code of ['X4', 'X5', 'X6', 'X7', 'X8']) assert.ok(!seen.has(rooms[code].id), `không được có ${code}`);
  });

  it('kết quả có ảnh bìa, tiện ích, tin, địa chỉ; không lộ thông tin chủ trọ', async () => {
    const res = await search(`province=${encodeURIComponent(PROVINCE)}&sort=price_asc`);
    const s1 = res.body.data.items[0];
    assert.equal(s1.code, 'S1');
    assert.equal(s1.coverImage, '/uploads/rooms/khong-co.png');
    assert.deepEqual(s1.amenities.map((a) => a.id), [amenityA.id]);
    assert.equal(s1.post.title, 'Tin S1');
    assert.equal(s1.property.ward, 'Phường A');
    const json = JSON.stringify(res.body);
    for (const secret of ['email', 'phone', 'password', 'ownerId']) assert.equal(json.includes(secret), false, secret);
  });
});

describe('Lọc', () => {
  it('khu vực: quận, phường; không phân biệt hoa thường, bỏ dấu (trừ chữ Đ)', async () => {
    assert.deepEqual(await codes('district=Qu%E1%BA%ADn%20Hai'), ['S3']);
    assert.deepEqual(await codes('ward=ph%C6%B0%E1%BB%9Dng%20a'), ['S2', 'S1']);
    const noAccent = await search(`province=${encodeURIComponent(PROVINCE.replace('Tỉnh Kiểm Thử', 'tinh kiem thu'))}`);
    assert.deepEqual(noAccent.body.data.items.map((i) => i.code), ['S3', 'S2', 'S1']);
  });

  it('giá: từ, đến, cả hai; ô trống được bỏ qua', async () => {
    assert.deepEqual(await codes('minPrice=2000000'), ['S3', 'S2']);
    assert.deepEqual(await codes('maxPrice=2500000'), ['S2', 'S1']);
    assert.deepEqual(await codes('minPrice=2000000&maxPrice=3000000'), ['S2']);
    assert.deepEqual(await codes('minPrice=&maxPrice='), ['S3', 'S2', 'S1']);
  });

  it('diện tích: khoảng và số lẻ', async () => {
    assert.deepEqual(await codes('minArea=20&maxArea=30'), ['S2']);
    assert.deepEqual(await codes('minArea=15.5'), ['S3', 'S2']);
  });

  it('tiện ích: phải có đủ mọi tiện ích đã chọn', async () => {
    assert.deepEqual(await codes(`amenityIds=${amenityA.id}`), ['S2', 'S1']);
    assert.deepEqual(await codes(`amenityIds=${amenityA.id},${amenityB.id}`), ['S2']);
    assert.deepEqual(await codes(`amenityIds=${amenityA.id}&amenityIds=${amenityB.id}`), ['S2']);
  });

  it('không có kết quả: 200, danh sách rỗng', async () => {
    const res = await search(`province=${encodeURIComponent(PROVINCE)}&minPrice=99000000`);
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.data.items, []);
    assert.equal(res.body.data.pagination.total, 0);
  });
});

describe('Khu vực đang có phòng: GET /api/rooms/locations', () => {
  it('công khai; chỉ đếm phòng còn trống có tin đã duyệt của chủ trọ không bị khóa; phường xếp theo tên', async () => {
    const res = await fetch(`${baseUrl}/api/rooms/locations`);
    assert.equal(res.status, 200);
    const { data } = JSON.parse(await res.text());
    const mine = data.find((province) => province.name === PROVINCE);
    // S1, S2 (Phường A), S3 (Phường B); X4 chờ duyệt, X5 đã thuê, X6 bị từ chối, X7 chưa có tin, X8 chủ bị khóa
    assert.deepEqual(mine, {
      name: PROVINCE,
      roomCount: 3,
      wards: [
        { name: 'Phường A', roomCount: 2 },
        { name: 'Phường B', roomCount: 1 },
      ],
    });
    for (const province of data) {
      assert.ok(province.roomCount > 0);
      assert.equal(province.roomCount, province.wards.reduce((sum, ward) => sum + ward.roomCount, 0));
    }
  });

  it('khu vực chọn từ danh sách cho đúng số phòng đã hiện ở danh sách', async () => {
    const { data } = JSON.parse(await (await fetch(`${baseUrl}/api/rooms/locations`)).text());
    const mine = data.find((province) => province.name === PROVINCE);
    const total = async (query) => (await search(query)).body.data.pagination.total;
    assert.equal(await total(`province=${encodeURIComponent(PROVINCE)}`), mine.roomCount);
    for (const ward of mine.wards) {
      assert.equal(await total(`province=${encodeURIComponent(PROVINCE)}&ward=${encodeURIComponent(ward.name)}`), ward.roomCount);
    }
  });

  it('tên lưu khác hoa thường ("phường a", "tỉnh ...") gộp làm một mục, hiện cách viết hoa, số phòng khớp khi tìm', async () => {
    const owner = await prisma.property.findUnique({ where: { id: rooms.S1.propertyId }, select: { ownerId: true } });
    const property = await prisma.property.create({
      data: { ownerId: owner.ownerId, name: 'Nhà chữ thường', address: '3 Đường Test', province: PROVINCE.toLowerCase(), ward: 'phường a', electricPrice: 3500, waterPrice: 15000 },
    });
    const room = await prisma.room.create({
      data: { propertyId: property.id, code: 'S9', price: 2100000, area: 21, deposit: 0, maxOccupants: 2, status: 'AVAILABLE' },
    });
    await prisma.post.create({ data: { roomId: room.id, title: 'Tin S9', status: 'APPROVED', publishedAt: new Date('2026-01-06') } });
    try {
      const { data } = JSON.parse(await (await fetch(`${baseUrl}/api/rooms/locations`)).text());
      const mine = data.filter((province) => province.name.toLowerCase() === PROVINCE.toLowerCase());
      assert.deepEqual(mine, [
        {
          name: PROVINCE,
          roomCount: 4,
          wards: [
            { name: 'Phường A', roomCount: 3 },
            { name: 'Phường B', roomCount: 1 },
          ],
        },
      ]);
      const total = async (query) => (await search(query)).body.data.pagination.total;
      assert.equal(await total(`province=${encodeURIComponent(PROVINCE)}&ward=${encodeURIComponent('Phường A')}`), 3);
    } finally {
      await prisma.post.deleteMany({ where: { roomId: room.id } });
      await prisma.room.delete({ where: { id: room.id } });
      await prisma.property.delete({ where: { id: property.id } });
    }
  });

  it('khớp đúng tên khu vực, không khớp một phần (tỉnh cũ "Đà Nẵng" không gồm "Thành phố Đà Nẵng")', async () => {
    assert.deepEqual(await codes(`ward=${encodeURIComponent('Phường')}`), []);
    const partial = await search(`province=${encodeURIComponent(PROVINCE.slice(5))}`);
    assert.equal(partial.body.data.pagination.total, 0);
  });
});

describe('Sắp xếp và phân trang', () => {
  it('giá tăng dần, giảm dần', async () => {
    assert.deepEqual(await codes('sort=price_asc'), ['S1', 'S2', 'S3']);
    assert.deepEqual(await codes('sort=price_desc'), ['S3', 'S2', 'S1']);
  });

  it('limit=2: 2 trang, tổng 3; limit lớn hơn 50 hạ về 50; mặc định 12', async () => {
    const page1 = await search(`province=${encodeURIComponent(PROVINCE)}&limit=2&sort=price_asc`);
    assert.deepEqual(page1.body.data.pagination, { page: 1, limit: 2, total: 3, totalPages: 2 });
    assert.deepEqual(page1.body.data.items.map((i) => i.code), ['S1', 'S2']);
    assert.deepEqual(await codes('limit=2&page=2&sort=price_asc'), ['S3']);
    assert.equal((await search('limit=100')).body.data.pagination.limit, 50);
    assert.equal((await search()).body.data.pagination.limit, 12);
  });
});

describe('Tham số sai (400)', () => {
  const cases = [
    ['minPrice lớn hơn maxPrice', 'minPrice=3000000&maxPrice=1000000', 'maxPrice'],
    ['minArea lớn hơn maxArea', 'minArea=30&maxArea=10', 'maxArea'],
    ['giá không phải số', 'minPrice=abc', 'minPrice'],
    ['giá âm', 'maxPrice=-1', 'maxPrice'],
    ['giá có phần lẻ', 'minPrice=1.5', 'minPrice'],
    ['tiện ích sai', 'amenityIds=x', 'amenityIds'],
    ['cách sắp xếp sai', 'sort=abc', 'sort'],
    ['trang 0', 'page=0', 'page'],
    ['khu vực quá dài', `district=${'a'.repeat(101)}`, 'district'],
  ];
  for (const [name, query, field] of cases) {
    it(`${name} -> lỗi ở ${field}`, async () => {
      const res = await search(query);
      assert.equal(res.status, 400);
      assert.ok(res.body.errors[field], JSON.stringify(res.body));
    });
  }
});
