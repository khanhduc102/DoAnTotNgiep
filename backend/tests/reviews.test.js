// Test UC-21 Bình luận và đánh giá phòng:
//   GET/POST /api/rooms/:id/reviews, PUT/DELETE /api/reviews/:id, GET /api/admin/reviews, PATCH /api/admin/reviews/:id/status
// Chạy: npm test (database kiểm thử riêng <tên>_test, ảnh lưu ở uploads-test, tự xóa dữ liệu sau khi chạy)
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const app = require('../src/app');
const prisma = require('../src/config/prisma');
const { UPLOAD_ROOT } = require('../src/utils/fileStorage');

const TEST_DOMAIN = '@review.test.duchome.local';
// Tỉnh riêng để lọc trang tìm phòng chỉ ra phòng của file test này
const PROVINCE = 'Tỉnh Thử Đánh Giá';

// Ảnh PNG 1x1 pixel
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

let server;
let baseUrl;
const tokens = {};
const ids = {};

async function api(method, url, { token, json, form } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let body;
  if (json !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(json);
  } else if (form) {
    body = form;
  }
  const res = await fetch(`${baseUrl}/api${url}`, { method, headers, body });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

// Form multipart: các trường chữ + photos ảnh PNG
function reviewForm(fields, photos = 0) {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined) form.append(key, String(value));
  }
  for (let i = 0; i < photos; i += 1) form.append('photos', new Blob([PNG], { type: 'image/png' }), `that-${i}.png`);
  return form;
}

const fileOf = (url) => path.join(UPLOAD_ROOT, 'reviews', path.basename(url));
const post = (roomId, token, fields, photos) => api('POST', `/rooms/${roomId}/reviews`, { token, form: reviewForm(fields, photos) });

async function register(name, role) {
  const res = await fetch(`${baseUrl}/api/auth/register`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ fullName: `Người ${name}`, email: `${name}${Date.now()}${TEST_DOMAIN}`, password: 'matkhau123', phone: '0912345678', role }),
  });
  return JSON.parse(await res.text()).data;
}

async function room(code, { approved = true } = {}) {
  const created = await prisma.room.create({
    data: { propertyId: ids.property, code, area: 20, price: 2000000, deposit: 2000000, maxOccupants: 2 },
  });
  await prisma.post.create({
    data: { roomId: created.id, title: `Phòng ${code} thử đánh giá`, status: approved ? 'APPROVED' : 'PENDING', publishedAt: approved ? new Date() : null },
  });
  return created;
}

const contract = (roomId, tenant, status) =>
  prisma.contract.create({
    data: {
      code: `HD-REVIEW-${roomId}-${tenant}-${Date.now()}`,
      roomId,
      tenantId: ids[tenant],
      ownerId: ids.ownerA,
      startDate: new Date('2025-01-01'),
      endDate: new Date('2027-01-01'),
      price: 2000000,
      deposit: 2000000,
      status,
    },
  });

async function cleanUp() {
  const users = await prisma.user.findMany({ where: { email: { endsWith: TEST_DOMAIN } }, select: { id: true } });
  const userIds = users.map((u) => u.id);
  const roomWhere = { property: { ownerId: { in: userIds } } };
  await prisma.roomReview.deleteMany({ where: { room: roomWhere, parentId: { not: null } } });
  await prisma.roomReview.deleteMany({ where: { room: roomWhere } });
  await prisma.contract.deleteMany({ where: { ownerId: { in: userIds } } });
  await prisma.post.deleteMany({ where: { room: roomWhere } });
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
  // renter: hợp đồng đã kết thúc; living: đang thuê; guest: chưa từng thuê
  for (const [name, role] of [['ownerA', 'OWNER'], ['ownerB', 'OWNER'], ['renter', 'TENANT'], ['living', 'TENANT'], ['guest', 'TENANT']]) {
    const account = await register(name, role);
    tokens[name] = account.token;
    ids[name] = account.user.id;
  }
  const admin = await api('POST', '/auth/login', { json: { email: process.env.SEED_ADMIN_EMAIL, password: process.env.SEED_ADMIN_PASSWORD } });
  tokens.admin = admin.body.data.token;

  const property = await prisma.property.create({
    data: { ownerId: ids.ownerA, name: 'Nhà thử đánh giá', address: '1 Đường Thử', province: PROVINCE, ward: 'Phường Thử', electricPrice: 3500, waterPrice: 15000 },
  });
  ids.property = property.id;
  ids.room = (await room('DG-01')).id;
  ids.hiddenRoom = (await room('DG-02', { approved: false })).id;
  await contract(ids.room, 'renter', 'TERMINATED');
  await contract(ids.room, 'living', 'ACTIVE');
});

afterAll(async () => {
  await cleanUp();
  server.close();
  await prisma.$disconnect();
});

describe('UC-21 Bình luận và đánh giá phòng', () => {
  it('chưa có bình luận: công khai, tổng hợp rỗng', async () => {
    const res = await api('GET', `/rooms/${ids.room}/reviews`);
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.data.summary, { average: null, ratingCount: 0, distribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 }, commentCount: 0 });
    assert.deepEqual(res.body.data.items, []);
  });

  it('người chưa thuê: bình luận được (201) nhưng không chấm sao, không gửi ảnh (403, ảnh tải lên bị xóa)', async () => {
    const ok = await post(ids.room, tokens.guest, { content: 'Phòng có gần chợ không ạ?' });
    assert.equal(ok.status, 201, JSON.stringify(ok.body));
    assert.equal(ok.body.data.author.badge, 'MEMBER');
    assert.equal(ok.body.data.rating, null);
    ids.question = ok.body.data.id;

    assert.equal((await post(ids.room, tokens.guest, { content: 'Chấm sao', rating: 5 })).status, 403);
    const before = fs.existsSync(path.join(UPLOAD_ROOT, 'reviews')) ? fs.readdirSync(path.join(UPLOAD_ROOT, 'reviews')).length : 0;
    assert.equal((await post(ids.room, tokens.guest, { content: 'Gửi ảnh' }, 1)).status, 403);
    assert.equal(fs.readdirSync(path.join(UPLOAD_ROOT, 'reviews')).length, before);
  });

  it('người đã thuê (hợp đồng đã kết thúc): chấm sao + ảnh thực tế (201); đánh giá lần 2 (409); dữ liệu sai (400)', async () => {
    const res = await post(ids.room, tokens.renter, { content: 'Phòng sạch, chủ trọ dễ tính', rating: 4 }, 2);
    assert.equal(res.status, 201, JSON.stringify(res.body));
    assert.equal(res.body.data.author.badge, 'RENTER');
    assert.equal(res.body.data.rating, 4);
    assert.equal(res.body.data.images.length, 2);
    for (const image of res.body.data.images) assert.ok(fs.existsSync(fileOf(image.url)));
    ids.review = res.body.data.id;
    ids.reviewImages = res.body.data.images;

    const again = await post(ids.room, tokens.renter, { content: 'Đánh giá thêm', rating: 5 });
    assert.equal(again.status, 409);
    // Vẫn bình luận thêm được khi không chấm sao
    assert.equal((await post(ids.room, tokens.renter, { content: 'Bổ sung: wifi mạnh' })).status, 201);

    const empty = await post(ids.room, tokens.renter, { content: '   ', rating: 9 });
    assert.equal(empty.status, 400);
    assert.ok(empty.body.errors.content);
    assert.ok(empty.body.errors.rating);
    assert.equal((await post(ids.room, tokens.renter, { content: 'x'.repeat(1001) })).status, 400);
    const tooMany = await post(ids.room, tokens.living, { content: 'Nhiều ảnh', rating: 5 }, 6);
    assert.equal(tooMany.status, 400);
    assert.match(tooMany.body.errors.photos, /Tối đa 5 ảnh/);
  });

  it('chủ của phòng chỉ trả lời (201), không tự đánh giá (403); chủ trọ khác (403); trả lời không kèm sao (400), không trả lời câu trả lời (404)', async () => {
    assert.equal((await post(ids.room, tokens.ownerA, { content: 'Phòng tôi tốt lắm', rating: 5 })).status, 403);
    assert.equal((await post(ids.room, tokens.ownerA, { content: 'Tự khen' })).status, 403);

    const reply = await post(ids.room, tokens.ownerA, { content: 'Cách chợ Hàn 500 m bạn nhé', parentId: ids.question });
    assert.equal(reply.status, 201, JSON.stringify(reply.body));
    assert.equal(reply.body.data.author.badge, 'OWNER');
    assert.equal(reply.body.data.parentId, ids.question);
    ids.reply = reply.body.data.id;

    assert.equal((await post(ids.room, tokens.ownerB, { content: 'Ghé phòng tôi', parentId: ids.question })).status, 403);
    assert.equal((await post(ids.room, tokens.guest, { content: 'Cảm ơn', parentId: ids.question, rating: 5 })).status, 400);
    assert.equal((await post(ids.room, tokens.guest, { content: 'Trả lời câu trả lời', parentId: ids.reply })).status, 404);
    // Người thuê khác cũng trả lời được
    assert.equal((await post(ids.room, tokens.guest, { content: 'Cảm ơn chủ trọ', parentId: ids.question })).status, 201);
  });

  it('danh sách: điểm trung bình, phân bố sao, mới nhất trước, trả lời lồng bên dưới, không lộ email/số điện thoại', async () => {
    const res = await api('GET', `/rooms/${ids.room}/reviews`);
    const { summary, items, pagination } = res.body.data;
    assert.deepEqual(summary, { average: 4, ratingCount: 1, distribution: { 1: 0, 2: 0, 3: 0, 4: 1, 5: 0 }, commentCount: 3 });
    assert.equal(pagination.total, 3);
    assert.deepEqual(items.map((item) => item.content), ['Bổ sung: wifi mạnh', 'Phòng sạch, chủ trọ dễ tính', 'Phòng có gần chợ không ạ?']);
    const question = items[2];
    assert.deepEqual(question.replies.map((reply) => reply.content), ['Cách chợ Hàn 500 m bạn nhé', 'Cảm ơn chủ trọ']);
    assert.deepEqual(Object.keys(question.author).sort(), ['avatar', 'badge', 'fullName', 'id']);

    const page2 = await api('GET', `/rooms/${ids.room}/reviews?limit=2&page=2`);
    assert.deepEqual(page2.body.data.items.map((item) => item.id), [ids.question]);
    assert.equal((await api('GET', `/rooms/${ids.room}/reviews?page=0`)).status, 400);
  });

  it('có token: trả quyền người đang xem (đã thuê, chủ phòng, đánh giá đã có dù ở trang sau); khách / token sai: viewer null', async () => {
    const list = (token, query = '') => api('GET', `/rooms/${ids.room}/reviews${query}`, { token });
    assert.equal((await list()).body.data.viewer, null);
    const badToken = await list('token-sai');
    assert.equal(badToken.status, 200);
    assert.equal(badToken.body.data.viewer, null);

    // Đánh giá của renter là mục thứ 2 (mới nhất trước); trang 1 chỉ 1 mục vẫn biết đã chấm sao
    const renter = (await list(tokens.renter, '?limit=1')).body.data;
    assert.equal(renter.items.some((item) => item.id === ids.review), false);
    assert.deepEqual(renter.viewer, { canComment: true, isRenter: true, isRoomOwner: false, ratedReviewId: ids.review });

    assert.deepEqual((await list(tokens.guest)).body.data.viewer, { canComment: true, isRenter: false, isRoomOwner: false, ratedReviewId: null });
    assert.deepEqual((await list(tokens.ownerA)).body.data.viewer, { canComment: false, isRenter: false, isRoomOwner: true, ratedReviewId: null });
    assert.equal((await list(tokens.ownerB)).body.data.viewer.isRoomOwner, false);
  });

  it('phòng chưa có tin đã duyệt hoặc không tồn tại: 404', async () => {
    assert.equal((await api('GET', `/rooms/${ids.hiddenRoom}/reviews`)).status, 404);
    assert.equal((await post(ids.hiddenRoom, tokens.guest, { content: 'Xin chào' })).status, 404);
    assert.equal((await api('GET', '/rooms/999999999/reviews')).status, 404);
  });

  it('sửa: chỉ người viết (403 nếu không phải); đổi nội dung, số sao, bỏ ảnh (file bị xóa), thêm ảnh; quá 5 ảnh (400)', async () => {
    const other = await api('PUT', `/reviews/${ids.review}`, { token: tokens.guest, form: reviewForm({ content: 'Sửa giúp' }) });
    assert.equal(other.status, 403);

    const [removed, kept] = ids.reviewImages;
    const res = await api('PUT', `/reviews/${ids.review}`, {
      token: tokens.renter,
      form: reviewForm({ content: 'Phòng sạch, chủ trọ rất dễ tính', rating: 5, removeImageIds: `[${removed.id}]` }, 1),
    });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.data.rating, 5);
    assert.equal(res.body.data.content, 'Phòng sạch, chủ trọ rất dễ tính');
    assert.deepEqual(res.body.data.images.map((image) => image.id).slice(0, 1), [kept.id]);
    assert.equal(res.body.data.images.length, 2);
    assert.equal(fs.existsSync(fileOf(removed.url)), false);

    const tooMany = await api('PUT', `/reviews/${ids.review}`, { token: tokens.renter, form: reviewForm({ content: 'Thêm ảnh', rating: 5 }, 4) });
    assert.equal(tooMany.status, 400);
    // Người chưa thuê không thêm sao vào bình luận cũ được
    const addStar = await api('PUT', `/reviews/${ids.question}`, { token: tokens.guest, form: reviewForm({ content: 'Phòng có gần chợ không ạ?', rating: 5 }) });
    assert.equal(addStar.status, 403);
  });

  it('trang tìm phòng hiện điểm sao trung bình và số đánh giá của phòng', async () => {
    const res = await api('GET', `/rooms?province=${encodeURIComponent(PROVINCE)}`);
    const item = res.body.data.items.find((room) => room.id === ids.room);
    assert.deepEqual(item.rating, { average: 5, count: 1 });
  });

  it('Admin ẩn bình luận: không còn ở danh sách công khai; lọc được bình luận đã ẩn; hiện lại; trạng thái sai (400)', async () => {
    const hide = await api('PATCH', `/admin/reviews/${ids.question}/status`, { token: tokens.admin, json: { status: 'HIDDEN' } });
    assert.equal(hide.status, 200);
    const publicList = (await api('GET', `/rooms/${ids.room}/reviews`)).body.data;
    assert.equal(publicList.summary.commentCount, 2);
    assert.ok(!publicList.items.some((item) => item.id === ids.question));

    const hidden = await api('GET', '/admin/reviews?status=HIDDEN', { token: tokens.admin });
    const row = hidden.body.data.items.find((item) => item.id === ids.question);
    assert.equal(row.room.code, 'DG-01');
    assert.ok(row.author.email.endsWith(TEST_DOMAIN));

    assert.equal((await api('PATCH', `/admin/reviews/${ids.question}/status`, { token: tokens.admin, json: { status: 'XOA' } })).status, 400);
    assert.equal((await api('PATCH', '/admin/reviews/999999999/status', { token: tokens.admin, json: { status: 'HIDDEN' } })).status, 404);
    assert.equal((await api('GET', '/admin/reviews?status=XOA', { token: tokens.admin })).status, 400);
    await api('PATCH', `/admin/reviews/${ids.question}/status`, { token: tokens.admin, json: { status: 'VISIBLE' } });
    assert.equal((await api('GET', `/rooms/${ids.room}/reviews`)).body.data.summary.commentCount, 3);
  });

  it('xóa: chỉ người viết; xóa bình luận gốc thì xóa cả câu trả lời và file ảnh', async () => {
    assert.equal((await api('DELETE', `/reviews/${ids.question}`, { token: tokens.ownerA })).status, 403);
    assert.equal((await api('DELETE', `/reviews/${ids.question}`, { token: tokens.guest })).status, 200);
    assert.equal(await prisma.roomReview.count({ where: { parentId: ids.question } }), 0);

    const review = await prisma.roomReview.findUnique({ where: { id: ids.review }, include: { images: true } });
    assert.equal((await api('DELETE', `/reviews/${ids.review}`, { token: tokens.renter })).status, 200);
    for (const image of review.images) assert.equal(fs.existsSync(fileOf(image.url)), false);
    assert.equal((await api('DELETE', `/reviews/${ids.review}`, { token: tokens.renter })).status, 404);
  });

  it('người đang thuê (hợp đồng hiệu lực) cũng đánh giá được; chủ trọ xóa phòng thì bình luận của phòng bị xóa theo', async () => {
    const res = await post(ids.room, tokens.living, { content: 'Đang ở, rất ổn', rating: 5 }, 1);
    assert.equal(res.status, 201);

    // Phòng chưa có lịch sử thuê nhưng đã có bình luận: xóa phòng vẫn được, bình luận và ảnh bị xóa theo
    const extra = await room('DG-03');
    const comment = await post(extra.id, tokens.guest, { content: 'Phòng này còn không?' });
    assert.equal(comment.status, 201);
    const del = await api('DELETE', `/rooms/${extra.id}`, { token: tokens.ownerA });
    assert.equal(del.status, 200, JSON.stringify(del.body));
    assert.equal(await prisma.roomReview.count({ where: { roomId: extra.id } }), 0);
  });
});
