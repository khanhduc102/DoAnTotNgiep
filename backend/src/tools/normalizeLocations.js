// Chuẩn hóa tên tỉnh/thành và phường/xã của các khu trọ về đúng tên trong danh mục hành chính hiện hành
// (src/data/vn-units-2025.json). Dữ liệu nhập trước khi có danh mục có thể ghi "Đà Nẵng", "cẩm lệ"...
// nên tìm theo khu vực và trợ lý tìm phòng bỏ sót. Chỉ sửa hai cột province và ward, không đổi schema.
//   máy cá nhân:  npm run data:normalize-locations            (chỉ in danh sách sẽ đổi)
//                 npm run data:normalize-locations -- --apply (ghi vào database)
//   Docker / VPS: docker compose exec backend npm run data:normalize-locations [-- --apply]
const locationRepository = require('../repositories/LocationRepository');

const ADMIN_PREFIX = /^(thành phố|tỉnh|phường|xã|đặc khu|thị trấn|tp\.?)\s+/u;

// Khóa so khớp: bỏ khoảng trắng thừa, chữ thường, bỏ tiền tố cấp hành chính ("Thành phố Đà Nẵng" -> "đà nẵng")
function nameKey(name) {
  return String(name ?? '')
    .normalize('NFC')
    .trim()
    .replace(/\s+/g, ' ')
    .toLocaleLowerCase('vi')
    .replace(ADMIN_PREFIX, '');
}

// Tìm tên chính thức: đúng nguyên văn trước, sau đó theo khóa; chỉ nhận khi khớp đúng một tên
function findOfficial(name, units) {
  const exact = units.find((unit) => unit.name === name);
  if (exact) return { unit: exact };
  const key = nameKey(name);
  const matches = key ? units.filter((unit) => nameKey(unit.name) === key) : [];
  if (matches.length === 1) return { unit: matches[0] };
  return { error: matches.length > 1 ? 'trùng nhiều tên' : 'không có trong danh mục' };
}

// Tính thay đổi cho một khu trọ. Trả về null nếu đã đúng tên chính thức,
// { province, ward } nếu cần đổi, { skip: lý do } nếu không đoán được (giữ nguyên, để chủ trọ sửa tay)
function planLocationFix({ province, ward }, provinces = locationRepository.provinces) {
  const foundProvince = findOfficial(province, provinces);
  if (!foundProvince.unit) return { skip: `Tỉnh/thành "${province}" ${foundProvince.error}` };
  const foundWard = findOfficial(ward, foundProvince.unit.wards);
  if (!foundWard.unit) return { skip: `Phường/xã "${ward}" ${foundWard.error} của ${foundProvince.unit.name}` };
  const next = { province: foundProvince.unit.name, ward: foundWard.unit.name };
  return next.province === province && next.ward === ward ? null : next;
}

// Duyệt các khu trọ (where để giới hạn, dùng trong test), in kế hoạch; apply = true mới ghi
async function run({ prisma, apply = false, where = {}, log = console.log } = {}) {
  const properties = await prisma.property.findMany({
    where,
    select: { id: true, name: true, province: true, ward: true },
    orderBy: { id: 'asc' },
  });
  const changes = [];
  const skipped = [];
  for (const property of properties) {
    const plan = planLocationFix(property);
    if (!plan) continue;
    if (plan.skip) skipped.push({ id: property.id, name: property.name, reason: plan.skip });
    else changes.push({ id: property.id, name: property.name, from: { province: property.province, ward: property.ward }, to: plan });
  }

  log(`Đã xem ${properties.length} khu trọ: ${changes.length} cần đổi tên khu vực, ${skipped.length} không đoán được.`);
  for (const c of changes) {
    log(`  #${c.id} ${c.name}: "${c.from.ward}, ${c.from.province}" -> "${c.to.ward}, ${c.to.province}"`);
  }
  for (const s of skipped) log(`  Bỏ qua #${s.id} ${s.name}: ${s.reason}`);

  if (apply && changes.length > 0) {
    await prisma.$transaction(
      changes.map((c) => prisma.property.update({ where: { id: c.id }, data: { province: c.to.province, ward: c.to.ward } })),
    );
    log(`Đã cập nhật ${changes.length} khu trọ.`);
  } else if (changes.length > 0) {
    log('Chưa ghi gì (chạy thử). Thêm --apply để cập nhật database.');
  }
  return { checked: properties.length, changes, skipped, applied: apply && changes.length > 0 };
}

if (require.main === module) {
  const prisma = require('../config/prisma');
  run({ prisma, apply: process.argv.includes('--apply') })
    .then(() => prisma.$disconnect())
    .catch(async (err) => {
      console.error('Lỗi:', err.message);
      await prisma.$disconnect();
      process.exitCode = 1;
    });
}

module.exports = { nameKey, planLocationFix, run };
