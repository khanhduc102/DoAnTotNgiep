// Dữ liệu khởi tạo: 1 ADMIN, 1 TENANT, 1 OWNER mẫu (email lấy từ .env) + danh sách tiện nghi.
// Không có use case nào tạo Admin hay Amenity nên phải seed sẵn.
// Chạy lại nhiều lần không bị trùng (dùng upsert).
// SEED_RESET_PASSWORDS=true: đặt lại mật khẩu admin và tài khoản mẫu ĐÃ CÓ theo giá trị hiện tại trong .env
// (cách đổi mật khẩu demo); mặc định giữ nguyên mật khẩu cũ.
const { PrismaClient } = require('@prisma/client');
const bcrypt = require('bcryptjs');

const prisma = new PrismaClient();
const RESET_PASSWORDS = process.env.SEED_RESET_PASSWORDS === 'true';

const AMENITIES = [
  'Wifi',
  'Điều hòa',
  'Nóng lạnh',
  'Máy giặt',
  'Tủ lạnh',
  'Chỗ để xe',
  'Bếp riêng',
  'Vệ sinh khép kín',
  'Ban công',
  'Giờ giấc tự do',
];

// Email hợp lệ dạng đơn giản (giống kiểm tra khi đăng ký); đổi về chữ thường
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
function emailFromEnv(key) {
  const email = (process.env[key] || '').trim().toLowerCase();
  if (!EMAIL_PATTERN.test(email)) {
    throw new Error(`Thiếu hoặc sai ${key} trong file .env (vd ten-ban+owner@gmail.com, xem .env.example)`);
  }
  return email;
}

// Tạo (hoặc giữ nguyên) một tài khoản theo email trong .env.
// legacyEmail: email mẫu cũ (@duchome.local) của các bản trước. Nếu database còn tài khoản cũ mà chưa có
// email mới thì ĐỔI email của tài khoản cũ sang email mới (giữ nguyên mật khẩu, dữ liệu, lịch sử).
async function seedAccount({ email, legacyEmail, hashed, data }) {
  if (legacyEmail !== email && !(await prisma.user.findUnique({ where: { email } }))) {
    const legacy = await prisma.user.findUnique({ where: { email: legacyEmail } });
    if (legacy) {
      await prisma.user.update({ where: { id: legacy.id }, data: { email } });
      console.log(`Đã đổi email ${legacyEmail} -> ${email}`);
    }
  }
  return prisma.user.upsert({
    where: { email },
    update: RESET_PASSWORDS ? { password: hashed } : {},
    create: { ...data, email, password: hashed },
  });
}

async function seedAdmin() {
  const email = emailFromEnv('SEED_ADMIN_EMAIL');
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!password) throw new Error('Thiếu SEED_ADMIN_PASSWORD trong file .env');

  const hashed = await bcrypt.hash(password, 10);
  const admin = await seedAccount({
    email,
    legacyEmail: 'admin@duchome.local',
    hashed,
    data: { fullName: 'Quản trị viên', phone: '0000000000', role: 'ADMIN' },
  });
  console.log(`Admin: ${admin.email} (id=${admin.id})`);
}

// Tài khoản mẫu TENANT, OWNER (email trong .env), dùng chung mật khẩu SEED_DEMO_PASSWORD
const DEMO_USERS = [
  { envKey: 'SEED_TENANT_EMAIL', legacyEmail: 'tenant@duchome.local', data: { fullName: 'Người thuê mẫu', phone: '0900000001', role: 'TENANT' } },
  { envKey: 'SEED_OWNER_EMAIL', legacyEmail: 'owner@duchome.local', data: { fullName: 'Chủ trọ mẫu', phone: '0900000002', role: 'OWNER' } },
];

async function seedDemoUsers() {
  const password = process.env.SEED_DEMO_PASSWORD;
  if (!password || password.length < 8) {
    throw new Error('Thiếu SEED_DEMO_PASSWORD (ít nhất 8 ký tự) trong file .env');
  }

  const hashed = await bcrypt.hash(password, 10);
  for (const demo of DEMO_USERS) {
    const user = await seedAccount({ email: emailFromEnv(demo.envKey), legacyEmail: demo.legacyEmail, hashed, data: demo.data });
    console.log(`${user.role}: ${user.email} (id=${user.id})`);
  }
}

async function seedAmenities() {
  for (const name of AMENITIES) {
    await prisma.amenity.upsert({ where: { name }, update: {}, create: { name } });
  }
  console.log(`Amenity: ${AMENITIES.length} tiện nghi`);
}

async function main() {
  await seedAdmin();
  await seedDemoUsers();
  await seedAmenities();
  if (RESET_PASSWORDS) console.log('Đã đặt lại mật khẩu admin và tài khoản mẫu theo .env');
}

main()
  .catch((err) => {
    console.error(err);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
