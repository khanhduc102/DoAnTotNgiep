import { Tag } from 'antd'
import { statusInfo } from '../../config/statuses'

// Badge trạng thái. type: 'post' (tin đăng) | 'room' (phòng) | 'user' (tài khoản) | 'request' (yêu cầu thuê) | 'invoice' (hóa đơn) | 'contract' (hợp đồng)
export default function StatusTag({ type, status }) {
  const { label, color } = statusInfo(type, status)
  return <Tag color={color}>{label}</Tag>
}
