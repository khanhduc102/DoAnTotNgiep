import './rooms.css'

// Ảnh minh họa nét mảnh khi phòng chưa có ảnh: khung cửa sổ, giường, chậu cây. Màu theo token, không dùng ảnh thật.
export default function RoomImagePlaceholder({ label = 'Chưa có ảnh' }) {
  return (
    <div className="dh-room-placeholder" role="img" aria-label={label}>
      <svg viewBox="0 0 160 110" fill="none" aria-hidden="true">
        <g style={{ stroke: 'var(--dh-color-border-strong)' }} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M8 96h144" />
          <rect x="58" y="14" width="44" height="36" rx="3" />
          <path d="M80 14v36M58 32h44" />
          <path d="M22 96V70a6 6 0 0 1 6-6h40a6 6 0 0 1 6 6v26" />
          <path d="M22 80h52" />
          <rect x="28" y="68" width="16" height="10" rx="3" />
          <path d="M122 96h18l-3-16h-12l-3 16Z" />
          <path d="M131 80c0-10-6-14-10-16M131 80c0-12 5-18 11-20M131 80V62" />
        </g>
        <g style={{ fill: 'var(--dh-color-primary-soft)' }}>
          <rect x="59" y="15" width="20" height="16" rx="2" />
          <rect x="81" y="33" width="20" height="16" rx="2" />
        </g>
      </svg>
      <span>{label}</span>
    </div>
  )
}
