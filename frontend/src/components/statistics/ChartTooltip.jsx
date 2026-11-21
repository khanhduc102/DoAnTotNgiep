import { formatMonth } from '../../utils/format'
import { MUTED_TEXT, tooltipBoxStyle } from './chartTheme'

const rowStyle = { display: 'flex', alignItems: 'center', gap: 8, lineHeight: '22px' }
const swatchStyle = (color) => ({ width: 10, height: 10, borderRadius: 2, background: color, flex: 'none' })

// Hộp thông tin khi rê chuột / chạm vào một cột: tháng và các dòng { label, value, color?, strong? }.
// Chữ dùng màu chữ thường; ô màu nhỏ bên cạnh cho biết dòng thuộc chuỗi nào.
export default function ChartTooltip({ active, payload, rows }) {
  if (!active || !payload?.length) return null
  const row = payload[0].payload
  return (
    <div style={{ ...tooltipBoxStyle, minWidth: 190 }}>
      <div style={{ fontWeight: 600, marginBottom: 4 }}>Tháng {formatMonth(row.month)}</div>
      {rows(row).map((item) => (
        <div key={item.label} style={rowStyle}>
          <span style={item.color ? swatchStyle(item.color) : { width: 10, flex: 'none' }} />
          <span style={{ flex: 1, color: MUTED_TEXT }}>{item.label}</span>
          <span style={{ fontWeight: item.strong ? 600 : 400, fontVariantNumeric: 'tabular-nums' }}>{item.value}</span>
        </div>
      ))}
    </div>
  )
}
