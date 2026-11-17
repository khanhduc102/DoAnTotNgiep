// Dữ liệu khởi tạo: 1 ADMIN, 1 TENANT, 1 OWNER mẫu + danh sách tiện nghi.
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

async function seedAdmin() {
  const email = process.env.SEED_ADMIN_EMAIL;
  const password = process.env.SEED_ADMIN_PASSWORD;
  if (!email || !password) {
    throw new Error('Thiếu SEED_ADMIN_EMAIL hoặc SEED_ADMIN_PASSWORD trong file .env');
  }

  const hashed = await bcrypt.hash(password, 10);
  const admin = await prisma.user.upsert({
    where: { email },
    update: RESET_PASSWORDS ? { password: hashed } : {},
    create: {
      email,
      password: hashed,
      fullName: 'Quản trị viên',
      phone: '0000000000',
      role: 'ADMIN',
    },
  });
  console.log(`Admin: ${admin.email} (id=${admin.id})`);
}

// Tài khoản mẫu TENANT, OWNER dùng chung mật khẩu SEED_DEMO_PASSWORD
const DEMO_USERS = [
  { email: 'tenant@duchome.local', fullName: 'Người thuê mẫu', phone: '0900000001', role: 'TENANT' },
  { email: 'owner@duchome.local', fullName: 'Chủ trọ mẫu', phone: '0900000002', role: 'OWNER' },
];

async function seedDemoUsers() {
  const password = process.env.SEED_DEMO_PASSWORD;
  if (!password || password.length < 8) {
    throw new Error('Thiếu SEED_DEMO_PASSWORD (ít nhất 8 ký tự) trong file .env');
  }

  const hashed = await bcrypt.hash(password, 10);
  for (const demo of DEMO_USERS) {
    const user = await prisma.user.upsert({
      where: { email: demo.email },
      update: RESET_PASSWORDS ? { password: hashed } : {},
      create: { ...demo, password: hashed },
    });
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
