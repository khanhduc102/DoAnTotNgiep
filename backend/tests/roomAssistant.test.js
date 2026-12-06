// Test UC-23 Trợ lý tìm phòng: POST /api/assistant/room-search, và bộ lọc số người ở (minOccupants) của UC-11.
// Không gọi Claude API thật: gắn một AI giả vào RoomAssistantService, trả bộ lọc soạn sẵn cho từng ca.
// Mọi phòng của file nằm trong một tỉnh riêng để không lẫn với dữ liệu của file test khác.
// Chạy: npm test (database kiểm thử riêng <tên>_test, tự xóa dữ liệu test sau khi chạy)
const assert = require('node:assert/strict');
const jwt = require('jsonwebtoken');
const app = require('../src/app');
const prisma = require('../src/config/prisma');
const roomAssistantService = require('../src/services/RoomAssistantService');
const passwordFingerprint = require('../src/utils/passwordFingerprint');

const TEST_DOMAIN = '@assistant.test.duchome.local';
const PROVINCE = `Tỉnh Trợ Lý ${Date.now()}`;
const WARD_ONE = 'Phường Một';
const WARD_TWO = 'Phường Hai';

let server;
let baseUrl;
let amenityA;
let amenityB;
const rooms = {};
const tokens = {};

// AI giả: lần gọi tiếp theo trả về `next` (hoặc ném lỗi nếu next là Error); ghi lại nội dung đã gửi
const fakeAi = {
  enabled: true,
  next: null,
  calls: [],
  isEnabled() {
    return this.enabled;
  },
  async extractJson(request) {
    this.calls.push(request);
    if (this.next instanceof Error) throw this.next;
    return this.next;
  },
};
const realAi = roomAssistantService.aiClient;

// Bộ lọc AI trả về: mặc định là "hiểu câu, không có tiêu chí nào"
const aiFilter = (extra = {}) => ({
  understood: true,
  province: null,
  ward: null,
  minPrice: null,
  maxPrice: null,
  minArea: null,
  maxArea: null,
  minOccupants: null,
  amenities: [],
  sort: 'newest',
  ...extra,
});

async function ask(body, token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${baseUrl}/api/assistant/room-search`, { method: 'POST', headers, body: JSON.stringify(body) });
  return { status: res.status, body: JSON.parse(await res.text()) };
}

async function cleanUp() {
  const users = await prisma.user.findMany({ where: { email: { endsWith: TEST_DOMAIN } }, select: { id: true } });
  const userIds = users.map((u) => u.id);
  const roomIds = (await prisma.room.findMany({ where: { property: { ownerId: { in: userIds } } }, select: { id: true } })).map((r) => r.id);
  await prisma.post.deleteMany({ where: { roomId: { in: roomIds } } });
  await prisma.room.deleteMany({ where: { id: { in: roomIds } } });
  await prisma.property.deleteMany({ where: { ownerId: { in: userIds } } });
  // Nhu cầu thuê bị xóa theo (ON DELETE CASCADE)
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
}

function tokenFor(user) {
  return jwt.sign({ id: user.id, role: user.role, pwd: passwordFingerprint(user.password) }, process.env.JWT_SECRET, {
    expiresIn: '1h',
  });
}

beforeAll(async () => {
  await cleanUp();
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  baseUrl = `http://localhost:${server.address().port}`;
  roomAssistantService.aiClient = fakeAi;

  const owner = await prisma.user.create({
    data: { email: `owner${Date.now()}${TEST_DOMAIN}`, password: 'khong-dung', fullName: 'Chủ Trọ Trợ Lý', phone: '0911111111', role: 'OWNER' },
  });
  [amenityA, amenityB] = await prisma.amenity.findMany({ take: 2, orderBy: { id: 'asc' } });
  const property = (ward) =>
    prisma.property.create({
      data: { ownerId: owner.id, name: `Nhà ${ward}`, address: '1 Đường Test', province: PROVINCE, district: 'Quận Cũ', ward, electricPrice: 3500, waterPrice: 15000 },
    });
  const p1 = await property(WARD_ONE);
  const p2 = await property(WARD_TWO);

  // [mã, nhà, giá, diện tích, số người tối đa, trạng thái tin, tiện ích]
  const specs = [
    ['T1', p1, 2500000, 20, 2, 'APPROVED', [amenityA]],
    ['T2', p1, 3500000, 30, 4, 'APPROVED', [amenityA, amenityB]],
    ['T3', p2, 1800000, 15, 1, 'APPROVED', []],
    ['T4', p2, 2000000, 25, 3, 'PENDING', [amenityA]],
  ];
  for (const [code, prop, price, area, maxOccupants, postStatus, amenities] of specs) {
    const room = await prisma.room.create({
      data: {
        propertyId: prop.id,
        code,
        price,
        area,
        deposit: 1000000,
        maxOccupants,
        status: 'AVAILABLE',
        amenities: { create: amenities.map((a) => ({ amenityId: a.id })) },
      },
    });
    await prisma.post.create({
      data: { roomId: room.id, title: `Tin ${code}`, status: postStatus, publishedAt: postStatus === 'APPROVED' ? new Date() : null },
    });
    rooms[code] = room;
  }

  // Người thuê có nhu cầu thuê đã lưu (giá đến 3 triệu, tỉnh của file test); người thuê thứ hai chưa lưu gì
  for (const name of ['tenant', 'fresh']) {
    const user = await prisma.user.create({
      data: { email: `${name}${Date.now()}${TEST_DOMAIN}`, password: 'khong-dung', fullName: `Người ${name}`, phone: '0922222222', role: 'TENANT' },
    });
    tokens[name] = tokenFor(user);
    if (name === 'tenant') {
      await prisma.tenantPreference.create({ data: { userId: user.id, maxPrice: 3000000, province: PROVINCE } });
    }
  }
});

beforeEach(() => {
  fakeAi.enabled = true;
  fakeAi.next = aiFilter();
  fakeAi.calls = [];
});

afterAll(async () => {
  roomAssistantService.aiClient = realAi;
  await cleanUp();
  server.close();
  await prisma.$disconnect();
});

describe('UC-11: lọc theo số người ở (minOccupants)', () => {
  const search = async (query) => {
    const res = await fetch(`${baseUrl}/api/rooms?province=${encodeURIComponent(PROVINCE)}&sort=price_asc&${query}`);
    return { status: res.status, body: JSON.parse(await res.text()) };
  };

  it('chỉ lấy phòng ở được từ chừng ấy người trở lên', async () => {
    assert.deepEqual((await search('minOccupants=2')).body.data.items.map((i) => i.code), ['T1', 'T2']);
    assert.deepEqual((await search('minOccupants=3')).body.data.items.map((i) => i.code), ['T2']);
    assert.deepEqual((await search('minOccupants=')).body.data.items.map((i) => i.code), ['T3', 'T1', 'T2']);
  });

  it('không phải số nguyên dương: 400 kèm lỗi theo trường', async () => {
    for (const value of ['0', '-1', '1.5', 'abc']) {
      const res = await search(`minOccupants=${value}`);
      assert.equal(res.status, 400, value);
      assert.ok(res.body.errors.minOccupants, value);
    }
  });
});

describe('Tìm phòng bằng câu hỏi', () => {
  it('không cần đăng nhập; bộ lọc của AI đi qua tìm kiếm thật, chỉ trả phòng có tin đã duyệt', async () => {
    fakeAi.next = aiFilter({ province: PROVINCE, maxPrice: 3000000, amenities: [amenityA.name], sort: 'price_asc' });
    const res = await ask({ message: 'phòng dưới 3 triệu có tiện ích A' });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    const { data } = res.body;
    assert.equal(data.understood, true);
    assert.deepEqual(data.filter, { province: PROVINCE, maxPrice: 3000000, amenityIds: [amenityA.id], sort: 'price_asc' });
    assert.equal(data.total, 1);
    assert.deepEqual(data.rooms.map((room) => room.code), ['T1']); // T4 có tin chưa duyệt
    assert.match(data.reply, /Mình tìm được 1 phòng/);
    assert.match(data.reply, /giá đến 3 triệu/);
    assert.ok(data.reply.includes(amenityA.name));
  });

  it('gửi cho AI câu hỏi, khu vực đang có phòng và tên tiện ích; không gửi thông tin cá nhân', async () => {
    await ask({ message: 'phòng <gần> trường' }, tokens.fresh);
    assert.equal(fakeAi.calls.length, 1);
    const { content, schema, system } = fakeAi.calls[0];
    assert.ok(system.length > 0);
    assert.equal(schema.additionalProperties, false);
    assert.ok(content.includes(PROVINCE) && content.includes(WARD_ONE));
    assert.ok(content.includes(amenityA.name));
    assert.ok(content.includes('phòng  gần  trường'), 'bỏ dấu < > trong câu người dùng');
    for (const secret of ['@', 'email', 'phone', '0922222222']) assert.equal(content.includes(secret), false, secret);
  });

  it('chỉ trả tối đa 3 phòng, kèm tổng số và lời nhắc áp dụng bộ lọc để xem hết', async () => {
    // Thêm phòng để tỉnh có 4 phòng tìm được
    const extra = await prisma.room.create({
      data: { propertyId: rooms.T1.propertyId, code: 'T5', price: 2200000, area: 18, deposit: 0, maxOccupants: 2, status: 'AVAILABLE' },
    });
    await prisma.post.create({ data: { roomId: extra.id, title: 'Tin T5', status: 'APPROVED', publishedAt: new Date() } });
    try {
      fakeAi.next = aiFilter({ province: PROVINCE, sort: 'price_asc' });
      const { body } = await ask({ message: 'phòng ở tỉnh trợ lý' });
      assert.equal(body.data.total, 4);
      assert.deepEqual(body.data.rooms.map((room) => room.code), ['T3', 'T5', 'T1']);
      assert.match(body.data.reply, /3 phòng đầu, bấm "Xem cả 4 phòng"/);
    } finally {
      await prisma.post.deleteMany({ where: { roomId: extra.id } });
      await prisma.room.delete({ where: { id: extra.id } });
    }
  });

  it('phường: tìm đúng tỉnh chứa phường; tên gõ khác hoa thường, thiếu chữ "Phường" vẫn khớp', async () => {
    fakeAi.next = aiFilter({ ward: 'phường hai' });
    let { body } = await ask({ message: 'phòng ở phường hai' });
    assert.equal(body.data.filter.province, PROVINCE);
    assert.equal(body.data.filter.ward, WARD_TWO);
    assert.deepEqual(body.data.rooms.map((room) => room.code), ['T3']);
    assert.ok(body.data.reply.includes(`ở ${WARD_TWO}, ${PROVINCE}`));

    fakeAi.next = aiFilter({ province: PROVINCE, ward: 'Một' });
    ({ body } = await ask({ message: 'phòng ở phường một' }));
    assert.equal(body.data.filter.ward, WARD_ONE);
  });

  it('cùng tỉnh có phường lưu hai cách viết hoa ("phường một", "Phường Một"): coi là một, ưu tiên cách viết hoa', async () => {
    const owner = await prisma.property.findUnique({ where: { id: rooms.T1.propertyId }, select: { ownerId: true } });
    const property = await prisma.property.create({
      data: { ownerId: owner.ownerId, name: 'Nhà chữ thường', address: '2 Đường Test', province: PROVINCE, district: 'Quận Cũ', ward: WARD_ONE.toLowerCase(), electricPrice: 3500, waterPrice: 15000 },
    });
    const room = await prisma.room.create({
      data: { propertyId: property.id, code: 'T6', price: 2600000, area: 21, deposit: 0, maxOccupants: 2, status: 'AVAILABLE' },
    });
    await prisma.post.create({ data: { roomId: room.id, title: 'Tin T6', status: 'APPROVED', publishedAt: new Date() } });
    try {
      fakeAi.next = aiFilter({ province: PROVINCE, ward: 'phường một', sort: 'price_asc' });
      const { body } = await ask({ message: 'phòng ở phường một' });
      assert.equal(body.data.filter.ward, WARD_ONE);
      assert.equal(body.data.reply.includes('nhiều nơi trùng tên'), false);
      // Tìm kiếm không phân biệt hoa thường: thấy phòng của cả hai cách viết
      assert.deepEqual(body.data.rooms.map((item) => item.code), ['T1', 'T6', 'T2']);
    } finally {
      await prisma.post.deleteMany({ where: { roomId: room.id } });
      await prisma.room.delete({ where: { id: room.id } });
      await prisma.property.delete({ where: { id: property.id } });
    }
  });

  it('một tỉnh lưu hai tên (kiểu cũ thiếu chữ "Tỉnh" và tên chính thức): chọn tên có phường người dùng hỏi', async () => {
    // Giống "Đà Nẵng" (cũ) và "Thành phố Đà Nẵng": tìm theo khu vực so đúng nguyên văn nên là hai nơi khác nhau
    const legacyName = PROVINCE.replace(/^Tỉnh /, '');
    const owner = await prisma.property.findUnique({ where: { id: rooms.T1.propertyId }, select: { ownerId: true } });
    const property = await prisma.property.create({
      data: { ownerId: owner.ownerId, name: 'Nhà tên cũ', address: '3 Đường Test', province: legacyName, ward: 'Phường Ba', electricPrice: 3500, waterPrice: 15000 },
    });
    const room = await prisma.room.create({
      data: { propertyId: property.id, code: 'T7', price: 2700000, area: 22, deposit: 0, maxOccupants: 2, status: 'AVAILABLE' },
    });
    await prisma.post.create({ data: { roomId: room.id, title: 'Tin T7', status: 'APPROVED', publishedAt: new Date() } });
    try {
      // AI chép tên cũ, nhưng phường chỉ có ở tên chính thức -> lấy tên chính thức
      fakeAi.next = aiFilter({ province: legacyName, ward: 'Phường Hai' });
      let { body } = await ask({ message: 'phòng ở phường hai trợ lý' });
      assert.equal(body.data.filter.province, PROVINCE);
      assert.equal(body.data.filter.ward, WARD_TWO);
      assert.deepEqual(body.data.rooms.map((item) => item.code), ['T3']);
      assert.equal(body.data.reply.includes('bỏ qua'), false);

      // Ngược lại: phường chỉ có ở tên cũ -> lấy tên cũ
      fakeAi.next = aiFilter({ province: PROVINCE, ward: 'ba' });
      ({ body } = await ask({ message: 'phòng ở phường ba' }));
      assert.equal(body.data.filter.province, legacyName);
      assert.equal(body.data.filter.ward, 'Phường Ba');
      assert.deepEqual(body.data.rooms.map((item) => item.code), ['T7']);

      // Không nói phường: lấy tên có nhiều phòng hơn
      fakeAi.next = aiFilter({ province: legacyName });
      ({ body } = await ask({ message: 'phòng ở trợ lý' }));
      assert.equal(body.data.filter.province, PROVINCE);
    } finally {
      await prisma.post.deleteMany({ where: { roomId: room.id } });
      await prisma.room.delete({ where: { id: room.id } });
      await prisma.property.delete({ where: { id: property.id } });
    }
  });

  it('giá thấp nhất bằng giá cao nhất: câu trả lời ghi một mức giá', async () => {
    fakeAi.next = aiFilter({ province: PROVINCE, minPrice: 2500000, maxPrice: 2500000 });
    const { body } = await ask({ message: 'phòng đúng 2,5 triệu' });
    assert.match(body.data.reply, /giá 2,5 triệu/);
    assert.deepEqual(body.data.rooms.map((item) => item.code), ['T1']);
  });

  it('số người ở, diện tích; min > max thì đổi chỗ; số âm hoặc 0 người bị bỏ', async () => {
    fakeAi.next = aiFilter({ province: PROVINCE, minOccupants: 3, minArea: 40, maxArea: 25 });
    let { body } = await ask({ message: 'phòng cho 3 người, 25 đến 40 m²' });
    assert.equal(body.data.filter.minArea, 25);
    assert.equal(body.data.filter.maxArea, 40);
    assert.equal(body.data.filter.minOccupants, 3);
    assert.deepEqual(body.data.rooms.map((room) => room.code), ['T2']);
    assert.match(body.data.reply, /ở được 3 người/);
    assert.match(body.data.reply, /diện tích từ 25 m² đến 40 m²/);

    fakeAi.next = aiFilter({ province: PROVINCE, minPrice: -5, minOccupants: 0 });
    ({ body } = await ask({ message: 'phòng' }));
    assert.equal(body.data.filter.minPrice, undefined);
    assert.equal(body.data.filter.minOccupants, undefined);
  });

  it('khu vực, tiện ích không có thật bị bỏ qua và được báo lại; không tìm ra phòng thì gợi ý nới tiêu chí', async () => {
    fakeAi.next = aiFilter({ province: 'Tỉnh Không Tồn Tại', amenities: ['Bể bơi vô cực'], minPrice: 900000000 });
    const { status, body } = await ask({ message: 'phòng có bể bơi ở tỉnh lạ, trên 900 triệu' });
    assert.equal(status, 200);
    assert.equal(body.data.filter.province, undefined);
    assert.deepEqual(body.data.filter.amenityIds, []);
    assert.equal(body.data.total, 0);
    assert.match(body.data.reply, /Chưa có phòng nào/);
    assert.match(body.data.reply, /bỏ qua "Tỉnh Không Tồn Tại"/);
    assert.match(body.data.reply, /bỏ qua tiện ích "Bể bơi vô cực"/);
  });

  it('câu không liên quan đến tìm phòng: trả lời mẫu, không tìm', async () => {
    fakeAi.next = aiFilter({ understood: false });
    const { status, body } = await ask({ message: 'hôm nay trời đẹp quá' });
    assert.equal(status, 200);
    assert.equal(body.data.understood, false);
    assert.equal(body.data.total, null);
    assert.deepEqual(body.data.rooms, []);
    assert.match(body.data.reply, /chỉ giúp tìm phòng/);
  });
});

describe('Hỏi tiếp và nhu cầu thuê đã lưu', () => {
  it('gửi kèm bộ lọc hiện tại: AI nhận bộ lọc đó (tiện ích ghi bằng tên)', async () => {
    const currentFilter = { province: PROVINCE, maxPrice: '3000000', amenityIds: String(amenityA.id), sort: 'price_asc' };
    await ask({ message: 'rẻ hơn chút', currentFilter });
    const sent = JSON.parse(fakeAi.calls[0].content.split('\n')[1]);
    assert.deepEqual(sent.boLocHienTai, { province: PROVINCE, maxPrice: 3000000, sort: 'price_asc', amenities: [amenityA.name] });
  });

  it('bộ lọc hiện tại sai định dạng thì bỏ qua (coi như chưa có bộ lọc), vẫn trả 200', async () => {
    const res = await ask({ message: 'phòng rẻ', currentFilter: { minPrice: 'abc', sort: 'lung-tung' } });
    assert.equal(res.status, 200);
    const sent = JSON.parse(fakeAi.calls[0].content.split('\n')[1]);
    assert.deepEqual(sent.boLocHienTai, { sort: 'newest', amenities: [] });
  });

  it('người thuê đã lưu nhu cầu, chưa có bộ lọc: điền sẵn nhu cầu thuê và báo trong câu trả lời', async () => {
    fakeAi.next = aiFilter({ province: PROVINCE, maxPrice: 3000000 });
    const { body } = await ask({ message: 'tìm giúp mình phòng' }, tokens.tenant);
    const sent = JSON.parse(fakeAi.calls[0].content.split('\n')[1]);
    assert.equal(sent.boLocHienTai.maxPrice, 3000000);
    assert.equal(sent.boLocHienTai.province, PROVINCE);
    assert.match(body.data.reply, /nhu cầu thuê bạn đã lưu/);
  });

  it('đã có bộ lọc hiện tại thì không dùng nhu cầu thuê; khách và người thuê chưa lưu thì không có', async () => {
    await ask({ message: 'phòng', currentFilter: { minArea: '20' } }, tokens.tenant);
    await ask({ message: 'phòng' });
    await ask({ message: 'phòng' }, tokens.fresh);
    for (const call of fakeAi.calls) {
      const sent = JSON.parse(call.content.split('\n')[1]);
      assert.equal(sent.boLocHienTai.maxPrice, undefined);
    }
  });
});

describe('Lỗi và giới hạn', () => {
  it('câu hỏi trống, không phải chuỗi hoặc dài quá 300 ký tự: 400, không gọi AI', async () => {
    for (const message of [undefined, '', '   ', 123, 'a'.repeat(301)]) {
      const res = await ask({ message });
      assert.equal(res.status, 400, String(message));
      assert.ok(res.body.errors.message);
    }
    assert.equal((await ask({ message: 'a'.repeat(300) })).status, 200);
    assert.equal(fakeAi.calls.length, 1);
  });

  it('chưa có ANTHROPIC_API_KEY (trợ lý tắt): 503, không gọi AI', async () => {
    fakeAi.enabled = false;
    const res = await ask({ message: 'phòng dưới 3 triệu' });
    assert.equal(res.status, 503);
    assert.match(res.body.message, /chưa được bật/);
    assert.equal(fakeAi.calls.length, 0);
  });

  it('AI lỗi (mạng, hết giờ, từ chối): 503 kèm lời nhắc dùng bộ lọc, không lộ chi tiết lỗi', async () => {
    const error = new Error('chi tiết nội bộ');
    error.status = 529;
    fakeAi.next = error;
    const spy = jest.spyOn(console, 'error').mockImplementation(() => {});
    try {
      const res = await ask({ message: 'phòng dưới 3 triệu' });
      assert.equal(res.status, 503);
      assert.match(res.body.message, /đang bận/);
      assert.equal(JSON.stringify(res.body).includes('chi tiết nội bộ'), false);
      assert.equal(spy.mock.calls[0][0].includes('chi tiết nội bộ'), false, 'log không in nội dung lỗi');
    } finally {
      spy.mockRestore();
    }
  });

  it('trợ lý thật tắt khi không có key trong môi trường', () => {
    assert.equal(realAi.isEnabled(), false);
  });
});
