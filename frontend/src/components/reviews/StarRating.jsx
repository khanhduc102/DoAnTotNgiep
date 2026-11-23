import { Star } from 'lucide-react'
import { formatStars } from './reviewFormat'
import './reviews.css'

// Phần tô của một ngôi sao: 0, nửa sao hoặc cả sao (làm tròn tới 0,5 gần nhất)
function fillOf(value, star) {
  const rounded = Math.round((value ?? 0) * 2) / 2
  return Math.min(Math.max(rounded - (star - 1), 0), 1)
}

// Hiển thị số sao (chỉ để xem): 5 ngôi sao, tô đầy / nửa sao theo điểm; luôn có chữ cho trình đọc màn hình.
// showValue: hiện thêm số điểm bên cạnh (vd "4,5 (12)"); count: số đánh giá.
export default function StarRating({ value, size = 16, showValue = false, count }) {
  const label = `${formatStars(value)} trên 5 sao${count !== undefined ? `, ${count} đánh giá` : ''}`
  return (
    <span className="dh-stars" role="img" aria-label={label}>
      {[1, 2, 3, 4, 5].map((star) => {
        const fill = fillOf(value, star)
        return (
          <span key={star} className="dh-stars__slot" style={{ width: size, height: size }} aria-hidden="true">
            <Star size={size} className="dh-stars__icon" />
            {fill > 0 && (
              <span className="dh-stars__fill" style={{ width: `${fill * 100}%` }}>
                <Star size={size} className="dh-stars__icon dh-stars__icon--on" />
              </span>
            )}
          </span>
        )
      })}
      {showValue && (
        <span className="dh-stars__value" aria-hidden="true">
          {formatStars(value)}
          {count !== undefined && <span className="dh-stars__count"> ({count})</span>}
        </span>
      )}
    </span>
  )
}
