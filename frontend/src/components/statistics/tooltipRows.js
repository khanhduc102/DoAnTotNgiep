import { formatMoney, formatNumber } from '../../utils/format'
import { INVOICE_PARTS, ROLE_SERIES } from './chartTheme'

// Dòng tooltip cho cột tiền theo tháng: tổng, từng thành phần hóa đơn và số hóa đơn.
// totalLabel: "Doanh thu" (chủ trọ) hoặc "Giá trị giao dịch" (Admin)
export function moneyTooltipRows(totalLabel) {
  return (row) => [
    { label: totalLabel, value: formatMoney(row.total), strong: true },
    ...INVOICE_PARTS.map((part) => ({ label: part.label, value: formatMoney(row[part.key]), color: part.color })),
    { label: 'Số hóa đơn', value: formatNumber(row.invoiceCount) },
  ]
}

// Dòng tooltip cho cột tài khoản mới theo vai trò
export function newUserTooltipRows(row) {
  return [
    ...ROLE_SERIES.map((role) => ({ label: role.label, value: formatNumber(row[role.key]), color: role.color })),
    { label: 'Tổng', value: formatNumber(row.total), strong: true },
  ]
}
