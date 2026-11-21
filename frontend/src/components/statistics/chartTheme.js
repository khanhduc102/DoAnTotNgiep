// Màu và nhãn dùng chung cho biểu đồ thống kê. Mọi giá trị lấy từ theme/tokens.js (chart, colors, font...).
// Bảng màu đã kiểm tra cho người mù màu, xem ghi chú tại tokens.chart.
import { chart, colors, font, radius, shadow, space } from '../../theme/tokens'

export const SERIES_COLORS = chart.series

export const AXIS_STYLE = { tick: chart.tick, line: chart.axis, grid: chart.grid, cursor: chart.cursor }

// Các thành phần của hóa đơn, màu theo thành phần (không đổi giữa các biểu đồ)
export const INVOICE_PARTS = [
  { key: 'roomAmount', label: 'Tiền phòng', color: SERIES_COLORS[0] },
  { key: 'electricAmount', label: 'Tiền điện', color: SERIES_COLORS[1] },
  { key: 'waterAmount', label: 'Tiền nước', color: SERIES_COLORS[2] },
  { key: 'otherFees', label: 'Phí khác', color: SERIES_COLORS[3] },
]

// Vai trò người dùng, màu theo vai trò (3 màu đầu: đạt kiểm tra khi so mọi cặp)
export const ROLE_SERIES = [
  { key: 'TENANT', label: 'Người thuê', color: SERIES_COLORS[0] },
  { key: 'OWNER', label: 'Chủ trọ', color: SERIES_COLORS[1] },
  { key: 'ADMIN', label: 'Quản trị viên', color: SERIES_COLORS[2] },
]

// Hộp thông tin khi rê chuột / chạm vào biểu đồ
export const tooltipBoxStyle = {
  background: colors.surface,
  border: `1px solid ${colors.border}`,
  borderRadius: radius,
  boxShadow: shadow.raised,
  padding: `${space.sm}px ${space.md}px`,
  fontSize: font.size.small,
  color: colors.text,
}

// Màu chữ phụ trong hộp thông tin, chú thích
export const MUTED_TEXT = colors.textSecondary
export const MARK_GAP_COLOR = colors.surface
