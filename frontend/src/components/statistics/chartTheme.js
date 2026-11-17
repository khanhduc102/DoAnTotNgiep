// Màu và nhãn dùng chung cho biểu đồ thống kê.
// Bảng màu thứ tự cố định (đã chạy kiểm tra phân biệt màu cho người mù màu, cặp kề nhau ΔE ≥ 9):
// xanh dương, cam, xanh ngọc, vàng. Xanh ngọc và vàng tương phản thấp trên nền trắng nên mọi biểu đồ
// đều có chú thích kèm số liệu và bảng chi tiết bên dưới, không dựa vào màu đơn thuần.
export const SERIES_COLORS = ['#2a78d6', '#eb6834', '#1baf7a', '#eda100']

export const AXIS_STYLE = { tick: '#595959', line: '#d9d9d9', grid: '#f0f0f0' }

// Các thành phần của hóa đơn, màu theo thành phần (không đổi giữa các biểu đồ)
export const INVOICE_PARTS = [
  { key: 'roomAmount', label: 'Tiền phòng', color: SERIES_COLORS[0] },
  { key: 'electricAmount', label: 'Tiền điện', color: SERIES_COLORS[1] },
  { key: 'waterAmount', label: 'Tiền nước', color: SERIES_COLORS[2] },
  { key: 'otherFees', label: 'Phí khác', color: SERIES_COLORS[3] },
]

// Vai trò người dùng, màu theo vai trò
export const ROLE_SERIES = [
  { key: 'TENANT', label: 'Người thuê', color: SERIES_COLORS[0] },
  { key: 'OWNER', label: 'Chủ trọ', color: SERIES_COLORS[1] },
  { key: 'ADMIN', label: 'Quản trị viên', color: SERIES_COLORS[2] },
]

// Hộp thông tin khi rê chuột / chạm vào biểu đồ
export const tooltipBoxStyle = {
  background: '#fff',
  border: '1px solid #f0f0f0',
  borderRadius: 8,
  boxShadow: '0 6px 16px rgba(0, 0, 0, 0.08)',
  padding: '8px 12px',
  fontSize: 13,
}
