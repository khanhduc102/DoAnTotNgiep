import { Flex, Typography } from 'antd'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { formatMoney } from '../../utils/format'
import { tooltipBoxStyle } from './chartTheme'

const { Text } = Typography
const percentFormat = new Intl.NumberFormat('vi-VN', { maximumFractionDigits: 1 })
const percent = (value, total) => `${percentFormat.format((value / total) * 100)}%`

function SliceTooltip({ active, payload, total }) {
  if (!active || !payload?.length) return null
  const part = payload[0].payload
  return (
    <div style={tooltipBoxStyle}>
      <strong>{part.label}</strong>: {formatMoney(part.value)} ({percent(part.value, total)})
    </div>
  )
}

// Biểu đồ vành khuyên cơ cấu theo thành phần. parts = [{ key, label, color, value }].
// Chú thích bên dưới luôn hiện đủ các thành phần kèm số tiền và tỷ lệ (kể cả thành phần bằng 0).
export default function BreakdownPieChart({ parts, ariaLabel }) {
  const total = parts.reduce((sum, part) => sum + part.value, 0)
  const slices = parts.filter((part) => part.value > 0)
  return (
    <Flex vertical gap={12}>
      <div role="img" aria-label={ariaLabel} style={{ width: '100%', height: 200 }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={slices}
              dataKey="value"
              nameKey="label"
              innerRadius="58%"
              outerRadius="90%"
              startAngle={90}
              endAngle={-270}
              stroke="#fff"
              strokeWidth={2}
            >
              {slices.map((part) => (
                <Cell key={part.key} fill={part.color} />
              ))}
            </Pie>
            <Tooltip content={(props) => <SliceTooltip {...props} total={total} />} />
          </PieChart>
        </ResponsiveContainer>
      </div>
      <Flex vertical gap={6} data-testid="breakdown-legend">
        {parts.map((part) => (
          <Flex key={part.key} align="center" gap={8} data-part={part.key}>
            <span style={{ width: 10, height: 10, borderRadius: 2, background: part.color, flex: 'none' }} />
            <Text style={{ flex: 1 }}>{part.label}</Text>
            <Text strong style={{ fontVariantNumeric: 'tabular-nums' }}>
              {formatMoney(part.value)}
            </Text>
            <Text type="secondary" style={{ width: 52, textAlign: 'right', fontVariantNumeric: 'tabular-nums' }}>
              {total > 0 ? percent(part.value, total) : '–'}
            </Text>
          </Flex>
        ))}
      </Flex>
    </Flex>
  )
}
