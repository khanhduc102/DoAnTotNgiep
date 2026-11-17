// Test UC-04 Duyệt / từ chối yêu cầu thuê và tự tạo hợp đồng: PATCH /api/rental-requests/:id/approve|reject.
// Chạy: npm test (database kiểm thử riêng <tên>_test, tự xóa dữ liệu test sau khi chạy)
const assert = require('node:assert/strict');
const app = require('../src/app');
const prisma = require('../src/config/prisma');
const rentalRequestService = require('../src/services/RentalRequestService');

const { todayInVietnam, contractCodePrefix } = rentalRequestService;

// Đuôi email riêng: các file test khác chạy song song và tự xóa dữ liệu của mình
const TEST_DOMAIN = '@approval.test.duchome.local';
const PROVINCE = `Tỉnh Duyệt Thuê ${Date.now()}`;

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

const APPROVAL = () => ({ startDate: dayFromToday(5), endDate: dayFromToday(370), deposit: 4000000, ownerReply: 'Mời bạn qua ký hợp đồng' });
const approve = (id, json = APPROVAL(), token = tokens.ownerA) => api('PATCH', `/rental-requests/${id}/approve`, { token, json });
const reject = (id, ownerReply, token = tokens.ownerA) =>
  api('PATCH', `/rental-requests/${id}/reject`, { token, json: ownerReply === undefined ? {} : { ownerReply } });

async function register(name, role) {
  const res = await api('POST', '/auth/register', {
    json: { fullName: `Người ${name}`, email: `${name}${Date.now()}${TEST_DOMAIN}`, password: 'matkhau123', phone: '0912345678', role },
  });
  return res.body.data;
}

// Phòng còn trống có tin đã duyệt của ownerA (giá 3.500.000, cọc 3.500.000)
async function createRoom() {
  roomSeq += 1;
  const room = await prisma.room.create({
    data: { propertyId: ids.property, code: `AP${roomSeq}`, area: 25, price: 3500000, deposit: 3500000, maxOccupants: 2 },
  });
  await prisma.post.create({ data: { roomId: room.id, title: `Tin AP${roomSeq}`, status: 'APPROVED', publishedAt: new Date() } });
  return room;
}

// Người thuê gửi yêu cầu qua API (đúng luồng UC-03)
async function sendRequest(roomId, token = tokens.tenantA) {
  const res = await api('POST', '/rental-requests', { token, json: { roomId, expectedMoveIn: dayFromToday(3) } });
  assert.equal(res.status, 201, JSON.stringify(res.body));
  return res.body.data;
}

const findRequest = (id) => prisma.rentalRequest.findUnique({ where: { id } });
const findRoom = (id) => prisma.room.findUnique({ where: { id } });
const contractsOf = (roomId) => prisma.contract.findMany({ where: { roomId } });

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
  for (const [name, role] of [['ownerA', 'OWNER'], ['ownerB', 'OWNER'], ['tenantA', 'TENANT'], ['tenantB', 'TENANT'], ['tenantC', 'TENANT']]) {
    const account = await register(name, role);
    tokens[name] = account.token;
    ids[name] = account.user.id;
  }
  const property = await prisma.property.create({
    data: {
      ownerId: ids.ownerA,
      name: 'Nhà Duyệt Thuê',
      address: '9 Bạch Đằng',
      province: PROVINCE,
      district: 'Hải Châu',
      ward: 'Thạch Thang',
      electricPrice: 3500,
      waterPrice: 15000,
    },
  });
  ids.property = property.id;
});

afterAll(async () => {
  await cleanUp();
  server.close();
  await prisma.$disconnect();
});

describe('Duyệt yêu cầu', () => {
  it('duyệt: yêu cầu ĐÃ DUYỆT, hợp đồng đúng giá/cọc/ngày, phòng ĐÃ THUÊ, mất khỏi tìm kiếm', async () => {
    const room = await createRoom();
    const request = await sendRequest(room.id);
    const before = await api('GET', `/rooms?province=${encodeURIComponent(PROVINCE)}&limit=50`);
    assert.ok(before.body.data.items.some((item) => item.id === room.id));

    const res = await approve(request.id);
    assert.equal(res.status, 200, JSON.stringify(res.body));
    const { request: approved, contract } = res.body.data;
    assert.equal(approved.status, 'APPROVED');
    assert.equal(approved.ownerReply, 'Mời bạn qua ký hợp đồng');
    assert.ok(approved.respondedAt);
    assert.equal(approved.contractId, contract.id);
    assert.equal(approved.contractCode, contract.code);
    assert.match(contract.code, new RegExp(`^${contractCodePrefix()}\\d{4,}$`));
    assert.equal(res.body.message, `Đã duyệt yêu cầu và tạo hợp đồng ${contract.code}`);
    assert.deepEqual(
      { roomId: contract.roomId, tenantId: contract.tenantId, ownerId: contract.ownerId, price: contract.price, deposit: contract.deposit },
      { roomId: room.id, tenantId: ids.tenantA, ownerId: ids.ownerA, price: 3500000, deposit: 4000000 },
    );
    assert.equal(contract.startDate, dayFromToday(5));
    assert.equal(contract.endDate, dayFromToday(370));
    assert.equal(contract.status, 'ACTIVE');

    assert.equal((await findRequest(request.id)).status, 'APPROVED');
    assert.equal((await findRoom(room.id)).status, 'RENTED');
    assert.equal((await contractsOf(room.id)).length, 1);
    const after = await api('GET', `/rooms?province=${encodeURIComponent(PROVINCE)}&limit=50`);
    assert.ok(!after.body.data.items.some((item) => item.id === room.id));
  });

  it('người thuê thấy ĐÃ DUYỆT kèm mã hợp đồng trong "Yêu cầu của tôi"; chủ trọ cũng thấy mã', async () => {
    const room = await createRoom();
    const request = await sendRequest(room.id);
    const { contract } = (await approve(request.id)).body.data;
    const mine = await api('GET', `/rental-requests/mine?roomId=${room.id}`, { token: tokens.tenantA });
    assert.equal(mine.body.data.items[0].status, 'APPROVED');
    assert.equal(mine.body.data.items[0].contractCode, contract.code);
    const received = await api('GET', '/rental-requests/received?status=APPROVED&limit=50', { token: tokens.ownerA });
    assert.equal(received.body.data.items.find((r) => r.id === request.id).contractCode, contract.code);
  });

  it('phương án A: các yêu cầu đang chờ khác của phòng tự bị từ chối "Phòng đã có người thuê"', async () => {
    const room = await createRoom();
    const first = await sendRequest(room.id, tokens.tenantA);
    const second = await sendRequest(room.id, tokens.tenantB);
    assert.equal((await approve(first.id)).status, 200);

    const other = await findRequest(second.id);
    assert.equal(other.status, 'REJECTED');
    assert.equal(other.ownerReply, 'Phòng đã có người thuê');
    assert.ok(other.respondedAt);
    const again = await approve(second.id);
    assert.equal(again.status, 409);
    assert.equal(again.body.message, 'Yêu cầu đã được xử lý trước đó');
  });

  it('duyệt lại (409); từ chối yêu cầu đã duyệt (409); hợp đồng không bị tạo thêm', async () => {
    const room = await createRoom();
    const request = await sendRequest(room.id);
    assert.equal((await approve(request.id)).status, 200);
    assert.equal((await approve(request.id)).status, 409);
    assert.equal((await reject(request.id, 'Đổi ý')).status, 409);
    assert.equal((await contractsOf(room.id)).length, 1);
  });

  it('mã hợp đồng tăng dần trong tháng', async () => {
    const codes = [];
    for (let i = 0; i < 2; i += 1) {
      const room = await createRoom();
      const request = await sendRequest(room.id);
      codes.push((await approve(request.id)).body.data.contract.code);
    }
    const [a, b] = codes.map((code) => Number(code.slice(contractCodePrefix().length)));
    assert.ok(b > a, `${codes}`);
  });

  const invalidCases = [
    ['ngày kết thúc trước ngày bắt đầu', { startDate: dayFromToday(10), endDate: dayFromToday(5) }, 'endDate'],
    ['ngày kết thúc bằng ngày bắt đầu', { startDate: dayFromToday(10), endDate: dayFromToday(10) }, 'endDate'],
    ['hợp đồng quá 5 năm', { startDate: dayFromToday(1), endDate: dayFromToday(1 + 365 * 5 + 5) }, 'endDate'],
    ['ngày bắt đầu trong quá khứ', { startDate: dayFromToday(-1) }, 'startDate'],
    ['ngày sai định dạng', { startDate: '01/12/2026' }, 'startDate'],
    ['tiền cọc âm', { deposit: -1 }, 'deposit'],
    ['thiếu tiền cọc', { deposit: undefined }, 'deposit'],
    ['lời nhắn quá 191 ký tự', { ownerReply: 'a'.repeat(192) }, 'ownerReply'],
  ];
  for (const [name, overrides, field] of invalidCases) {
    it(`${name} (400, lỗi ở ${field}); yêu cầu và phòng không đổi`, async () => {
      const room = await createRoom();
      const request = await sendRequest(room.id);
      const res = await approve(request.id, { ...APPROVAL(), ...overrides });
      assert.equal(res.status, 400);
      assert.ok(res.body.errors[field], JSON.stringify(res.body));
      assert.equal((await findRequest(request.id)).status, 'PENDING');
      assert.equal((await findRoom(room.id)).status, 'AVAILABLE');
    });
  }

  it('phòng đã chuyển sang ĐÃ THUÊ (chủ trọ tự đổi) thì không duyệt được (409), yêu cầu vẫn chờ', async () => {
    const room = await createRoom();
    const request = await sendRequest(room.id);
    await prisma.room.update({ where: { id: room.id }, data: { status: 'RENTED' } });
    const res = await approve(request.id);
    assert.equal(res.status, 409);
    assert.equal(res.body.message, 'Phòng đã có người thuê, không thể duyệt yêu cầu này');
    assert.equal((await findRequest(request.id)).status, 'PENDING');
    assert.equal((await contractsOf(room.id)).length, 0);
  });

  it('người thuê bị khóa thì không duyệt được (409), vẫn từ chối được', async () => {
    const room = await createRoom();
    const request = await sendRequest(room.id, tokens.tenantC);
    await prisma.user.update({ where: { id: ids.tenantC }, data: { status: 'LOCKED' } });
    try {
      const res = await approve(request.id);
      assert.equal(res.status, 409);
      assert.equal(res.body.message, 'Tài khoản người thuê đang bị khóa, không thể duyệt');
      assert.equal((await reject(request.id, 'Tài khoản đang bị khóa')).status, 200);
    } finally {
      await prisma.user.update({ where: { id: ids.tenantC }, data: { status: 'ACTIVE' } });
    }
  });
});

describe('Từ chối yêu cầu', () => {
  it('thiếu lời phản hồi, toàn khoảng trắng, quá 191 ký tự (400); yêu cầu vẫn chờ', async () => {
    const room = await createRoom();
    const request = await sendRequest(room.id);
    for (const reply of [undefined, '   ', 'a'.repeat(192)]) {
      const res = await reject(request.id, reply);
      assert.equal(res.status, 400);
      assert.ok(res.body.errors.ownerReply);
    }
    assert.equal((await findRequest(request.id)).status, 'PENDING');
  });

  it('từ chối có lời phản hồi: BỊ TỪ CHỐI, lưu lời phản hồi; phòng vẫn còn trống; người thuê thấy lý do', async () => {
    const room = await createRoom();
    const request = await sendRequest(room.id);
    const res = await reject(request.id, '  Phòng đã có người hẹn trước  ');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.request.status, 'REJECTED');
    assert.equal(res.body.data.request.ownerReply, 'Phòng đã có người hẹn trước');
    assert.ok(res.body.data.request.respondedAt);
    assert.equal((await findRoom(room.id)).status, 'AVAILABLE');
    const mine = await api('GET', `/rental-requests/mine?roomId=${room.id}`, { token: tokens.tenantA });
    assert.equal(mine.body.data.items[0].ownerReply, 'Phòng đã có người hẹn trước');
    assert.equal((await reject(request.id, 'Lần hai')).status, 409);
  });
});

describe('Phân quyền', () => {
  it('OWNER khác duyệt/từ chối (403); TENANT gọi (403); không có token (401); không tồn tại (404)', async () => {
    const room = await createRoom();
    const request = await sendRequest(room.id);
    assert.equal((await approve(request.id, APPROVAL(), tokens.ownerB)).status, 403);
    assert.equal((await reject(request.id, 'Không', tokens.ownerB)).status, 403);
    assert.equal((await approve(request.id, APPROVAL(), tokens.tenantA)).status, 403);
    assert.equal((await api('PATCH', `/rental-requests/${request.id}/approve`, { json: APPROVAL() })).status, 401);
    assert.equal((await approve(2147483000)).status, 404);
    assert.equal((await reject('abc', 'Không')).status, 404);
    assert.equal((await findRequest(request.id)).status, 'PENDING');
  });
});

describe('Đồng thời và rollback', () => {
  it('duyệt cùng lúc 2 yêu cầu của cùng phòng: đúng một 200, chỉ 1 hợp đồng hiệu lực', async () => {
    const room = await createRoom();
    const first = await sendRequest(room.id, tokens.tenantA);
    const second = await sendRequest(room.id, tokens.tenantB);
    const results = await Promise.all([approve(first.id), approve(second.id)]);
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409]);
    assert.equal(await prisma.contract.count({ where: { roomId: room.id, status: 'ACTIVE' } }), 1);
    const statuses = [(await findRequest(first.id)).status, (await findRequest(second.id)).status].sort();
    assert.deepEqual(statuses, ['APPROVED', 'REJECTED']);
  });

  it('bấm duyệt một yêu cầu 3 lần cùng lúc: đúng một 200', async () => {
    const room = await createRoom();
    const request = await sendRequest(room.id);
    const results = await Promise.all([approve(request.id), approve(request.id), approve(request.id)]);
    assert.deepEqual(results.map((r) => r.status).sort(), [200, 409, 409]);
    assert.equal((await contractsOf(room.id)).length, 1);
  });

  it('lỗi giữa transaction (mã hợp đồng luôn trùng): 409 và rollback, yêu cầu/phòng/yêu cầu khác không đổi', async () => {
    // Tạo sẵn một hợp đồng rồi ép bộ sinh mã luôn trả về đúng mã đó
    const takenRoom = await createRoom();
    const takenRequest = await sendRequest(takenRoom.id);
    const takenCode = (await approve(takenRequest.id)).body.data.contract.code;

    const room = await createRoom();
    const request = await sendRequest(room.id, tokens.tenantA);
    const other = await sendRequest(room.id, tokens.tenantB);
    rentalRequestService.nextContractCode = () => takenCode;
    try {
      const res = await approve(request.id);
      assert.equal(res.status, 409);
      assert.equal(res.body.message, 'Không tạo được mã hợp đồng, vui lòng thử lại');
    } finally {
      delete rentalRequestService.nextContractCode;
    }
    const after = await findRequest(request.id);
    assert.equal(after.status, 'PENDING');
    assert.equal(after.ownerReply, null);
    assert.equal(after.respondedAt, null);
    assert.equal((await findRequest(other.id)).status, 'PENDING');
    assert.equal((await findRoom(room.id)).status, 'AVAILABLE');
    assert.equal((await contractsOf(room.id)).length, 0);

    // Hết lỗi thì duyệt lại bình thường
    assert.equal((await approve(request.id)).status, 200);
  });
});
