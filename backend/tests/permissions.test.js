// Kiểm thử phân quyền: ma trận vai trò x endpoint (tests/permissions.matrix.js).
// Mỗi endpoint được gọi bằng: khách (không token), token sai, TENANT, OWNER, ADMIN, và tài khoản đã bị khóa.
//  - Endpoint cần đăng nhập: khách và token sai -> 401; tài khoản bị khóa -> 403.
//  - Sai vai trò -> 403. Đúng vai trò hoặc công khai -> không bao giờ 401/403 (dữ liệu sai/không có thì 400/404).
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const request = require('supertest');
const app = require('../src/app');
const prisma = require('../src/config/prisma');
const { ROLES, ENDPOINTS, allowedRoles } = require('./permissions.matrix');

const TEST_DOMAIN = '@perm.test.duchome.local';
const MISSING_ID = '999999999';
const tokens = {};

const auth = (token) => (token ? { Authorization: `Bearer ${token}` } : {});
// Gọi endpoint với body rỗng (POST/PUT/PATCH) và id không tồn tại
function call(endpoint, token) {
  const path = `/api${endpoint.path.replace(':id', MISSING_ID)}`;
  const req = request(app)[endpoint.method.toLowerCase()](path).set(auth(token));
  return ['POST', 'PUT', 'PATCH'].includes(endpoint.method) ? req.send({}) : req;
}

async function register(name, role) {
  const res = await request(app)
    .post('/api/auth/register')
    .send({ fullName: `Người ${name}`, email: `${name}${TEST_DOMAIN}`, password: 'matkhau123', phone: '0912345678', role });
  return res.body.data;
}

async function cleanUp() {
  await prisma.user.deleteMany({ where: { email: { endsWith: TEST_DOMAIN } } });
}

beforeAll(async () => {
  await cleanUp();
  tokens.TENANT = (await register('tenant', 'TENANT')).token;
  tokens.OWNER = (await register('owner', 'OWNER')).token;
  const admin = await request(app)
    .post('/api/auth/login')
    .send({ email: process.env.SEED_ADMIN_EMAIL, password: process.env.SEED_ADMIN_PASSWORD });
  tokens.ADMIN = admin.body.data.token;
  // Tài khoản người thuê bị Admin khóa sau khi đã có token
  const locked = await register('locked', 'TENANT');
  tokens.LOCKED = locked.token;
  const lockRes = await request(app).patch(`/api/admin/users/${locked.user.id}/lock`).set(auth(tokens.ADMIN));
  assert.equal(lockRes.status, 200);
});

afterAll(async () => {
  await cleanUp();
  await prisma.$disconnect();
});

describe('Ma trận phân quyền (vai trò x endpoint)', () => {
  it.each(ENDPOINTS.map((endpoint) => [`${endpoint.method} ${endpoint.path}`, endpoint]))('%s', async (_, endpoint) => {
    const needsLogin = endpoint.access !== 'PUBLIC';
    const allowed = allowedRoles(endpoint);

    const guest = await call(endpoint);
    if (needsLogin) assert.equal(guest.status, 401, 'khách phải nhận 401');
    else assert.ok(![401, 403].includes(guest.status), `công khai nhưng khách nhận ${guest.status}`);

    if (needsLogin) {
      assert.equal((await call(endpoint, 'token-sai')).status, 401, 'token sai phải nhận 401');
      assert.equal((await call(endpoint, tokens.LOCKED)).status, 403, 'tài khoản bị khóa phải nhận 403');
    }

    for (const role of ROLES) {
      const res = await call(endpoint, tokens[role]);
      if (allowed.includes(role)) {
        assert.ok(![401, 403].includes(res.status), `${role} được phép nhưng nhận ${res.status}: ${JSON.stringify(res.body)}`);
      } else {
        assert.equal(res.status, 403, `${role} không được phép nhưng nhận ${res.status}`);
      }
    }
  });

  it('ma trận phủ đủ mọi route khai báo trong src/routes (không sót endpoint mới)', () => {
    const routesDir = path.join(__dirname, '..', 'src', 'routes');
    const index = fs.readFileSync(path.join(routesDir, 'index.js'), 'utf8');
    const declared = [...index.matchAll(/router\.get\('([^']+)'/g)].map(([, route]) => `GET ${route}`);
    for (const [, prefix, file] of index.matchAll(/router\.use\('([^']+)', require\('\.\/(\w+)'\)\)/g)) {
      const source = fs.readFileSync(path.join(routesDir, `${file}.js`), 'utf8');
      for (const [, method, route] of source.matchAll(/router\.(get|post|put|patch|delete)\('([^']+)'/g)) {
        declared.push(`${method.toUpperCase()} ${prefix}${route === '/' ? '' : route}`);
      }
    }
    const inMatrix = ENDPOINTS.map((e) => `${e.method} ${e.path}`);
    assert.deepEqual(declared.filter((route) => !inMatrix.includes(route)), [], 'route chưa có trong ma trận');
    assert.deepEqual(inMatrix.filter((route) => !declared.includes(route)), [], 'ma trận có route không tồn tại');
    assert.equal(ENDPOINTS.length, 62);
  });
});
