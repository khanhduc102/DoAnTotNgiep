import './illustrations.css'

// Ảnh minh họa trang chủ: dãy nhà trọ, căn hộ có cửa sổ sáng đèn, cây xanh, ghim bản đồ trên phòng còn trống.
// Chỉ để trang trí (aria-hidden); nội dung đã nói bằng chữ bên cạnh.
export default function CityIllustration({ className = '' }) {
  const windows = []
  for (let row = 0; row < 5; row += 1) {
    for (let col = 0; col < 3; col += 1) {
      const lit = (row + col) % 3 === 0
      windows.push(
        <rect
          key={`${row}-${col}`}
          x={92 + col * 40}
          y={118 + row * 38}
          width="24"
          height="22"
          rx="3"
          className={lit ? 'f-accent-soft' : 'f-primary-soft'}
        />,
      )
    }
  }

  return (
    <svg className={`dh-ill ${className}`.trim()} viewBox="0 0 480 360" aria-hidden="true" focusable="false">
      {/* Nền: khối bo tròn và mặt trời */}
      <rect x="16" y="28" width="448" height="312" rx="40" className="f-bg" />
      <circle cx="396" cy="84" r="34" className="f-bg2" />
      {/* Mây */}
      <g className="f-surface">
        <ellipse cx="300" cy="82" rx="38" ry="14" />
        <ellipse cx="322" cy="70" rx="24" ry="16" />
        <ellipse cx="120" cy="66" rx="30" ry="11" />
        <ellipse cx="136" cy="57" rx="18" ry="12" />
      </g>

      {/* Tòa căn hộ cao */}
      <rect x="72" y="92" width="140" height="232" rx="8" className="f-surface" />
      <rect x="72" y="92" width="140" height="232" rx="8" className="s-primary" strokeWidth="4" />
      <rect x="72" y="92" width="140" height="16" rx="6" className="f-primary" />
      {windows}
      <rect x="126" y="290" width="32" height="34" rx="4" className="f-primary" />

      {/* Nhà trọ thấp, mái ngói */}
      <rect x="236" y="196" width="150" height="128" rx="6" className="f-surface" />
      <rect x="236" y="196" width="150" height="128" rx="6" className="s-primary" strokeWidth="4" />
      <path d="M224 204 311 148l87 56Z" className="f-accent" />
      <rect x="258" y="226" width="34" height="30" rx="3" className="f-primary-soft" />
      <rect x="330" y="226" width="34" height="30" rx="3" className="f-accent-soft" />
      <path d="M275 226v30M258 241h34M347 226v30M330 241h34" className="s-primary" strokeWidth="3" />
      <rect x="292" y="272" width="38" height="52" rx="4" className="f-primary" />
      <circle cx="322" cy="300" r="3" className="f-surface" />

      {/* Ghim bản đồ trên nhà trọ: "phòng còn trống ở đây" */}
      <path d="M311 64c-18 0-32 14-32 31 0 24 32 49 32 49s32-25 32-49c0-17-14-31-32-31Z" className="f-accent" />
      <circle cx="311" cy="95" r="12" className="f-surface" />

      {/* Cây */}
      <rect x="412" y="268" width="10" height="56" rx="4" className="f-primary" />
      <circle cx="417" cy="250" r="30" className="f-primary" />
      <circle cx="400" cy="262" r="18" className="f-primary" />
      <rect x="40" y="282" width="8" height="42" rx="3" className="f-primary" />
      <circle cx="44" cy="270" r="20" className="f-primary" />

      {/* Mặt đất */}
      <rect x="24" y="322" width="432" height="8" rx="4" className="f-border" />
    </svg>
  )
}
