// Test danh mục địa giới hành chính (GET /api/locations/...) dùng cho ô chọn địa chỉ nhà trọ.
// Dữ liệu tĩnh (src/data/vn-units-2025.json), không ghi database nên không cần dọn dữ liệu.
const assert = require('node:assert/strict');
const app = require('../src/app');
const prisma = require('../src/config/prisma');

let server;
let baseUrl;

const get = async (path) => {
  const res = await fetch(`${baseUrl}${path}`);
  return { status: res.status, body: JSON.parse(await res.text()) };
};

beforeAll(async () => {
  await new Promise((resolve) => {
    server = app.listen(0, resolve);
  });
  baseUrl = `http://localhost:${server.address().port}/api`;
});

afterAll(async () => {
  server.close();
  await prisma.$disconnect();
});

describe('Danh mục địa giới hành chính sau sáp nhập 01/07/2025', () => {
  it('GET /locations/provinces trả 34 tỉnh/thành, không cần đăng nhập, mỗi mục chỉ có code và name', async () => {
    const res = await get('/locations/provinces');
    assert.equal(res.status, 200);
    assert.equal(res.body.data.length, 34);
    for (const province of res.body.data) {
      assert.deepEqual(Object.keys(province).sort(), ['code', 'name']);
    }
    const names = res.body.data.map((province) => province.name);
    assert.ok(names.includes('Thành phố Đà Nẵng'));
    assert.ok(names.includes('Thành phố Hồ Chí Minh'));
    assert.ok(!names.includes('Tỉnh Quảng Nam'), 'Quảng Nam đã sáp nhập vào Đà Nẵng');
  });

  it('GET /locations/provinces/:id/wards trả phường/xã của đúng tỉnh; tổng 3.321 phường/xã', async () => {
    const provinces = (await get('/locations/provinces')).body.data;
    const daNang = provinces.find((province) => province.name === 'Thành phố Đà Nẵng');
    const res = await get(`/locations/provinces/${daNang.code}/wards`);
    assert.equal(res.status, 200);
    const wardNames = res.body.data.map((ward) => ward.name);
    assert.ok(wardNames.includes('Phường Hải Châu'));
    assert.ok(!wardNames.includes('Phường Bến Thành'));
    assert.equal(new Set(wardNames).size, wardNames.length, 'tên phường/xã trong một tỉnh không trùng');

    let total = 0;
    for (const province of provinces) {
      total += (await get(`/locations/provinces/${province.code}/wards`)).body.data.length;
    }
    assert.equal(total, 3321);
  });

  it('mã tỉnh không tồn tại hoặc không phải số: 404', async () => {
    for (const code of ['999', 'abc', '-1']) {
      const res = await get(`/locations/provinces/${code}/wards`);
      assert.equal(res.status, 404, `mã ${code}`);
      assert.equal(res.body.message, 'Không tìm thấy tỉnh/thành phố');
    }
  });
});
