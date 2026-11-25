// Ngày tháng dùng chung: "hôm nay" theo giờ Việt Nam (UTC+7), cột DATE <-> "YYYY-MM-DD"
const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000;

// "YYYY-MM-DD" của hôm nay theo giờ Việt Nam
function todayInVietnam(now = new Date()) {
  return new Date(now.getTime() + VIETNAM_OFFSET_MS).toISOString().slice(0, 10);
}

// Cột DATE (Date lúc 00:00 UTC) -> "YYYY-MM-DD"
function toDay(value) {
  return value ? value.toISOString().slice(0, 10) : null;
}

// Tuổi tròn (số năm đã qua sinh nhật) tính đến hôm nay theo giờ Việt Nam; birthDate là cột DATE
function ageFrom(birthDate, now = new Date()) {
  if (!birthDate) return null;
  const [year, month, day] = todayInVietnam(now).split('-').map(Number);
  const age = year - birthDate.getUTCFullYear();
  const hadBirthday = month > birthDate.getUTCMonth() + 1 || (month === birthDate.getUTCMonth() + 1 && day >= birthDate.getUTCDate());
  return hadBirthday ? age : age - 1;
}

// Ngày đầu và ngày cuối của tháng: ["2026-02-01", "2026-02-28"]
function monthRange(month, year) {
  const first = new Date(Date.UTC(year, month - 1, 1)).toISOString().slice(0, 10);
  const last = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
  return [first, last];
}

// ---- Tháng dạng "YYYY-MM" (thống kê UC-09) ----

// "YYYY-MM" của tháng hiện tại theo giờ Việt Nam
function currentMonthKey(now = new Date()) {
  return todayInVietnam(now).slice(0, 7);
}

// "YYYY-MM" cộng thêm n tháng (n có thể âm)
function addMonths(key, n) {
  const [year, month] = key.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1 + n, 1)).toISOString().slice(0, 7);
}

// Danh sách tháng từ from đến to (tính cả hai đầu)
function monthKeysBetween(from, to) {
  const keys = [];
  for (let key = from; key <= to; key = addMonths(key, 1)) keys.push(key);
  return keys;
}

// Thời điểm 00:00 ngày 1 của tháng theo giờ Việt Nam, đổi ra Date (UTC) để so với cột DATETIME
function vietnamMonthStart(key) {
  const [year, month] = key.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, 1) - VIETNAM_OFFSET_MS);
}

module.exports = { todayInVietnam, toDay, ageFrom, monthRange, currentMonthKey, addMonths, monthKeysBetween, vietnamMonthStart };
