import { statusInfo } from '../../config/statuses'
import './ui.css'

// Huy hiệu trạng thái: màu theo tông cố định (tokens.statusTones) và LUÔN có chữ.
// type: 'post' | 'room' | 'user' | 'request' | 'invoice' | 'contract'
export default function StatusBadge({ type, status }) {
  const { label, tone } = statusInfo(type, status)
  return <ToneBadge tone={tone}>{label}</ToneBadge>
}

// Huy hiệu với chữ tùy ý (vd "Còn nợ 2.000.000 đ"). tone: pending | success | danger | unpaid | neutral | info
export function ToneBadge({ tone = 'neutral', children }) {
  return <span className={`dh-badge dh-badge--${tone}`}>{children}</span>
}
