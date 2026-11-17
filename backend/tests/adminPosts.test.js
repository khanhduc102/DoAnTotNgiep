// Test UC-07 Kiểm duyệt tin đăng: /api/admin/posts (danh sách, chi tiết, duyệt, từ chối, xử lý đồng thời).
// Chạy: npm test (database kiểm thử riêng <tên>_test, tự xóa dữ liệu test sau khi chạy)
const assert = require('node:assert/strict');
const app = require('../src/app');
const prisma = require('../src/config/prisma');

// Đuôi email riêng: các file test khác chạy song song và tự xóa dữ liệu của mình
const TEST_DOMAIN = '@review.test.duchome.local';

let server;
let baseUrl;
const tokens = {};
let ownerId;
let property;
let roomSeq = 0;

async function api(method, path, { token, json } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (json !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(`${baseUrl}/api${path}`, { method, headers, body: json === undefined ? undefined : JSON.stringify(json) });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

const approve = (id, token = tokens.admin) => api('PATCH', `/admin/posts/${id}/approve`, { token });
const reject = (id, reason, token = tokens.admin) => api('PATCH', `/admin/posts/${id}/reject`, { token, json: { reason } });

// Tạo phòng (kèm 2 ảnh, 2 tiện ích) và một tin chờ duyệt của chủ trọ test, thẳng bằng Prisma
async function createPendingPost(title = 'Tin chờ duyệt', createdAt = new Date()) {
  roomSeq += 1;
  const amenities = await prisma.amenity.findMany({ take: 2, orderBy: { id: 'asc' } });
  const room = await prisma.room.create({
    data: {
      propertyId: property.id,
      code: `R${roomSeq}`,
      area: 20,
      price: 2000000,
      deposit: 1000000,
      maxOccupants: 2,
      images: { create: [{ url: '/uploads/rooms/khong-co-1.png', sortOrder: 0 }, { url: '/uploads/rooms/khong-co-2.png', sortOrder: 1 }] },
      amenities: { create: amenities.map((a) => ({ amenityId: a.id })) },
    },
  });
  return prisma.post.create({ data: { roomId: room.id, title, status: 'PENDING', createdAt } });
}

async function register(name, role) {
  const res = await api('POST', '/auth/register', {
    json: { fullName: name, email: `${name}${Date.now()}${TEST_DOMAIN}`, password: 'matkhau123', phone: '0912345678', role },
  });
  return res.body.data;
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

  const owner = await register('owner', 'OWNER');
  const tenant = await register('tenant', 'TENANT');
  const admin = await api('POST', '/auth/login', {
    json: { email: process.env.SEED_ADMIN_EMAIL, password: process.env.SEED_ADMIN_PASSWORD },
  });
  Object.assign(tokens, { owner: owner.token, tenant: tenant.token, admin: admin.body.data.token });
  tokens.adminId = admin.body.data.user.id;
  ownerId = owner.user.id;
  property = await prisma.property.create({
    data: {
      ownerId,
      name: 'Nhà trọ Kiểm Duyệt',
      address: '1 Lê Duẩn',
      province: 'Đà Nẵng',
      district: 'Hải Châu',
      ward: 'Thạch Thang',
      electricPrice: 3500,
      waterPrice: 15000,
      serviceFees: { create: [{ name: 'Wifi', price: 100000, unit: 'tháng' }] },
    },
  });
});

afterAll(async () => {
  await cleanUp();
  server.close();
  await prisma.$disconnect();
});

describe('Phân quyền /api/admin/posts', () => {
  it('không có token (401); OWNER và TENANT gọi cả 4 endpoint (403)', async () => {
    const post = await createPendingPost();
    assert.equal((await api('GET', '/admin/posts')).status, 401);
    for (const token of [tokens.owner, tokens.tenant]) {
      assert.equal((await api('GET', '/admin/posts', { token })).status, 403);
      assert.equal((await api('GET', `/admin/posts/${post.id}`, { token })).status, 403);
      assert.equal((await approve(post.id, token)).status, 403);
      assert.equal((await reject(post.id, 'Lý do', token)).status, 403);
    }
    assert.equal((await prisma.post.findUnique({ where: { id: post.id } })).status, 'PENDING');
  });
});

describe('Hàng đợi GET /api/admin/posts', () => {
  it('mặc định chỉ tin chờ duyệt, tin cũ nhất lên đầu, có chủ trọ', async () => {
    const older = await createPendingPost('Tin cũ hơn', new Date('2000-01-01'));
    const newer = await createPendingPost('Tin mới hơn', new Date('2000-01-02'));
    const res = await api('GET', '/admin/posts?limit=50', { token: tokens.admin });
    assert.equal(res.status, 200);
    const { items } = res.body.data;
    assert.ok(items.every((post) => post.status === 'PENDING'));
    const ids = items.map((post) => post.id);
    assert.ok(ids.indexOf(older.id) !== -1 && ids.indexOf(older.id) < ids.indexOf(newer.id));
    const item = items.find((post) => post.id === older.id);
    assert.equal(item.owner.id, ownerId);
    assert.equal(item.owner.password, undefined);
    assert.equal(item.room.coverImage, '/uploads/rooms/khong-co-1.png');
  });

  it('phân trang nhất quán; lọc APPROVED, ALL; trạng thái sai (400)', async () => {
    const page = await api('GET', '/admin/posts?limit=1', { token: tokens.admin });
    const { pagination } = page.body.data;
    assert.equal(page.body.data.items.length, 1);
    assert.equal(pagination.limit, 1);
    assert.equal(pagination.totalPages, pagination.total);

    const post = await createPendingPost('Sẽ được duyệt');
    await approve(post.id);
    const approved = await api('GET', '/admin/posts?status=APPROVED&limit=50', { token: tokens.admin });
    assert.ok(approved.body.data.items.every((p) => p.status === 'APPROVED'));
    assert.ok(approved.body.data.items.some((p) => p.id === post.id));

    // ALL gồm mọi trạng thái: có cả tin vừa duyệt lẫn tin đang chờ của file này
    // (không so tổng toàn bảng vì dữ liệu của file test khác có thể thay đổi giữa hai lần gọi)
    const pending = await createPendingPost('Vẫn chờ duyệt');
    const all = await api('GET', '/admin/posts?status=ALL&limit=50', { token: tokens.admin });
    const allIds = all.body.data.items.map((p) => p.id);
    assert.ok(allIds.includes(post.id) && allIds.includes(pending.id));
    assert.ok(all.body.data.pagination.total >= all.body.data.items.length);
    assert.equal((await api('GET', '/admin/posts?status=XYZ', { token: tokens.admin })).status, 400);
    assert.equal((await api('GET', '/admin/posts?page=0', { token: tokens.admin })).status, 400);
  });
});

describe('Chi tiết GET /api/admin/posts/:id', () => {
  it('có ảnh, tiện ích, phí dịch vụ, chủ trọ và không có mật khẩu', async () => {
    const post = await createPendingPost('Xem chi tiết');
    const res = await api('GET', `/admin/posts/${post.id}`, { token: tokens.admin });
    assert.equal(res.status, 200);
    const detail = res.body.data;
    assert.equal(detail.room.images.length, 2);
    assert.equal(detail.room.amenities.length, 2);
    assert.equal(detail.property.serviceFees.length, 1);
    assert.equal(detail.owner.id, ownerId);
    assert.ok(detail.owner.phone);
    assert.equal(detail.owner.password, undefined);
    assert.equal(JSON.stringify(detail).includes('password'), false);
  });

  it('không tồn tại hoặc id sai (404)', async () => {
    assert.equal((await api('GET', '/admin/posts/999999', { token: tokens.admin })).status, 404);
    assert.equal((await api('GET', '/admin/posts/abc', { token: tokens.admin })).status, 404);
  });
});

describe('Duyệt và từ chối', () => {
  it('duyệt: APPROVED, có publishedAt, reviewedBy là admin', async () => {
    const post = await createPendingPost();
    const res = await approve(post.id);
    assert.equal(res.status, 200);
    assert.equal(res.body.data.status, 'APPROVED');
    assert.ok(res.body.data.publishedAt);
    assert.equal(res.body.data.reviewedBy.id, tokens.adminId);
    const saved = await prisma.post.findUnique({ where: { id: post.id } });
    assert.equal(saved.reviewedById, tokens.adminId);
    assert.ok(saved.publishedAt);
  });

  it('duyệt lại tin đã duyệt (409); từ chối tin đã duyệt (409)', async () => {
    const post = await createPendingPost();
    await approve(post.id);
    const again = await approve(post.id);
    assert.equal(again.status, 409);
    assert.equal(again.body.message, 'Tin đã được xử lý trước đó (hiện: Đã duyệt)');
    assert.equal((await reject(post.id, 'Muộn rồi')).status, 409);
  });

  it('từ chối thiếu lý do, chỉ khoảng trắng, quá 191 ký tự (400) và tin vẫn chờ duyệt', async () => {
    const post = await createPendingPost();
    for (const reason of [undefined, '   ', 'a'.repeat(192)]) {
      const res = await reject(post.id, reason);
      assert.equal(res.status, 400);
      assert.ok(res.body.errors.reason);
    }
    assert.equal((await prisma.post.findUnique({ where: { id: post.id } })).status, 'PENDING');
  });

  it('từ chối có lý do: REJECTED, lưu lý do, không có publishedAt; OWNER thấy lý do ở "Tin của tôi"', async () => {
    const post = await createPendingPost('Tin bị từ chối');
    const res = await reject(post.id, '  Ảnh mờ, vui lòng chụp lại  ');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.status, 'REJECTED');
    assert.equal(res.body.data.rejectReason, 'Ảnh mờ, vui lòng chụp lại');
    assert.equal(res.body.data.publishedAt, null);

    const mine = await api('GET', '/posts/mine?status=REJECTED', { token: tokens.owner });
    const item = mine.body.data.items.find((p) => p.id === post.id);
    assert.equal(item.rejectReason, 'Ảnh mờ, vui lòng chụp lại');
  });

  it('OWNER sửa tin bị từ chối: quay lại hàng đợi, Admin duyệt được', async () => {
    const post = await createPendingPost('Gửi lại');
    await reject(post.id, 'Thiếu mô tả');
    const edited = await api('PUT', `/posts/${post.id}`, { token: tokens.owner, json: { title: 'Gửi lại', description: 'Đã bổ sung' } });
    assert.equal(edited.body.data.status, 'PENDING');
    const queue = await api('GET', '/admin/posts?limit=50', { token: tokens.admin });
    assert.ok(queue.body.data.items.some((p) => p.id === post.id));
    assert.equal((await approve(post.id)).status, 200);
  });

  it('OWNER gửi lại tin bị từ chối mà không đổi tiêu đề/mô tả (chỉ sửa ảnh): vẫn về chờ duyệt', async () => {
    const post = await createPendingPost('Chỉ sửa ảnh');
    await reject(post.id, 'Ảnh tối');
    const resent = await api('PUT', `/posts/${post.id}`, { token: tokens.owner, json: { title: 'Chỉ sửa ảnh' } });
    assert.equal(resent.status, 200);
    assert.equal(resent.body.data.status, 'PENDING');
    assert.equal(resent.body.data.rejectReason, null);
  });

  it('tin đã duyệt mà lưu không đổi gì thì vẫn giữ trạng thái đã duyệt', async () => {
    const post = await createPendingPost('Giữ nguyên');
    await approve(post.id);
    const saved = await api('PUT', `/posts/${post.id}`, { token: tokens.owner, json: { title: 'Giữ nguyên' } });
    assert.equal(saved.body.data.status, 'APPROVED');
  });

  it('duyệt / từ chối tin không tồn tại (404)', async () => {
    assert.equal((await approve(999999)).status, 404);
    assert.equal((await reject(999999, 'Lý do')).status, 404);
  });
});

describe('Hai Admin xử lý cùng lúc', () => {
  it('nhiều lệnh duyệt đồng thời (5 tin x 3 lệnh): mỗi tin đúng một 200, còn lại 409', async () => {
    for (let i = 0; i < 5; i += 1) {
      const post = await createPendingPost();
      const results = await Promise.all([approve(post.id), approve(post.id), approve(post.id)]);
      assert.deepEqual(results.map((r) => r.status).sort(), [200, 409, 409]);
    }
  });

  it('duyệt và từ chối đồng thời: đúng một 200, một 409, trạng thái khớp lệnh thắng', async () => {
    const post = await createPendingPost();
    const [approved, rejected] = await Promise.all([approve(post.id), reject(post.id, 'Trùng lặp')]);
    assert.deepEqual([approved.status, rejected.status].sort(), [200, 409]);
    const winner = approved.status === 200 ? 'APPROVED' : 'REJECTED';
    assert.equal((await prisma.post.findUnique({ where: { id: post.id } })).status, winner);
  });
});
