import './illustrations.css'

// Ảnh minh họa trang đăng nhập / đăng ký và khối "Bạn là chủ trọ?": ngôi nhà, chìa khóa, hợp đồng có dấu tích,
// thẻ đánh giá 5 sao. Chỉ để trang trí (aria-hidden).
export default function KeyIllustration({ className = '' }) {
  return (
    <svg className={`dh-ill ${className}`.trim()} viewBox="0 0 400 320" aria-hidden="true" focusable="false">
      <circle cx="200" cy="168" r="140" className="f-bg" />
      <circle cx="326" cy="58" r="22" className="f-bg2" />

      {/* Ngôi nhà */}
      <path d="M96 150 200 72l104 78" className="s-primary" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="118" y="144" width="164" height="132" rx="10" className="f-surface" />
      <rect x="118" y="144" width="164" height="132" rx="10" className="s-primary" strokeWidth="5" />
      <rect x="180" y="200" width="40" height="76" rx="6" className="f-primary" />
      <circle cx="210" cy="240" r="4" className="f-accent-soft" />
      <rect x="136" y="166" width="32" height="28" rx="4" className="f-accent-soft" />
      <rect x="232" y="166" width="32" height="28" rx="4" className="f-primary-soft" />

      {/* Chìa khóa */}
      <g transform="rotate(-24 92 236)">
        <circle cx="70" cy="236" r="22" className="f-accent" />
        <circle cx="70" cy="236" r="9" className="f-bg" />
        <rect x="88" y="230" width="66" height="12" rx="4" className="f-accent" />
        <rect x="132" y="240" width="9" height="16" rx="2" className="f-accent" />
        <rect x="146" y="240" width="8" height="12" rx="2" className="f-accent" />
      </g>

      {/* Hợp đồng có dấu tích */}
      <g transform="rotate(8 316 214)">
        <rect x="282" y="164" width="70" height="92" rx="8" className="f-surface" />
        <rect x="282" y="164" width="70" height="92" rx="8" className="s-strong" strokeWidth="3" />
        <path d="M296 186h42M296 200h42M296 214h28" className="s-strong" strokeWidth="4" strokeLinecap="round" />
        <circle cx="336" cy="238" r="15" className="f-primary" />
        <path d="m329 238 5 5 10-10" className="s-surface" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      </g>

      {/* Thẻ đánh giá */}
      <rect x="64" y="78" width="104" height="36" rx="18" className="f-surface" />
      <g className="f-star">
        {[0, 1, 2, 3, 4].map((i) => (
          <path
            key={i}
            transform={`translate(${78 + i * 17} 87)`}
            d="m8 0 2.4 5 5.6.8-4 3.9.9 5.5L8 12.6l-4.9 2.6.9-5.5-4-3.9L5.6 5Z"
          />
        ))}
      </g>

      <rect x="40" y="290" width="320" height="8" rx="4" className="f-border" />
    </svg>
  )
}
