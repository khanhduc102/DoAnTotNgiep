// Test UC-10 (bổ sung) cá nhân hóa hồ sơ: giới tính, ngày sinh, giới thiệu, nghề nghiệp, thói quen sinh hoạt,
// giờ nhận liên hệ (PUT /api/users/me), nhu cầu thuê (GET/PUT /api/users/me/preferences),
// và những gì bên liên quan thấy: chủ trọ thấy hồ sơ người thuê trong yêu cầu thuê, người xem phòng thấy giờ nhận liên hệ.
// Chạy: npm test (database kiểm thử riêng <tên>_test, tự xóa dữ liệu test sau khi chạy)
const assert = require('node:assert/strict');
const app = require('../src/app');
const prisma = require('../src/config/prisma');
const { todayInVietnam, ageFrom } = require('../src/utils/dates');

// Đuôi email riêng: các file test khác chạy song song và tự xóa dữ liệu của mình
const TEST_DOMAIN = '@personal.test.duchome.local';
const PROVINCE = 'Thành phố Đà Nẵng';

let server;
let baseUrl;
const tokens = {};
const ids = {};
let ward;
let otherProvinceWard;
let amenityIds;

async function api(method, path, { token, json, form } = {}) {
  const headers = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  let body;
  if (json !== undefined) {
    headers['Content-Type'] = 'application/json';
    body = JSON.stringify(json);
  } else if (form) {
    body = form;
  }
  const res = await fetch(`${baseUrl}/api${path}`, { method, headers, body });
  const text = await res.text();
  return { status: res.status, body: text ? JSON.parse(text) : null };
}

// "YYYY-MM-DD" cách hôm nay (giờ Việt Nam) years năm và days ngày
function shiftToday({ years = 0, days = 0 } = {}) {
  const [y, m, d] = todayInVietnam().split('-').map(Number);
  return new Date(Date.UTC(y + years, m - 1, d + days)).toISOString().slice(0, 10);
}

const BASE = { fullName: 'Người Test', phone: '0912345678' };
const updateMe = (token, extra) => api('PUT', '/users/me', { token, json: { ...BASE, ...extra } });
const putPreferences = (json, token = tokens.tenant) => api('PUT', '/users/me/preferences', { token, json });

async function register(name, role) {
  const res = await api('POST', '/auth/register', {
    json: { fullName: `Người ${name}`, email: `${name}${Date.now()}${TEST_DOMAIN}`, password: 'matkhau123', phone: '0912345678', role },
  });
  return res.body.data;
}

async function cleanUp() {
  const users = await prisma.user.findMany({ where: { email: { endsWith: TEST_DOMAIN } }, select: { id: true } });
  const userIds = users.map((u) => u.id);
  const roomIds = (await prisma.room.findMany({ where: { property: { ownerId: { in: userIds } } }, select: { id: true } })).map((r) => r.id);
  await prisma.rentalRequest.deleteMany({ where: { OR: [{ roomId: { in: roomIds } }, { tenantId: { in: userIds } }] } });
  await prisma.post.deleteMany({ where: { roomId: { in: roomIds } } });
  await prisma.room.deleteMany({ where: { id: { in: roomIds } } });
  await prisma.property.deleteMany({ where: { ownerId: { in: userIds } } });
  // Thói quen sinh hoạt, nhu cầu thuê bị xóa theo (ON DELETE CASCADE)
  await prisma.user.deleteMany({ where: { id: { in: userIds } } });
}

beforeAll(async () => {
  await cleanUp();
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  baseUrl = `http://localhost:${server.address().port}`;

  for (const [name, role] of [['tenant', 'TENANT'], ['owner', 'OWNER']]) {
    const account = await register(name, role);
    tokens[name] = account.token;
    ids[name] = account.user.id;
  }

  const provinces = (await api('GET', '/locations/provinces')).body.data;
  const daNang = provinces.find((province) => province.name === PROVINCE);
  ward = (await api('GET', `/locations/provinces/${daNang.code}/wards`)).body.data[0].name;
  const other = provinces.find((province) => province.name !== PROVINCE);
  const otherWards = (await api('GET', `/locations/provinces/${other.code}/wards`)).body.data;
  const daNangWards = (await api('GET', `/locations/provinces/${daNang.code}/wards`)).body.data.map((w) => w.name);
  otherProvinceWard = otherWards.find((w) => !daNangWards.includes(w.name)).name;
  amenityIds = (await prisma.amenity.findMany({ orderBy: { id: 'asc' }, take: 2, select: { id: true } })).map((a) => a.id);
});

afterAll(async () => {
  await cleanUp();
  server.close();
  await prisma.$disconnect();
});

describe('PUT /api/users/me: các mục cá nhân hóa', () => {
  it('người thuê lưu đủ các mục: 200, ngày sinh dạng YYYY-MM-DD, thói quen là mảng mã', async () => {
    const birthDate = shiftToday({ years: -22 });
    const res = await updateMe(tokens.tenant, {
      gender: 'FEMALE',
      birthDate,
      bio: '  Sinh viên năm cuối, ở gọn gàng  ',
      occupation: 'STUDENT',
      habits: ['NON_SMOKER', 'COOKS', 'NON_SMOKER'],
    });
    assert.equal(res.status, 200);
    const user = res.body.data;
    assert.equal(user.gender, 'FEMALE');
    assert.equal(user.birthDate, birthDate);
    assert.equal(user.bio, 'Sinh viên năm cuối, ở gọn gàng');
    assert.equal(user.occupation, 'STUDENT');
    assert.deepEqual(user.habits, ['NON_SMOKER', 'COOKS']);
    assert.equal(user.password, undefined);

    const me = (await api('GET', '/users/me', { token: tokens.tenant })).body.data;
    assert.equal(me.birthDate, birthDate);
    assert.deepEqual(me.habits, ['NON_SMOKER', 'COOKS']);
  });

  it('không gửi mục nào thì giữ nguyên; gửi chuỗi rỗng thì xóa', async () => {
    let res = await updateMe(tokens.tenant, {});
    assert.equal(res.status, 200);
    assert.equal(res.body.data.gender, 'FEMALE');
    assert.deepEqual(res.body.data.habits, ['NON_SMOKER', 'COOKS']);

    res = await updateMe(tokens.tenant, { gender: '', birthDate: '', bio: '', occupation: '', habits: '' });
    assert.equal(res.status, 200);
    for (const field of ['gender', 'birthDate', 'bio', 'occupation']) assert.equal(res.body.data[field], null, field);
    assert.deepEqual(res.body.data.habits, []);
    assert.equal(await prisma.userHabit.count({ where: { userId: ids.tenant } }), 0);
  });

  it('multipart (trang hồ sơ gửi kèm ảnh): thói quen dạng chuỗi JSON', async () => {
    const form = new FormData();
    for (const [key, value] of Object.entries({ ...BASE, gender: 'MALE', occupation: 'EMPLOYEE', habits: '["HAS_PET","LATE_NIGHT"]' })) {
      form.append(key, value);
    }
    const res = await api('PUT', '/users/me', { token: tokens.tenant, form });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.gender, 'MALE');
    assert.equal(res.body.data.occupation, 'EMPLOYEE');
    assert.deepEqual(res.body.data.habits.sort(), ['HAS_PET', 'LATE_NIGHT']);
  });

  it('giá trị sai: 400, lỗi đúng từng trường, DB không đổi', async () => {
    const before = await prisma.user.findUnique({ where: { id: ids.tenant }, include: { habits: true } });
    const res = await updateMe(tokens.tenant, {
      gender: 'NAM',
      birthDate: '2001-02-30',
      bio: 'a'.repeat(301),
      occupation: 'CEO',
      habits: ['NON_SMOKER', 'SINGING'],
    });
    assert.equal(res.status, 400);
    assert.deepEqual(Object.keys(res.body.errors).sort(), ['bio', 'birthDate', 'gender', 'habits', 'occupation']);
    const after = await prisma.user.findUnique({ where: { id: ids.tenant }, include: { habits: true } });
    assert.deepEqual(after, before);
  });

  it('ngày sinh: đủ 15 tuổi hôm nay thì được, thiếu một ngày hoặc ở tương lai thì không', async () => {
    assert.equal((await updateMe(tokens.tenant, { birthDate: shiftToday({ years: -15 }) })).status, 200);
    for (const birthDate of [shiftToday({ years: -15, days: 1 }), shiftToday({ days: 1 }), '1900-01-01']) {
      const res = await updateMe(tokens.tenant, { birthDate });
      assert.equal(res.status, 400, birthDate);
      assert.ok(res.body.errors.birthDate);
    }
  });

  it('người thuê không có giờ nhận liên hệ; chủ trọ không có nghề nghiệp, thói quen', async () => {
    let res = await updateMe(tokens.tenant, { contactHours: '08:00-21:00' });
    assert.equal(res.status, 400);
    assert.deepEqual(Object.keys(res.body.errors), ['contactHours']);

    res = await updateMe(tokens.owner, { occupation: 'STUDENT', habits: ['COOKS'] });
    assert.equal(res.status, 400);
    assert.deepEqual(Object.keys(res.body.errors).sort(), ['habits', 'occupation']);
  });

  it('chủ trọ lưu giới thiệu và giờ nhận liên hệ (chuẩn hóa "08:00 - 21:00" -> "08:00-21:00")', async () => {
    const res = await updateMe(tokens.owner, { bio: 'Nhà gần chợ, chủ ở tầng 1', contactHours: '08:00 - 21:00' });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.contactHours, '08:00-21:00');
    assert.equal(res.body.data.bio, 'Nhà gần chợ, chủ ở tầng 1');
  });

  it('giờ nhận liên hệ sai dạng hoặc giờ bắt đầu không trước giờ kết thúc: 400', async () => {
    for (const contactHours of ['8h-21h', '25:00-26:00', '21:00-08:00', '08:00-08:00']) {
      const res = await updateMe(tokens.owner, { contactHours });
      assert.equal(res.status, 400, contactHours);
      assert.ok(res.body.errors.contactHours);
    }
  });
});

describe('GET/PUT /api/users/me/preferences: nhu cầu thuê', () => {
  it('chưa lưu lần nào: 200, mọi mục trống', async () => {
    const res = await api('GET', '/users/me/preferences', { token: tokens.tenant });
    assert.equal(res.status, 200);
    assert.deepEqual(res.body.data, {
      minPrice: null,
      maxPrice: null,
      province: null,
      ward: null,
      minArea: null,
      amenityIds: [],
      moveInDate: null,
      updatedAt: null,
    });
  });

  it('chủ trọ không có nhu cầu thuê (403)', async () => {
    assert.equal((await api('GET', '/users/me/preferences', { token: tokens.owner })).status, 403);
    assert.equal((await putPreferences({ minPrice: 1 }, tokens.owner)).status, 403);
  });

  it('lưu đủ các mục: 200; GET trả lại đúng; lưu lần hai thay toàn bộ', async () => {
    const moveInDate = shiftToday({ days: 10 });
    let res = await putPreferences({
      minPrice: '1500000',
      maxPrice: 3000000,
      province: ` ${PROVINCE} `,
      ward,
      minArea: '18.5',
      amenityIds: amenityIds,
      moveInDate,
    });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    const expected = { minPrice: 1500000, maxPrice: 3000000, province: PROVINCE, ward, minArea: 18.5, amenityIds, moveInDate };
    const { updatedAt, ...saved } = res.body.data;
    assert.deepEqual(saved, expected);
    assert.ok(updatedAt);

    const { updatedAt: _ignored, ...loaded } = (await api('GET', '/users/me/preferences', { token: tokens.tenant })).body.data;
    assert.deepEqual(loaded, expected);

    res = await putPreferences({ maxPrice: 2500000, amenityIds: [amenityIds[1]] });
    assert.equal(res.status, 200);
    assert.equal(res.body.data.minPrice, null);
    assert.equal(res.body.data.province, null);
    assert.deepEqual(res.body.data.amenityIds, [amenityIds[1]]);
    assert.equal(await prisma.tenantPreference.count({ where: { userId: ids.tenant } }), 1);
  });

  it('giá trị sai: 400, lỗi đúng từng trường', async () => {
    const res = await putPreferences({
      minPrice: '-1',
      maxPrice: 'abc',
      minArea: 5000,
      amenityIds: [999999],
      moveInDate: shiftToday({ days: -1 }),
    });
    assert.equal(res.status, 400);
    assert.deepEqual(Object.keys(res.body.errors).sort(), ['amenityIds', 'maxPrice', 'minArea', 'minPrice', 'moveInDate']);
  });

  it('ngân sách từ lớn hơn ngân sách đến, quá 1 tỷ, ngày vào ở quá 1 năm: 400', async () => {
    let res = await putPreferences({ minPrice: 5000000, maxPrice: 2000000 });
    assert.equal(res.status, 400);
    assert.ok(res.body.errors.maxPrice);
    res = await putPreferences({ maxPrice: 1000000001, moveInDate: shiftToday({ years: 1, days: 1 }) });
    assert.equal(res.status, 400);
    assert.deepEqual(Object.keys(res.body.errors).sort(), ['maxPrice', 'moveInDate']);
  });

  it('khu vực: tỉnh không có trong danh mục, phường không thuộc tỉnh, có phường mà thiếu tỉnh: 400', async () => {
    let res = await putPreferences({ province: 'Tỉnh Không Có' });
    assert.equal(res.status, 400);
    assert.ok(res.body.errors.province);
    res = await putPreferences({ province: PROVINCE, ward: otherProvinceWard });
    assert.equal(res.status, 400);
    assert.deepEqual(Object.keys(res.body.errors), ['ward']);
    res = await putPreferences({ ward });
    assert.equal(res.status, 400);
    assert.deepEqual(Object.keys(res.body.errors), ['province']);
  });
});

describe('Bên liên quan thấy gì', () => {
  let roomId;

  beforeAll(async () => {
    const property = await prisma.property.create({
      data: { ownerId: ids.owner, name: 'Nhà cá nhân hóa', address: '3 Trần Phú', province: PROVINCE, ward, electricPrice: 3500, waterPrice: 20000 },
    });
    const room = await prisma.room.create({
      data: { propertyId: property.id, code: 'CN1', area: 20, price: 2000000, deposit: 1000000, maxOccupants: 2 },
    });
    await prisma.post.create({ data: { roomId: room.id, title: 'Phòng cá nhân hóa', status: 'APPROVED', publishedAt: new Date() } });
    roomId = room.id;
  });

  it('chủ trọ thấy nghề nghiệp, tuổi, thói quen của người thuê trong yêu cầu nhận được; không thấy ngày sinh', async () => {
    const birthDate = shiftToday({ years: -24, days: 1 }); // sinh nhật lần thứ 24 là ngày mai -> 23 tuổi
    await updateMe(tokens.tenant, { gender: 'FEMALE', birthDate, bio: 'Đi làm giờ hành chính', occupation: 'EMPLOYEE', habits: ['NON_SMOKER'] });
    const sent = await api('POST', '/rental-requests', {
      token: tokens.tenant,
      json: { roomId, expectedMoveIn: shiftToday({ days: 7 }), note: 'Cho tôi xem phòng' },
    });
    assert.equal(sent.status, 201);

    const res = await api('GET', '/rental-requests/received', { token: tokens.owner });
    assert.equal(res.status, 200);
    const { tenant } = res.body.data.items.find((item) => item.id === sent.body.data.id);
    assert.equal(tenant.age, 23);
    assert.equal(tenant.gender, 'FEMALE');
    assert.equal(tenant.occupation, 'EMPLOYEE');
    assert.equal(tenant.bio, 'Đi làm giờ hành chính');
    assert.deepEqual(tenant.habits, ['NON_SMOKER']);
    assert.equal(tenant.birthDate, undefined);
    assert.equal(JSON.stringify(res.body).includes(birthDate), false);
  });

  it('trang phòng (công khai) có giới thiệu và giờ nhận liên hệ của chủ trọ; không có nhu cầu thuê, ngày sinh', async () => {
    const res = await api('GET', `/rooms/${roomId}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.data.owner.contactHours, '08:00-21:00');
    assert.ok(res.body.data.owner.bio);
    assert.deepEqual(Object.keys(res.body.data.owner).sort(), ['avatar', 'bio', 'contactHours', 'fullName', 'phone']);
  });
});

describe('ageFrom (tính tuổi theo giờ Việt Nam)', () => {
  it('chưa đến sinh nhật trong năm thì bớt 1 tuổi; không có ngày sinh thì null', () => {
    const now = new Date('2026-06-14T18:00:00.000Z'); // 01:00 ngày 15/06/2026 giờ Việt Nam
    assert.equal(ageFrom(new Date('2000-06-15T00:00:00.000Z'), now), 26);
    assert.equal(ageFrom(new Date('2000-06-16T00:00:00.000Z'), now), 25);
    assert.equal(ageFrom(null, now), null);
  });
});
