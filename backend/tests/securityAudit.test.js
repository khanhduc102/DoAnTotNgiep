// Kiểm tra bảo mật (đợt 26/11/2026), chạy trên database kiểm thử riêng. Báo cáo: docs/testing/bao-cao-bao-mat.md.
// Dữ liệu: 2 chủ trọ (A, B), 2 người thuê (A, B). Chủ trọ A có nhà, 2 phòng có tin đã duyệt; người thuê A thuê
// phòng 1 (hợp đồng, hóa đơn, bình luận); người thuê B gửi yêu cầu thuê phòng 2 (đang chờ). Chủ trọ B có một nhà riêng.
// Nhóm: 1 token giả, 2 truy cập dữ liệu người khác (IDOR), 3 gửi thêm trường để leo quyền, 4 chèn mã,
// 5 giới hạn đầu vào, 6 upload ảnh giả, 7 lộ thông tin. (Nhóm 8 XSS trên giao diện, 9 thư viện: xem báo cáo.)
const assert = require('node:assert/strict');
const fs = require('node:fs');
const jwt = require('jsonwebtoken');
const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/config/prisma');
const passwordFingerprint = require('../src/utils/passwordFingerprint');
const { AVATAR_DIR, ROOM_IMAGE_DIR, REVIEW_IMAGE_DIR } = require('../src/utils/fileStorage');
const { todayInVietnam, currentMonthKey } = require('../src/utils/dates');

const TEST_DOMAIN = '@secaudit.test.duchome.local';
const PASSWORD = 'matkhau123';
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);
const BCRYPT_HASH = /\$2[aby]\$\d{2}\$/;
const SQL_PAYLOAD = "' OR 1=1 -- ";
const XSS_PAYLOAD = '<script>window.__xss=1</script><img src=x onerror="window.__xss=1">';

const s = {};
const auth = (token) => ({ Authorization: `Bearer ${token}` });
const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const deny = (res, label) => assert.ok([403, 404].includes(res.status), `${label}: mong đợi 403/404, nhận ${res.status} ${JSON.stringify(res.body)}`);
const notServerError = (res, label) => assert.ok(res.status < 500, `${label}: lỗi máy chủ ${res.status}`);

async function register(name, role) {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ fullName: `Người ${name}`, email: `${name}${TEST_DOMAIN}`, password: PASSWORD, phone: '0912345678', role });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return { token: res.body.data.token, id: res.body.data.user.id, email: `${name}${TEST_DOMAIN}` };
}

async function createProperty(token, name) {
  const res = await request(app)
    .post('/api/properties')
    .set(auth(token))
    .send({ name, address: '1 Đường Kiểm Thử', province: 'Thành phố Đà Nẵng', ward: 'Phường Hải Châu', electricPrice: 3500, waterPrice: 15000 });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.data.id;
}

async function createRoom(token, propertyId, code) {
  const res = await request(app)
    .post('/api/rooms')
    .set(auth(token))
    .field('propertyId', String(propertyId))
    .field('code', code)
    .field('area', '20')
    .field('price', '2000000')
    .field('deposit', '2000000')
    .field('maxOccupants', '2')
    .attach('images', PNG, { filename: 'anh.png', contentType: 'image/png' });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.data.id;
}

async function createApprovedPost(token, roomId, extra = {}) {
  const res = await request(app)
    .post('/api/posts')
    .set(auth(token))
    .send({ roomId, title: `Phòng kiểm thử bảo mật ${roomId}`, description: 'Phòng sạch', ...extra });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  const approved = await request(app).patch(`/api/admin/posts/${res.body.data.id}/approve`).set(auth(s.admin));
  assert.equal(approved.status, 200, JSON.stringify(approved.body));
  return res.body.data;
}

async function cleanUp() {
  const userIds = (await prisma.user.findMany({ where: { email: { endsWith: TEST_DOMAIN } }, select: { id: true } })).map((u) => u.id);
  const roomWhere = { room: { property: { ownerId: { in: userIds } } } };
  const contractIds = (await prisma.contract.findMany({ where: { ownerId: { in: userIds } }, select: { id: true } })).map((c) => c.id);
  await prisma.invoice.deleteMany({ where: { contractId: { in: contractIds } } });
  await prisma.meterReading.deleteMany({ where: { contractId: { in: contractIds } } });
  await prisma.contract.deleteMany({ where: { id: { in: contractIds } } });
  await prisma.rentalRequest.deleteMany({ where: { OR: [{ tenantId: { in: userIds } }, roomWhere] } });
  await prisma.roomReviewImage.deleteMany({ where: { review: { OR: [{ userId: { in: userIds } }, roomWhere] } } });
  await prisma.roomReview.deleteMany({ where: { parentId: { not: null }, OR: [{ userId: { in: userIds } }, roomWhere] } });
  await prisma.roomReview.deleteMany({ where: { OR: [{ userId: { in: userIds } }, roomWhere] } });
  await prisma.post.deleteMany({ where: roomWhere });
  await prisma.roomAmenity.deleteMany({ where: roomWhere });
  await prisma.roomImage.deleteMany({ where: roomWhere });
  await prisma.room.deleteMany({ where: { property: { ownerId: { in: userIds } } } });
  await prisma.serviceFee.deleteMany({ where: { property: { ownerId: { in: userIds } } } });
  await prisma.property.deleteMany({ where: { ownerId: { in: userIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
}

beforeAll(async () => {
  await cleanUp();
  const admin = await request(app).post('/api/auth/login').send({ email: process.env.SEED_ADMIN_EMAIL, password: process.env.SEED_ADMIN_PASSWORD });
  s.admin = admin.body.data.token;
  s.ownerA = await register('owner-a', 'OWNER');
  s.ownerB = await register('owner-b', 'OWNER');
  s.tenantA = await register('tenant-a', 'TENANT');
  s.tenantB = await register('tenant-b', 'TENANT');

  s.propertyA = await createProperty(s.ownerA.token, 'Nhà A');
  s.propertyB = await createProperty(s.ownerB.token, 'Nhà B');
  s.room1 = await createRoom(s.ownerA.token, s.propertyA, 'A-01');
  s.room2 = await createRoom(s.ownerA.token, s.propertyA, 'A-02');
  // Nhóm 3: tin gửi kèm trạng thái, lượt xem tự đặt -> phải vẫn là PENDING (đọc trước khi Admin duyệt)
  const postRes = await request(app)
    .post('/api/posts')
    .set(auth(s.ownerA.token))
    .send({ roomId: s.room1, title: 'Phòng A-01', description: 'Phòng sạch', status: 'APPROVED', viewCount: 999, reviewedById: s.ownerA.id });
  assert.equal(postRes.status, 201, JSON.stringify(postRes.body));
  s.postCreated = postRes.body.data;
  s.post1 = postRes.body.data.id;
  assert.equal((await request(app).patch(`/api/admin/posts/${s.post1}/approve`).set(auth(s.admin))).status, 200);
  s.post2 = (await createApprovedPost(s.ownerA.token, s.room2)).id;

  // Người thuê A thuê phòng 1; duyệt kèm giá thuê tự đặt (nhóm 3: hợp đồng phải lấy giá của phòng)
  const req1 = await request(app)
    .post('/api/rental-requests')
    .set(auth(s.tenantA.token))
    .send({ roomId: s.room1, expectedMoveIn: addDays(todayInVietnam(), 3), note: 'Thuê dài hạn' });
  assert.equal(req1.status, 201, JSON.stringify(req1.body));
  const approve = await request(app)
    .patch(`/api/rental-requests/${req1.body.data.id}/approve`)
    .set(auth(s.ownerA.token))
    .send({ startDate: todayInVietnam(), endDate: addDays(todayInVietnam(), 365), deposit: 2000000, price: 1, status: 'TERMINATED' });
  assert.equal(approve.status, 200, JSON.stringify(approve.body));
  s.contractCreated = approve.body.data.contract;
  s.contractA = approve.body.data.contract.id;

  // Hóa đơn kèm tổng tiền, trạng thái tự đặt (nhóm 3: phải do máy chủ tính, chưa thanh toán)
  const [year, month] = currentMonthKey().split('-').map(Number);
  const invoice = await request(app)
    .post('/api/invoices')
    .set(auth(s.ownerA.token))
    .send({ contractId: s.contractA, month, year, electricOld: 100, electricNew: 150, waterOld: 10, waterNew: 14, totalAmount: 1, roomAmount: 1, status: 'PAID' });
  assert.equal(invoice.status, 201, JSON.stringify(invoice.body));
  s.invoiceCreated = invoice.body.data;
  s.invoiceA = invoice.body.data.id;

  // Bình luận của người thuê A ở phòng 1; yêu cầu đang chờ của người thuê B ở phòng 2
  const review = await request(app).post(`/api/rooms/${s.room1}/reviews`).set(auth(s.tenantA.token)).field('content', 'Phòng ổn').field('rating', '5');
  assert.equal(review.status, 201, JSON.stringify(review.body));
  s.reviewA = review.body.data.id;
  const req2 = await request(app)
    .post('/api/rental-requests')
    .set(auth(s.tenantB.token))
    .send({ roomId: s.room2, expectedMoveIn: addDays(todayInVietnam(), 5) });
  assert.equal(req2.status, 201, JSON.stringify(req2.body));
  s.requestB = req2.body.data.id;
});

afterAll(async () => {
  await cleanUp();
  await prisma.$disconnect();
});

describe('Nhóm 1 — Token giả', () => {
  const me = (token) => request(app).get('/api/users/me').set(token === undefined ? {} : { Authorization: token });

  it('sửa payload (đổi id sang người khác) nhưng giữ chữ ký cũ -> 401', async () => {
    const [header, , signature] = s.tenantA.token.split('.');
    const payload = Buffer.from(JSON.stringify({ id: s.ownerA.id, role: 'ADMIN' })).toString('base64url');
    assert.equal((await me(`Bearer ${header}.${payload}.${signature}`)).status, 401);
  });

  it('token "alg: none" (không chữ ký) -> 401', async () => {
    const header = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
    const payload = Buffer.from(JSON.stringify({ id: s.tenantA.id, role: 'ADMIN' })).toString('base64url');
    assert.equal((await me(`Bearer ${header}.${payload}.`)).status, 401);
  });

  it('token ký bằng khóa khác -> 401', async () => {
    const token = jwt.sign({ id: s.tenantA.id, role: 'TENANT' }, 'khoa-gia-mao-khong-phai-cua-he-thong-0123456789');
    assert.equal((await me(`Bearer ${token}`)).status, 401);
  });

  it('token đúng khóa nhưng đã hết hạn -> 401', async () => {
    const user = await prisma.user.findUnique({ where: { id: s.tenantA.id } });
    const token = jwt.sign(
      { id: user.id, role: user.role, pwd: passwordFingerprint(user.password), exp: Math.floor(Date.now() / 1000) - 60 },
      process.env.JWT_SECRET,
    );
    assert.equal((await me(`Bearer ${token}`)).status, 401);
  });

  it('token đúng khóa nhưng thiếu dấu vân tay mật khẩu -> 401', async () => {
    const token = jwt.sign({ id: s.tenantA.id, role: 'TENANT' }, process.env.JWT_SECRET, { expiresIn: '1h' });
    assert.equal((await me(`Bearer ${token}`)).status, 401);
  });

  it('header sai dạng (không có "Bearer", "Basic", rỗng, chuỗi rác) -> 401', async () => {
    for (const value of [s.tenantA.token, `Basic ${s.tenantA.token}`, 'Bearer', 'Bearer    ', 'Bearer abc.def.ghi']) {
      assert.equal((await me(value)).status, 401, value.slice(0, 20));
    }
  });

  it('role trong token không có tác dụng: quyền lấy theo database', async () => {
    const user = await prisma.user.findUnique({ where: { id: s.tenantA.id } });
    const token = jwt.sign({ id: user.id, role: 'ADMIN', pwd: passwordFingerprint(user.password) }, process.env.JWT_SECRET, { expiresIn: '1h' });
    assert.equal((await request(app).get('/api/admin/users').set(auth(token))).status, 403);
  });
});

describe('Nhóm 2 — Truy cập dữ liệu của người khác (IDOR)', () => {
  it('chủ trọ B không sửa / xóa được nhà, phòng, tin của chủ trọ A', async () => {
    const t = s.ownerB.token;
    deny(await request(app).put(`/api/properties/${s.propertyA}`).set(auth(t)).send({ name: 'Bị chiếm', address: 'x', province: 'Thành phố Đà Nẵng', ward: 'Phường Hải Châu', electricPrice: 1, waterPrice: 1 }), 'PUT property');
    deny(await request(app).put(`/api/rooms/${s.room2}`).set(auth(t)).field('code', 'BI-CHIEM').field('area', '20').field('price', '1').field('deposit', '1').field('maxOccupants', '1'), 'PUT room');
    deny(await request(app).patch(`/api/rooms/${s.room2}/status`).set(auth(t)).send({ status: 'RENTED' }), 'PATCH room status');
    deny(await request(app).delete(`/api/rooms/${s.room2}`).set(auth(t)), 'DELETE room');
    deny(await request(app).put(`/api/posts/${s.post2}`).set(auth(t)).send({ title: 'Bị chiếm', description: 'x' }), 'PUT post');
    deny(await request(app).delete(`/api/posts/${s.post2}`).set(auth(t)), 'DELETE post');
  });

  it('chủ trọ B không tạo được phòng trong nhà của A, không đăng tin cho phòng của A', async () => {
    const t = s.ownerB.token;
    const room = await request(app)
      .post('/api/rooms')
      .set(auth(t))
      .field('propertyId', String(s.propertyA))
      .field('code', 'B-LAN')
      .field('area', '20')
      .field('price', '1000000')
      .field('deposit', '0')
      .field('maxOccupants', '1')
      .attach('images', PNG, { filename: 'anh.png', contentType: 'image/png' });
    deny(room, 'POST room vào nhà A');
    deny(await request(app).post('/api/posts').set(auth(t)).send({ roomId: s.room2, title: 'Tin lấn', description: 'x' }), 'POST post cho phòng A');
  });

  it('chủ trọ B không duyệt / từ chối được yêu cầu thuê gửi tới chủ trọ A', async () => {
    const t = s.ownerB.token;
    deny(await request(app).patch(`/api/rental-requests/${s.requestB}/approve`).set(auth(t)).send({ startDate: todayInVietnam(), endDate: addDays(todayInVietnam(), 365), deposit: 0 }), 'approve');
    deny(await request(app).patch(`/api/rental-requests/${s.requestB}/reject`).set(auth(t)).send({ ownerReply: 'x' }), 'reject');
  });

  it('chủ trọ B không xem / lập / sửa / ghi nhận thu hóa đơn, không kết thúc hợp đồng của chủ trọ A', async () => {
    const t = s.ownerB.token;
    const [year, month] = currentMonthKey().split('-').map(Number);
    deny(await request(app).get(`/api/contracts/${s.contractA}`).set(auth(t)), 'GET contract');
    deny(await request(app).patch(`/api/contracts/${s.contractA}/terminate`).set(auth(t)).send({ endDate: todayInVietnam(), note: 'x' }), 'terminate');
    deny(await request(app).post('/api/invoices').set(auth(t)).send({ contractId: s.contractA, month, year, electricOld: 1, electricNew: 2, waterOld: 1, waterNew: 2 }), 'POST invoice');
    deny(await request(app).get(`/api/invoices/${s.invoiceA}`).set(auth(t)), 'GET invoice');
    deny(await request(app).put(`/api/invoices/${s.invoiceA}`).set(auth(t)).send({ electricNew: 999, waterNew: 999 }), 'PUT invoice');
    deny(await request(app).patch(`/api/invoices/${s.invoiceA}/pay`).set(auth(t)).send({}), 'pay invoice');
  });

  it('người thuê B không xem / kết thúc hợp đồng, không xem hóa đơn của người thuê A', async () => {
    const t = s.tenantB.token;
    deny(await request(app).get(`/api/contracts/${s.contractA}`).set(auth(t)), 'GET contract');
    deny(await request(app).patch(`/api/contracts/${s.contractA}/terminate`).set(auth(t)).send({ endDate: todayInVietnam(), note: 'x' }), 'terminate');
    deny(await request(app).get(`/api/invoices/${s.invoiceA}`).set(auth(t)), 'GET invoice');
  });

  it('người thuê A không hủy được yêu cầu thuê của người thuê B', async () => {
    deny(await request(app).delete(`/api/rental-requests/${s.requestB}`).set(auth(s.tenantA.token)), 'DELETE request');
  });

  it('người khác không sửa / xóa được bình luận của người thuê A', async () => {
    for (const t of [s.tenantB.token, s.ownerB.token, s.ownerA.token]) {
      deny(await request(app).put(`/api/reviews/${s.reviewA}`).set(auth(t)).field('content', 'Bị sửa'), 'PUT review');
      deny(await request(app).delete(`/api/reviews/${s.reviewA}`).set(auth(t)), 'DELETE review');
    }
  });

  it('người thuê B không đánh giá sao, không gửi ảnh cho phòng mình chưa thuê', async () => {
    const res = await request(app).post(`/api/rooms/${s.room1}/reviews`).set(auth(s.tenantB.token)).field('content', 'Chưa thuê').field('rating', '1');
    assert.equal(res.status, 403, JSON.stringify(res.body));
  });

  it('danh sách của B không chứa dữ liệu của A', async () => {
    const invoices = await request(app).get('/api/invoices').set(auth(s.ownerB.token));
    assert.ok(!JSON.stringify(invoices.body).includes(`"id":${s.invoiceA},`), 'hóa đơn A lọt vào danh sách của chủ trọ B');
    const received = await request(app).get('/api/rental-requests/received').set(auth(s.ownerB.token));
    assert.equal(received.body.data.items.length, 0);
    const contracts = await request(app).get('/api/contracts/mine').set(auth(s.tenantB.token));
    assert.equal(contracts.body.data.length, 0);
    const myInvoices = await request(app).get('/api/invoices/mine').set(auth(s.tenantB.token));
    assert.equal(myInvoices.body.data.items.length, 0);
  });

  it('sau tất cả các lần thử, dữ liệu của A không đổi', async () => {
    assert.equal((await prisma.property.findUnique({ where: { id: s.propertyA } })).name, 'Nhà A');
    const room2 = await prisma.room.findUnique({ where: { id: s.room2 } });
    assert.deepEqual([room2.code, room2.price, room2.status], ['A-02', 2000000, 'AVAILABLE']);
    assert.ok(await prisma.post.findUnique({ where: { id: s.post2 } }));
    assert.equal((await prisma.rentalRequest.findUnique({ where: { id: s.requestB } })).status, 'PENDING');
    assert.equal((await prisma.contract.findUnique({ where: { id: s.contractA } })).status, 'ACTIVE');
    assert.equal((await prisma.invoice.findUnique({ where: { id: s.invoiceA } })).status, 'UNPAID');
    const review = await prisma.roomReview.findUnique({ where: { id: s.reviewA } });
    assert.deepEqual([review.content, review.status], ['Phòng ổn', 'VISIBLE']);
  });
});

describe('Nhóm 3 — Gửi thêm trường để leo quyền', () => {
  it('đăng ký với vai trò ADMIN -> 400, không tạo tài khoản', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ fullName: 'Kẻ Leo Quyền', email: `leo-quyen${TEST_DOMAIN}`, password: PASSWORD, phone: '0912345678', role: 'ADMIN' });
    assert.equal(res.status, 400);
    assert.equal(await prisma.user.findUnique({ where: { email: `leo-quyen${TEST_DOMAIN}` } }), null);
  });

  it('đăng ký kèm status, avatar tự đặt -> bị bỏ qua', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ fullName: 'Thêm Trường', email: `them-truong${TEST_DOMAIN}`, password: PASSWORD, phone: '0912345678', role: 'TENANT', status: 'LOCKED', avatar: 'https://evil.example/x.png' });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    const user = await prisma.user.findUnique({ where: { email: `them-truong${TEST_DOMAIN}` } });
    assert.deepEqual([user.role, user.status, user.avatar], ['TENANT', 'ACTIVE', null]);
  });

  it('PUT /users/me kèm role, status, email, password -> không đổi được', async () => {
    const res = await request(app)
      .put('/api/users/me')
      .set(auth(s.tenantB.token))
      .send({ fullName: 'Người tenant-b', phone: '0912345678', role: 'ADMIN', status: 'ACTIVE', email: `doi-email${TEST_DOMAIN}`, password: 'matkhaumoi1' });
    notServerError(res, 'PUT /users/me');
    const user = await prisma.user.findUnique({ where: { id: s.tenantB.id } });
    assert.deepEqual([user.role, user.email], ['TENANT', s.tenantB.email]);
    const login = await request(app).post('/api/auth/login').send({ email: s.tenantB.email, password: PASSWORD });
    assert.equal(login.status, 200, 'mật khẩu cũ phải vẫn dùng được');
  });

  it('JSON có "__proto__" (prototype pollution) -> không lỗi, không leo quyền', async () => {
    const res = await request(app)
      .put('/api/users/me')
      .set({ ...auth(s.tenantB.token), 'Content-Type': 'application/json' })
      .send('{"fullName":"Người tenant-b","phone":"0912345678","__proto__":{"role":"ADMIN"},"constructor":{"prototype":{"isAdmin":true}}}');
    notServerError(res, '__proto__');
    assert.equal({}.role, undefined);
    assert.equal({}.isAdmin, undefined);
    assert.equal((await request(app).get('/api/admin/users').set(auth(s.tenantB.token))).status, 403);
  });

  it('tạo tin kèm status APPROVED, viewCount -> vẫn chờ duyệt, lượt xem 0', () => {
    assert.equal(s.postCreated.status, 'PENDING');
    assert.ok(!s.postCreated.viewCount, `viewCount = ${s.postCreated.viewCount}`);
  });

  it('duyệt yêu cầu kèm price, status tự đặt -> hợp đồng lấy giá phòng, đang hiệu lực', () => {
    assert.equal(s.contractCreated.price, 2000000);
    assert.equal(s.contractCreated.status, 'ACTIVE');
  });

  it('lập hóa đơn kèm totalAmount, roomAmount, status PAID -> máy chủ tự tính, chưa thanh toán', () => {
    assert.equal(s.invoiceCreated.roomAmount, 2000000);
    assert.equal(s.invoiceCreated.totalAmount, 2000000 + 50 * 3500 + 4 * 15000);
    assert.equal(s.invoiceCreated.status, 'UNPAID');
  });

  it('chủ trọ A không chuyển được phòng sang nhà của chủ trọ B', async () => {
    const res = await request(app)
      .put(`/api/rooms/${s.room2}`)
      .set(auth(s.ownerA.token))
      .field('propertyId', String(s.propertyB))
      .field('code', 'A-02')
      .field('area', '20')
      .field('price', '2000000')
      .field('deposit', '2000000')
      .field('maxOccupants', '2');
    notServerError(res, 'PUT room propertyId');
    assert.equal((await prisma.room.findUnique({ where: { id: s.room2 } })).propertyId, s.propertyA);
  });
});

describe('Nhóm 4 — Chèn mã (SQL, script)', () => {
  it('chuỗi SQL ở các tham số tìm phòng -> 200/400, không lỗi máy chủ, không lộ thêm phòng', async () => {
    const queries = [
      { province: SQL_PAYLOAD },
      { ward: "x' UNION SELECT password FROM users -- " },
      { district: '%' },
      { sort: 'price_asc; DROP TABLE users' },
      { page: '1 OR 1=1' },
      { limit: '1; SELECT 1' },
      { minPrice: '0 OR 1=1' },
      { amenityIds: '1) OR (1=1' },
      { amenityIds: '[1,2]' },
      { 'province[$ne]': 'x' },
    ];
    for (const query of queries) {
      const res = await request(app).get('/api/rooms').query(query);
      notServerError(res, JSON.stringify(query));
      if (res.status === 200) assert.ok(!JSON.stringify(res.body).includes('password'));
    }
    const like = await request(app).get('/api/rooms').query({ province: '%' });
    assert.equal(like.status, 200);
    assert.equal(like.body.data.items.length, 0, '"%" không được khớp mọi tỉnh');
  });

  it('chuỗi SQL ở bộ lọc trang Admin, hóa đơn, yêu cầu thuê -> không lỗi máy chủ', async () => {
    const calls = [
      request(app).get('/api/admin/users').query({ q: SQL_PAYLOAD, role: "ADMIN' --", status: '1=1' }).set(auth(s.admin)),
      request(app).get('/api/admin/posts').query({ status: SQL_PAYLOAD, page: '-1' }).set(auth(s.admin)),
      request(app).get('/api/admin/reviews').query({ status: SQL_PAYLOAD }).set(auth(s.admin)),
      request(app).get('/api/invoices').query({ status: SQL_PAYLOAD, month: '1 OR 1=1', year: "2026'", contractId: '1 OR 1=1' }).set(auth(s.ownerA.token)),
      request(app).get('/api/rental-requests/received').query({ status: SQL_PAYLOAD, roomId: '1 OR 1=1' }).set(auth(s.ownerA.token)),
      request(app).get('/api/statistics/owner').query({ from: SQL_PAYLOAD, months: '1;DROP' }).set(auth(s.ownerA.token)),
    ];
    for (const res of await Promise.all(calls)) notServerError(res, res.req.path);
  });

  it('id không phải số ở đường dẫn -> 400/404, không lỗi máy chủ', async () => {
    for (const id of ['1 OR 1=1', "1'", '../../etc/passwd', '-1', '1.5', '99999999999999999999', '0x1']) {
      const encoded = encodeURIComponent(id);
      notServerError(await request(app).get(`/api/rooms/${encoded}`), `rooms/${id}`);
      notServerError(await request(app).get(`/api/contracts/${encoded}`).set(auth(s.ownerA.token)), `contracts/${id}`);
      notServerError(await request(app).get(`/api/invoices/${encoded}`).set(auth(s.ownerA.token)), `invoices/${id}`);
    }
  });

  it('chuỗi script / SQL được lưu nguyên dạng chữ (giao diện tự thoát ký tự)', async () => {
    const res = await request(app)
      .put('/api/users/me')
      .set(auth(s.tenantB.token))
      .send({ fullName: 'Người tenant-b', phone: '0912345678', bio: `${XSS_PAYLOAD}${SQL_PAYLOAD}` });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.data.bio, `${XSS_PAYLOAD}${SQL_PAYLOAD}`.trim()); // máy chủ chỉ cắt khoảng trắng hai đầu
    assert.ok(await prisma.user.findUnique({ where: { id: s.ownerA.id } }), 'bảng users còn nguyên');
  });
});

describe('Nhóm 5 — Giới hạn đầu vào', () => {
  // BM-01 (đã sửa 26/11/2026): trước đây trả 500 "Lỗi máy chủ"
  it('JSON quá lớn (> 100 KB) -> 413 kèm câu báo, không phải lỗi máy chủ', async () => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: 'a@b.c', password: 'x'.repeat(200 * 1024) });
    assert.equal(res.status, 413, `nhận ${res.status} ${JSON.stringify(res.body)}`);
    assert.equal(res.body.message, 'Dữ liệu gửi lên quá lớn');
  });

  it('JSON sai cú pháp -> 400', async () => {
    const res = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{"email": "a@b.c",');
    assert.equal(res.status, 400);
  });

  it('limit rất lớn ở mọi danh sách -> bị chặn trần 50', async () => {
    const lists = [
      request(app).get('/api/rooms').query({ limit: 100000 }),
      request(app).get('/api/admin/users').query({ limit: 100000 }).set(auth(s.admin)),
      request(app).get('/api/admin/posts').query({ limit: 100000 }).set(auth(s.admin)),
      request(app).get('/api/admin/reviews').query({ limit: 100000 }).set(auth(s.admin)),
      request(app).get('/api/invoices').query({ limit: 100000 }).set(auth(s.ownerA.token)),
      request(app).get('/api/rental-requests/received').query({ limit: 100000 }).set(auth(s.ownerA.token)),
      request(app).get('/api/rental-requests/mine').query({ limit: 100000 }).set(auth(s.tenantA.token)),
      request(app).get(`/api/rooms/${s.room1}/reviews`).query({ limit: 100000 }),
    ];
    for (const res of await Promise.all(lists)) {
      assert.equal(res.status, 200, `${res.req.path}: ${res.status}`);
      const { pagination, items } = res.body.data;
      if (pagination) assert.ok(pagination.limit <= 50, `${res.req.path}: limit ${pagination.limit}`);
      if (items) assert.ok(items.length <= 50, res.req.path);
    }
  });

  it('số âm, số quá lớn, kiểu sai trong form -> 400, không lỗi máy chủ', async () => {
    const t = s.ownerA.token;
    const bad = [
      request(app).get('/api/rooms').query({ minPrice: -1 }),
      request(app).get('/api/rooms').query({ maxPrice: '1e309' }),
      request(app).get('/api/rooms').query({ page: 0 }),
      request(app).post('/api/properties').set(auth(t)).send({ name: 'x', address: 'x', province: 'Thành phố Đà Nẵng', ward: 'Phường Hải Châu', electricPrice: -5, waterPrice: 1e20 }),
      request(app).post('/api/properties').set(auth(t)).send({ name: ['mảng'], address: { a: 1 }, province: 123, ward: null, electricPrice: '1;DROP', waterPrice: true }),
      request(app).post('/api/rental-requests').set(auth(s.tenantB.token)).send({ roomId: 'abc', expectedMoveIn: '2026-02-31', note: 'x'.repeat(5000) }),
    ];
    for (const res of await Promise.all(bad)) {
      notServerError(res, `${res.req.method} ${res.req.path}`);
      assert.equal(res.status, 400, `${res.req.method} ${res.req.path}: ${res.status} ${JSON.stringify(res.body)}`);
    }
  });
});

describe('Nhóm 6 — Upload ảnh giả', () => {
  const uploadAvatar = (buffer, filename, contentType) =>
    request(app)
      .put('/api/users/me')
      .set(auth(s.tenantB.token))
      .field('fullName', 'Người tenant-b')
      .field('phone', '0912345678')
      .attach('avatar', buffer, { filename, contentType });

  it('ảnh SVG (có thể chứa script) -> 400', async () => {
    const svg = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
    assert.equal((await uploadAvatar(svg, 'a.svg', 'image/svg+xml')).status, 400);
  });

  it('file .html khai báo đúng loại text/html -> 400', async () => {
    assert.equal((await uploadAvatar(Buffer.from('<h1>x</h1>'), 'a.html', 'text/html')).status, 400);
  });

  it('tên file chứa "../" -> tên lưu do máy chủ đặt, không thoát khỏi thư mục ảnh', async () => {
    const res = await uploadAvatar(PNG, '../../../evil.png', 'image/png');
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.match(res.body.data.avatar, /^\/uploads\/avatars\/avatar-\d+-\d+\.png$/);
  });

  it('ảnh đã lưu được trả về với Content-Type ảnh kèm nosniff (trình duyệt không đoán thành trang HTML)', async () => {
    const res = await uploadAvatar(PNG, 'anh.png', 'image/png');
    assert.equal(res.status, 200, JSON.stringify(res.body));
    const served = await request(app).get(res.body.data.avatar);
    assert.equal(served.status, 200);
    assert.match(served.headers['content-type'], /^image\/png/);
    assert.equal(served.headers['x-content-type-options'], 'nosniff');
  });

  // BM-02 (đã sửa 26/11/2026): trước đây máy chủ chỉ tin loại file trình duyệt khai báo, file HTML khai image/png vẫn
  // được lưu. Nay đọc vài byte đầu: phải là PNG, JPEG hoặc WebP; sai thì xóa mọi file của request, báo 400 ở đúng trường.
  it('ảnh đại diện: file HTML khai là image/png -> 400, file bị xóa, ảnh cũ giữ nguyên', async () => {
    const before = fs.readdirSync(AVATAR_DIR).length;
    const oldAvatar = (await prisma.user.findUnique({ where: { id: s.tenantB.id } })).avatar;
    const res = await uploadAvatar(Buffer.from('<html><script>alert(1)</script></html>'), 'gia.png', 'image/png');
    assert.equal(res.status, 400, JSON.stringify(res.body));
    assert.equal(res.body.errors.avatar, 'Ảnh đại diện chỉ nhận JPG, PNG hoặc WEBP');
    assert.equal(fs.readdirSync(AVATAR_DIR).length, before);
    assert.equal((await prisma.user.findUnique({ where: { id: s.tenantB.id } })).avatar, oldAvatar);
  });

  it('ảnh phòng: 1 ảnh thật + 1 file giả -> 400, phòng không được tạo, cả hai file bị xóa', async () => {
    const before = fs.readdirSync(ROOM_IMAGE_DIR).length;
    const res = await request(app)
      .post('/api/rooms')
      .set(auth(s.ownerA.token))
      .field('propertyId', String(s.propertyA))
      .field('code', 'A-GIA')
      .field('area', '20')
      .field('price', '2000000')
      .field('deposit', '0')
      .field('maxOccupants', '2')
      .attach('images', PNG, { filename: 'that.png', contentType: 'image/png' })
      .attach('images', Buffer.from('MZ file chạy đổi đuôi'), { filename: 'gia.jpg', contentType: 'image/jpeg' });
    assert.equal(res.status, 400, JSON.stringify(res.body));
    assert.equal(res.body.errors.images, 'Ảnh phòng chỉ nhận JPG, PNG hoặc WEBP');
    assert.equal(fs.readdirSync(ROOM_IMAGE_DIR).length, before);
    assert.equal(await prisma.room.count({ where: { propertyId: s.propertyA, code: 'A-GIA' } }), 0);
  });

  it('ảnh đánh giá: file giả khai image/webp -> 400, bình luận không được tạo, file bị xóa', async () => {
    const before = fs.readdirSync(REVIEW_IMAGE_DIR).length;
    const reviews = await prisma.roomReview.count({ where: { roomId: s.room1 } });
    const res = await request(app)
      .post(`/api/rooms/${s.room1}/reviews`)
      .set(auth(s.tenantA.token))
      .field('content', 'Ảnh giả')
      .attach('photos', Buffer.from('<svg onload="alert(1)">'), { filename: 'gia.webp', contentType: 'image/webp' });
    assert.equal(res.status, 400, JSON.stringify(res.body));
    assert.equal(res.body.errors.photos, 'Ảnh thực tế chỉ nhận JPG, PNG hoặc WEBP');
    assert.equal(fs.readdirSync(REVIEW_IMAGE_DIR).length, before);
    assert.equal(await prisma.roomReview.count({ where: { roomId: s.room1 } }), reviews);
  });

  it('file rỗng khai là ảnh -> 400', async () => {
    assert.equal((await uploadAvatar(Buffer.alloc(0), 'rong.png', 'image/png')).status, 400);
  });

  it('ảnh thật bị đặt sai đuôi (JPEG khai PNG, WebP khai JPEG) vẫn được nhận', async () => {
    const jpeg = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(16)]);
    const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.from([0x10, 0, 0, 0]), Buffer.from('WEBPVP8 '), Buffer.alloc(8)]);
    assert.equal((await uploadAvatar(jpeg, 'anh.png', 'image/png')).status, 200);
    assert.equal((await uploadAvatar(webp, 'anh.jpg', 'image/jpeg')).status, 200);
  });
});

describe('Nhóm 7 — Lộ thông tin', () => {
  it('không API nào trả mật khẩu băm', async () => {
    const calls = [
      request(app).post('/api/auth/login').send({ email: s.tenantA.email, password: PASSWORD }),
      request(app).get('/api/auth/me').set(auth(s.tenantA.token)),
      request(app).get('/api/users/me').set(auth(s.tenantA.token)),
      request(app).get('/api/rooms'),
      request(app).get(`/api/rooms/${s.room1}`),
      request(app).get(`/api/rooms/${s.room1}/reviews`),
      request(app).get('/api/rental-requests/received').set(auth(s.ownerA.token)),
      request(app).get('/api/rental-requests/mine').set(auth(s.tenantB.token)),
      request(app).get(`/api/contracts/${s.contractA}`).set(auth(s.tenantA.token)),
      request(app).get('/api/contracts/mine').set(auth(s.ownerA.token)),
      request(app).get('/api/contracts/active').set(auth(s.ownerA.token)),
      request(app).get(`/api/invoices/${s.invoiceA}`).set(auth(s.tenantA.token)),
      request(app).get('/api/admin/users').set(auth(s.admin)),
      request(app).get(`/api/admin/posts/${s.post1}`).set(auth(s.admin)),
      request(app).get('/api/admin/reviews').set(auth(s.admin)),
    ];
    for (const res of await Promise.all(calls)) {
      const body = JSON.stringify(res.body);
      assert.ok(!BCRYPT_HASH.test(body), `${res.req.path} trả mật khẩu băm`);
      assert.ok(!/"password"\s*:/.test(body), `${res.req.path} có trường password`);
    }
  });

  it('trang công khai (tìm phòng, chi tiết phòng, bình luận) không lộ email', async () => {
    for (const res of await Promise.all([
      request(app).get('/api/rooms'),
      request(app).get(`/api/rooms/${s.room1}`),
      request(app).get(`/api/rooms/${s.room1}/reviews`),
    ])) {
      const body = JSON.stringify(res.body);
      assert.ok(!body.includes(TEST_DOMAIN), `${res.req.path} lộ email`);
      assert.ok(!/"email"\s*:/.test(body), `${res.req.path} có trường email`);
    }
  });

  it('đăng nhập sai email và sai mật khẩu: cùng mã lỗi, cùng câu báo', async () => {
    const wrongEmail = await request(app).post('/api/auth/login').send({ email: `khong-co${TEST_DOMAIN}`, password: PASSWORD });
    const wrongPassword = await request(app).post('/api/auth/login').send({ email: s.tenantA.email, password: 'saimatkhau1' });
    assert.equal(wrongEmail.status, wrongPassword.status);
    assert.equal(wrongEmail.body.message, wrongPassword.body.message);
  });

  it('quên mật khẩu với email có và không có: cùng mã, cùng câu báo', async () => {
    const exists = await request(app).post('/api/auth/forgot-password').send({ email: s.tenantA.email });
    const missing = await request(app).post('/api/auth/forgot-password').send({ email: `khong-co${TEST_DOMAIN}` });
    assert.equal(exists.status, missing.status);
    assert.equal(exists.body.message, missing.body.message);
  });

  it('hợp đồng, hóa đơn không tồn tại và của người khác: cùng trả 404 (không dò được id)', async () => {
    const other = await request(app).get(`/api/contracts/${s.contractA}`).set(auth(s.tenantB.token));
    const missing = await request(app).get('/api/contracts/999999999').set(auth(s.tenantB.token));
    assert.deepEqual([other.status, other.body.message], [missing.status, missing.body.message]);
    const otherInvoice = await request(app).get(`/api/invoices/${s.invoiceA}`).set(auth(s.tenantB.token));
    const missingInvoice = await request(app).get('/api/invoices/999999999').set(auth(s.tenantB.token));
    assert.deepEqual([otherInvoice.status, otherInvoice.body.message], [missingInvoice.status, missingInvoice.body.message]);
  });

  it('lỗi máy chủ và route lạ không lộ stack, tên thư viện', async () => {
    const res = await request(app).get('/api/khong-ton-tai');
    assert.equal(res.status, 404);
    assert.ok(!/at |node_modules|prisma|express/i.test(JSON.stringify(res.body)));
    assert.equal(res.headers['x-powered-by'], undefined);
  });
});
