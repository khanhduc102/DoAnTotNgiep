// Định dạng số theo kiểu Việt Nam (dấu chấm ngăn hàng nghìn)
const numberFormat = new Intl.NumberFormat('vi-VN')

export function formatMoney(value) {
  return value === null || value === undefined ? '' : `${numberFormat.format(value)} đ`
}

export function formatArea(value) {
  return value === null || value === undefined ? '' : `${numberFormat.format(value)} m²`
}

export function formatDate(value) {
  return value ? new Date(value).toLocaleDateString('vi-VN') : ''
}

// Cho antd InputNumber: hiện 2500000 thành 2.500.000 và đọc ngược lại
export const moneyInputProps = {
  formatter: (value) => (value === undefined || value === null || value === '' ? '' : numberFormat.format(value)),
  parser: (text) => (text ? text.replace(/\D/g, '') : ''),
}

// Ngày dạng "YYYY-MM-DD" (cột DATE, vd ngày dự kiến vào ở) -> "01/12/2026", không phụ thuộc múi giờ.
// Không có ngày thì hiện "—" (tránh dòng chữ bị trống)
export function formatDay(value) {
  if (!value) return '—'
  const [year, month, day] = value.split('-')
  return `${day}/${month}/${year}`
}

// Ngày theo giờ máy người dùng -> "YYYY-MM-DD" (dùng cho ô chọn ngày)
export function toDayString(date) {
  const pad = (n) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

// "YYYY-MM-DD" cộng thêm số tháng và số ngày (vd 12 tháng trừ 1 ngày)
export function addToDay(day, { months = 0, days = 0 }) {
  const [year, month, date] = day.split('-').map(Number)
  return toDayString(new Date(year, month - 1 + months, date + days))
}

// Tháng "YYYY-MM" -> "10/2026" (đầy đủ) hoặc "T10/26" (nhãn trục biểu đồ, gọn cho màn hẹp)
export function formatMonth(key, { short = false } = {}) {
  if (!key) return ''
  const [year, month] = key.split('-')
  return short ? `T${Number(month)}/${year.slice(2)}` : `${month}/${year}`
}

// Tiền rút gọn cho trục biểu đồ: 2.180.000 -> "2,2 tr", 1.500.000.000 -> "1,5 tỷ", 85.000 -> "85k"
const shortFormat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 })
export function formatMoneyShort(value) {
  const abs = Math.abs(value)
  if (abs >= 1e9) return `${shortFormat.format(value / 1e9)} tỷ`
  if (abs >= 1e6) return `${shortFormat.format(value / 1e6)} tr`
  if (abs >= 1e3) return `${shortFormat.format(value / 1e3)}k`
  return shortFormat.format(value)
}

export function formatNumber(value) {
  return value === null || value === undefined ? '' : numberFormat.format(value)
}
