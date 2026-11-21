import { formatMoney } from '../../utils/format'
import './ui.css'

// Số tiền định dạng "2.000.000 đ", chữ số đều cột.
// variant: 'default' | 'strong' | 'price' (giá phòng, màu nhấn) | 'total' (tổng, cỡ lớn) | 'debt' (còn nợ)
export default function MoneyText({ value, variant = 'default', suffix }) {
  return (
    <span className={`dh-money${variant === 'default' ? '' : ` dh-money--${variant}`}`}>
      {formatMoney(value)}
      {suffix}
    </span>
  )
}
