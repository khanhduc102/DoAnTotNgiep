import { formatStars } from './reviewFormat'
import StarRating from './StarRating'

// Tổng hợp đánh giá: điểm trung bình, số đánh giá, thanh phân bố 5 → 1 sao (kèm số)
export default function RatingSummary({ summary }) {
  if (summary.ratingCount === 0) {
    return <p className="dh-text-muted">Chưa có đánh giá chấm sao. Người đã thuê phòng có thể chấm sao và gửi ảnh thực tế.</p>
  }
  return (
    <div className="dh-rating-summary">
      <div className="dh-rating-summary__score">
        <span className="dh-rating-summary__value">{formatStars(summary.average)}</span>
        <StarRating value={summary.average} size={20} count={summary.ratingCount} />
        <span className="dh-text-muted">{summary.ratingCount} đánh giá của người đã thuê</span>
      </div>
      <ul className="dh-rating-bars" aria-label="Phân bố số sao">
        {[5, 4, 3, 2, 1].map((stars) => {
          const count = summary.distribution[stars] ?? 0
          const percent = Math.round((count / summary.ratingCount) * 100)
          return (
            <li key={stars}>
              <span className="dh-rating-bars__label">{stars} sao</span>
              <span className="dh-rating-bars__track" aria-hidden="true">
                <span className="dh-rating-bars__fill" style={{ width: `${percent}%` }} />
              </span>
              <span className="dh-rating-bars__count">{count}</span>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
