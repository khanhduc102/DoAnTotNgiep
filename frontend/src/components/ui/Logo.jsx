import { Link } from 'react-router'
import './ui.css'

// Logo DUCHOME: hình mái nhà nét đơn + chữ. compact: chỉ hiện hình (màn rất hẹp)
export default function Logo({ to = '/', compact = false }) {
  return (
    <Link to={to} className="dh-logo" aria-label="DUCHOME - về trang chủ">
      <svg className="dh-logo__mark" width="28" height="28" viewBox="0 0 28 28" fill="none" aria-hidden="true">
        <rect width="28" height="28" rx="8" fill="currentColor" />
        <path d="M7 13.5 14 8l7 5.5V20a1 1 0 0 1-1 1h-3.5v-4.5h-5V21H8a1 1 0 0 1-1-1v-6.5Z" style={{ stroke: 'var(--dh-color-surface)' }} strokeWidth="1.75" strokeLinejoin="round" />
      </svg>
      {!compact && <span className="dh-logo__text">DUCHOME</span>}
    </Link>
  )
}
