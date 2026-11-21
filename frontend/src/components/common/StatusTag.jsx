import StatusBadge from '../ui/StatusBadge'

// Badge trạng thái. type: 'post' (tin đăng) | 'room' (phòng) | 'user' (tài khoản) | 'request' (yêu cầu thuê) | 'invoice' (hóa đơn) | 'contract' (hợp đồng)
// Giữ tên cũ để các trang không phải đổi import; màu lấy theo tông trong theme/tokens.js.
export default function StatusTag({ type, status }) {
  return <StatusBadge type={type} status={status} />
}
