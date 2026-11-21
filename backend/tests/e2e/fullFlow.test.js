// Kịch bản xuyên suốt bằng API (Supertest), chạy trên database kiểm thử riêng:
// OWNER đăng ký -> tạo nhà, phòng (có ảnh), tin -> ADMIN duyệt -> TENANT tìm, xem, gửi yêu cầu
// -> OWNER duyệt, có hợp đồng -> nhập chỉ số, tạo hóa đơn -> ghi nhận thanh toán -> thống kê đúng số.
// Các bước phụ thuộc nhau nên chạy theo thứ tự trong một describe; bước trước lỗi thì các bước sau dừng.
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../../src/app');
const prisma = require('../../src/config/prisma');
const { todayInVietnam, currentMonthKey } = require('../../src/utils/dates');

const TEST_DOMAIN = '@fullflow.test.duchome.local';
const DISTRICT = 'Quận Xuyên Suốt';
const PASSWORD = 'matkhau123';
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64',
);

// Số liệu tính tay: phòng 2.500.000; điện 50 kWh x 3.500 = 175.000; nước 4 m³ x 15.000 = 60.000;
// phí dịch vụ Wifi 100.000 + Rác 20.000 = 120.000 -> tổng 2.855.000
const EXPECTED = { roomAmount: 2500000, electricAmount: 175000, waterAmount: 60000, otherFees: 120000, totalAmount: 2855000 };

const state = {};
const auth = (token) => ({ Authorization: `Bearer ${token}` });
const addDays = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);

async function cleanUp() {
  const users = await prisma.user.findMany({ where: { email: { endsWith: TEST_DOMAIN } }, select: { id: true } });
  const userIds = users.map((u) => u.id);
  const contractIds = (await prisma.contract.findMany({ where: { ownerId: { in: userIds } }, select: { id: true } })).map((c) => c.id);
  await prisma.invoice.deleteMany({ where: { contractId: { in: contractIds } } });
  await prisma.meterReading.deleteMany({ where: { contractId: { in: contractIds } } });
  await prisma.contract.deleteMany({ where: { id: { in: contractIds } } });
  await prisma.rentalRequest.deleteMany({ where: { tenantId: { in: userIds } } });
  await prisma.post.deleteMany({ where: { room: { property: { ownerId: { in: userIds } } } } });
  await prisma.roomAmenity.deleteMany({ where: { room: { property: { ownerId: { in: userIds } } } } });
  await prisma.roomImage.deleteMany({ where: { room: { property: { ownerId: { in: userIds } } } } });
  await prisma.room.deleteMany({ where: { property: { ownerId: { in: userIds } } } });
  await prisma.serviceFee.deleteMany({ where: { property: { ownerId: { in: userIds } } } });
  await prisma.property.deleteMany({ where: { ownerId: { in: userIds } } });
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
}

beforeAll(async () => {
  await cleanUp();
  const admin = await request(app)
    .post('/api/auth/login')
    .send({ email: process.env.SEED_ADMIN_EMAIL, password: process.env.SEED_ADMIN_PASSWORD });
  state.adminToken = admin.body.data.token;
  // Số liệu toàn hệ thống trước kịch bản (để so phần chênh lệch ở bước cuối)
  state.adminBefore = (await request(app).get('/api/statistics/admin').set(auth(state.adminToken))).body.data;
});

afterAll(async () => {
  await cleanUp();
  await prisma.$disconnect();
});

describe('Kịch bản xuyên suốt: đăng tin -> thuê -> hóa đơn -> thanh toán -> thống kê', () => {
  it('1. OWNER đăng ký tài khoản (UC-01)', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ fullName: 'Chủ Trọ Xuyên Suốt', email: `owner${TEST_DOMAIN}`, password: PASSWORD, phone: '0905111222', role: 'OWNER' });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    assert.equal(res.body.data.user.role, 'OWNER');
    state.ownerToken = res.body.data.token;
  });

  it('2. OWNER tạo nhà trọ kèm đơn giá điện nước, phí dịch vụ (UC-15)', async () => {
    const res = await request(app)
      .post('/api/properties')
      .set(auth(state.ownerToken))
      .send({
        name: 'Nhà trọ Xuyên Suốt',
        address: '1 Đường Kiểm Thử',
        province: 'Thành phố Đà Nẵng',
        // Quận/huyện không bắt buộc nữa; kịch bản vẫn gửi một giá trị riêng để lọc trang tìm phòng chỉ ra phòng của mình
        district: DISTRICT,
        ward: 'Phường Hải Châu',
        electricPrice: 3500,
        waterPrice: 15000,
        serviceFees: [
          { name: 'Wifi', price: 100000, unit: 'tháng' },
          { name: 'Rác', price: 20000, unit: 'tháng' },
        ],
      });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    state.propertyId = res.body.data.id;
  });

  it('3. OWNER tạo phòng có 2 ảnh và tiện nghi (UC-15)', async () => {
    const amenities = (await request(app).get('/api/amenities').set(auth(state.ownerToken))).body.data;
    const res = await request(app)
      .post('/api/rooms')
      .set(auth(state.ownerToken))
      .field('propertyId', String(state.propertyId))
      .field('code', 'XS-01')
      .field('area', '22')
      .field('price', '2500000')
      .field('deposit', '2500000')
      .field('maxOccupants', '2')
      .field('amenityIds', JSON.stringify(amenities.slice(0, 2).map((a) => a.id)))
      .attach('images', PNG, { filename: 'anh-1.png', contentType: 'image/png' })
      .attach('images', PNG, { filename: 'anh-2.png', contentType: 'image/png' });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    assert.equal(res.body.data.images.length, 2);
    state.roomId = res.body.data.id;
  });

  it('4. OWNER đăng tin, tin ở trạng thái chờ duyệt và chưa hiện khi tìm kiếm (UC-15, UC-11)', async () => {
    const res = await request(app)
      .post('/api/posts')
      .set(auth(state.ownerToken))
      .send({ roomId: state.roomId, title: 'Phòng XS-01 gần trung tâm', description: 'Phòng mới, sạch sẽ' });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    assert.equal(res.body.data.status, 'PENDING');
    state.postId = res.body.data.id;
    const search = await request(app).get('/api/rooms').query({ district: DISTRICT });
    assert.equal(search.body.data.items.length, 0);
  });

  it('5. ADMIN thấy tin trong hàng đợi và duyệt (UC-07)', async () => {
    const queue = await request(app).get('/api/admin/posts').set(auth(state.adminToken));
    assert.equal(queue.status, 200);
    assert.ok(queue.body.data.items.some((post) => post.id === state.postId));
    const res = await request(app).patch(`/api/admin/posts/${state.postId}/approve`).set(auth(state.adminToken));
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.data.status, 'APPROVED');
  });

  it('6. TENANT đăng ký, tìm thấy phòng theo quận (UC-01, UC-11)', async () => {
    const reg = await request(app)
      .post('/api/auth/register')
      .send({ fullName: 'Người Thuê Xuyên Suốt', email: `tenant${TEST_DOMAIN}`, password: PASSWORD, phone: '0905333444', role: 'TENANT' });
    assert.equal(reg.status, 201, JSON.stringify(reg.body));
    // Đăng nhập lại bằng mật khẩu vừa đăng ký (UC-02)
    const login = await request(app).post('/api/auth/login').send({ email: `tenant${TEST_DOMAIN}`, password: PASSWORD });
    assert.equal(login.status, 200);
    state.tenantToken = login.body.data.token;
    const search = await request(app).get('/api/rooms').query({ district: DISTRICT });
    assert.equal(search.status, 200);
    assert.deepEqual(search.body.data.items.map((room) => room.id), [state.roomId]);
  });

  it('7. TENANT xem chi tiết phòng: đủ ảnh, giá, phí dịch vụ; lượt xem tăng (UC-12)', async () => {
    const res = await request(app).get(`/api/rooms/${state.roomId}`);
    assert.equal(res.status, 200);
    const room = res.body.data;
    assert.equal(room.images.length, 2);
    assert.equal(room.price, 2500000);
    assert.equal(room.property.serviceFees.length, 2);
    assert.equal(room.post.viewCount, 1);
  });

  it('8. TENANT gửi yêu cầu thuê và thấy yêu cầu ở trạng thái chờ (UC-03, UC-13)', async () => {
    const res = await request(app)
      .post('/api/rental-requests')
      .set(auth(state.tenantToken))
      .send({ roomId: state.roomId, expectedMoveIn: addDays(todayInVietnam(), 3), note: 'Tôi muốn thuê dài hạn' });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    state.requestId = res.body.data.id;
    const mine = await request(app).get('/api/rental-requests/mine').set(auth(state.tenantToken));
    assert.equal(mine.body.data.items[0].status, 'PENDING');
  });

  it('9. OWNER duyệt yêu cầu: có hợp đồng, phòng ĐÃ THUÊ, phòng biến khỏi tìm kiếm (UC-04)', async () => {
    const received = await request(app).get('/api/rental-requests/received').set(auth(state.ownerToken));
    assert.ok(received.body.data.items.some((item) => item.id === state.requestId));
    const res = await request(app)
      .patch(`/api/rental-requests/${state.requestId}/approve`)
      .set(auth(state.ownerToken))
      .send({ startDate: todayInVietnam(), endDate: addDays(todayInVietnam(), 365), deposit: 2500000, ownerReply: 'Mời bạn qua ký hợp đồng' });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    const { request: approved, contract } = res.body.data;
    assert.equal(approved.status, 'APPROVED');
    assert.match(contract.code, /^HD-\d{6}-\d{4,}$/);
    assert.equal(contract.price, 2500000);
    state.contractId = contract.id;
    const detail = await request(app).get(`/api/rooms/${state.roomId}`);
    assert.equal(detail.body.data.status, 'RENTED');
    const search = await request(app).get('/api/rooms').query({ district: DISTRICT });
    assert.equal(search.body.data.items.length, 0);
  });

  it('10. TENANT thấy hợp đồng của mình (UC-14)', async () => {
    const res = await request(app).get('/api/contracts/mine').set(auth(state.tenantToken));
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.data.map((c) => [c.id, c.status]), [[state.contractId, 'ACTIVE']]);
  });

  it('11. OWNER nhập chỉ số tháng này, hóa đơn đúng số tính tay (UC-05)', async () => {
    const [year, month] = currentMonthKey().split('-').map(Number);
    const res = await request(app)
      .post('/api/invoices')
      .set(auth(state.ownerToken))
      .send({ contractId: state.contractId, month, year, electricOld: 100, electricNew: 150, waterOld: 10, waterNew: 14 });
    assert.equal(res.status, 201, JSON.stringify(res.body));
    const invoice = res.body.data;
    for (const [key, value] of Object.entries(EXPECTED)) assert.equal(invoice[key], value, key);
    assert.equal(invoice.status, 'UNPAID');
    state.invoiceId = invoice.id;
  });

  it('12. TENANT thấy hóa đơn chưa thanh toán và tổng nợ (UC-14)', async () => {
    const res = await request(app).get('/api/invoices/mine').set(auth(state.tenantToken));
    assert.equal(res.status, 200);
    assert.equal(res.body.data.items[0].id, state.invoiceId);
    assert.equal(res.body.data.summary.unpaidAmount, EXPECTED.totalAmount);
  });

  it('13. OWNER ghi nhận thanh toán; TENANT thấy ĐÃ THANH TOÁN, hết nợ (UC-06, UC-14)', async () => {
    const res = await request(app).patch(`/api/invoices/${state.invoiceId}/pay`).set(auth(state.ownerToken)).send({});
    assert.equal(res.status, 200, JSON.stringify(res.body));
    assert.equal(res.body.data.status, 'PAID');
    const again = await request(app).patch(`/api/invoices/${state.invoiceId}/pay`).set(auth(state.ownerToken)).send({});
    assert.equal(again.status, 409);
    const mine = await request(app).get('/api/invoices/mine').set(auth(state.tenantToken));
    assert.equal(mine.body.data.items[0].status, 'PAID');
    assert.equal(mine.body.data.summary.unpaidAmount, 0);
  });

  it('14. Thống kê OWNER: doanh thu tháng này đúng, công nợ 0, lấp đầy 100% (UC-09)', async () => {
    const res = await request(app).get('/api/statistics/owner').set(auth(state.ownerToken));
    assert.equal(res.status, 200);
    const { revenue, debt, occupancy, rentalRequests } = res.body.data;
    assert.equal(revenue.total, EXPECTED.totalAmount);
    assert.equal(revenue.invoiceCount, 1);
    assert.deepEqual(revenue.breakdown, {
      roomAmount: EXPECTED.roomAmount,
      electricAmount: EXPECTED.electricAmount,
      waterAmount: EXPECTED.waterAmount,
      otherFees: EXPECTED.otherFees,
    });
    assert.equal(revenue.monthly.find((row) => row.month === currentMonthKey()).total, EXPECTED.totalAmount);
    assert.equal(debt.total, 0);
    assert.deepEqual([occupancy.rentedRooms, occupancy.totalRooms, occupancy.rate], [1, 1, 100]);
    assert.equal(rentalRequests.APPROVED, 1);
  });

  it('15. Thống kê ADMIN tăng đúng phần của kịch bản (UC-09)', async () => {
    const after = (await request(app).get('/api/statistics/admin').set(auth(state.adminToken))).body.data;
    const before = state.adminBefore;
    assert.equal(after.transactionValue.total - before.transactionValue.total, EXPECTED.totalAmount);
    assert.equal(after.transactionValue.invoiceCount - before.transactionValue.invoiceCount, 1);
    assert.equal(after.users.byRole.OWNER - before.users.byRole.OWNER, 1);
    assert.equal(after.users.byRole.TENANT - before.users.byRole.TENANT, 1);
    assert.equal(after.posts.byStatus.APPROVED - before.posts.byStatus.APPROVED, 1);
    assert.equal(after.contracts.active - before.contracts.active, 1);
  });
});
