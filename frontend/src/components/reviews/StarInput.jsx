import { Star } from 'lucide-react'
import { useId } from 'react'
import './reviews.css'

const LABELS = ['Rất tệ', 'Chưa tốt', 'Bình thường', 'Tốt', 'Rất tốt']

// Ô chấm sao 1-5 dùng làm control của antd Form.Item (value: số sao hoặc null).
// Dùng radio gốc của trình duyệt (ẩn khỏi mắt, vẫn bấm Tab / phím mũi tên được) nên mỗi sao có tên đọc
// "3 sao - Bình thường"; vùng bấm mỗi sao 44x44px. Có nút bỏ chấm sao.
export default function StarInput({ id, value = null, onChange }) {
  const name = useId()
  return (
    <div className="dh-star-input">
      <div role="radiogroup" aria-label="Số sao" id={id} className="dh-star-input__stars">
        {[1, 2, 3, 4, 5].map((stars) => (
          <label key={stars} className="dh-star-input__star">
            <input
              type="radio"
              name={name}
              value={stars}
              checked={value === stars}
              onChange={() => onChange?.(stars)}
              className="dh-sr-only"
              aria-label={`${stars} sao - ${LABELS[stars - 1]}`}
            />
            <Star size={28} aria-hidden="true" className={value && stars <= value ? 'dh-stars__icon dh-stars__icon--on' : 'dh-stars__icon'} />
          </label>
        ))}
      </div>
      <span className="dh-star-input__label" aria-live="polite">
        {value ? `${value} sao · ${LABELS[value - 1]}` : 'Chưa chấm sao'}
      </span>
      {value && (
        <button type="button" className="dh-star-input__clear" onClick={() => onChange?.(null)}>
          Bỏ chấm sao
        </button>
      )}
    </div>
  )
}
