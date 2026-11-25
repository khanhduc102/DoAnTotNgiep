// Khoảng tháng được lập hóa đơn mới cho một hợp đồng, giống quy tắc của máy chủ (UC-05):
// trong thời hạn hợp đồng, không ở tương lai, sau tháng của hóa đơn gần nhất.
// Tháng hiện tại tính theo giờ máy người dùng; máy chủ vẫn kiểm tra lại theo giờ Việt Nam.
import { formatDay } from './format'

export const monthKey = (month, year) => `${year}-${String(month).padStart(2, '0')}`

const fromKey = (key) => {
  const [year, month] = key.split('-').map(Number)
  return { month, year }
}

const nextMonthKey = ({ month, year }) => (month === 12 ? monthKey(1, year + 1) : monthKey(month + 1, year))

// Trả về { from, to } (mỗi đầu là { month, year }) hoặc { reason } khi không còn tháng nào lập được
export function invoiceMonthRange(contract, now = new Date()) {
  const start = contract.startDate.slice(0, 7)
  const end = contract.endDate.slice(0, 7)
  const current = monthKey(now.getMonth() + 1, now.getFullYear())
  const latest = contract.latestInvoice
  const afterLatest = latest ? nextMonthKey(latest) : start
  const from = afterLatest > start ? afterLatest : start
  const to = end < current ? end : current

  if (from <= to) return { from: fromKey(from), to: fromKey(to) }
  if (start > current) return { reason: `Hợp đồng bắt đầu từ ${formatDay(contract.startDate)}` }
  if (latest && monthKey(latest.month, latest.year) >= end) return { reason: 'Đã lập đủ hóa đơn đến hết hợp đồng' }
  return { reason: `Đã lập hóa đơn tháng ${latest.month}/${latest.year}` }
}
