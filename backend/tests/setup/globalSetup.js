// Chạy một lần trước toàn bộ bộ kiểm thử (Jest globalSetup):
// 1. tạo database kiểm thử nếu chưa có, 2. áp các migration có sẵn (prisma migrate deploy),
// 3. xóa sạch dữ liệu của RIÊNG database kiểm thử, 4. chạy seed (admin, tài khoản mẫu, tiện nghi).
// Không đụng database thật: mọi bước đều đi qua assertTestDatabase.
const { execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');
const { PrismaClient } = require('@prisma/client');
const { testDatabaseUrl, assertTestDatabase, UPLOAD_DIR, TEST_SEED_EMAILS } = require('./testDatabase');

const BACKEND_ROOT = path.join(__dirname, '..', '..');
const PRISMA_CLI = path.join(BACKEND_ROOT, 'node_modules', 'prisma', 'build', 'index.js');

function run(args, env) {
  execFileSync(process.execPath, args, { cwd: BACKEND_ROOT, env: { ...process.env, ...env }, stdio: 'pipe' });
}

module.exports = async function globalSetup() {
  const url = testDatabaseUrl();
  const name = assertTestDatabase(url);

  // 1. Tạo database (kết nối tới server MySQL qua database "mysql" có sẵn)
  const serverUrl = new URL(url);
  serverUrl.pathname = '/mysql';
  const server = new PrismaClient({ datasourceUrl: serverUrl.toString() });
  await server.$executeRawUnsafe(`CREATE DATABASE IF NOT EXISTS \`${name}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`);
  await server.$disconnect();

  // 2. Áp migration có sẵn (không tạo migration mới, không đổi schema)
  run([PRISMA_CLI, 'migrate', 'deploy'], { DATABASE_URL: url });

  // 3. Xóa sạch dữ liệu các bảng của database kiểm thử
  const db = new PrismaClient({ datasourceUrl: url });
  const tables = await db.$queryRawUnsafe(
    `SELECT TABLE_NAME AS name FROM information_schema.TABLES
     WHERE TABLE_SCHEMA = ? AND TABLE_TYPE = 'BASE TABLE' AND TABLE_NAME <> '_prisma_migrations'`,
    name,
  );
  await db.$transaction(async (tx) => {
    await tx.$executeRawUnsafe('SET FOREIGN_KEY_CHECKS = 0');
    for (const { name: table } of tables) await tx.$executeRawUnsafe(`TRUNCATE TABLE \`${table}\``);
    await tx.$executeRawUnsafe('SET FOREIGN_KEY_CHECKS = 1');
  });
  await db.$disconnect();

  // 4. Seed và thư mục ảnh kiểm thử trống
  run([path.join(BACKEND_ROOT, 'prisma', 'seed.js')], { DATABASE_URL: url, ...TEST_SEED_EMAILS });
  fs.rmSync(UPLOAD_DIR, { recursive: true, force: true });
};
