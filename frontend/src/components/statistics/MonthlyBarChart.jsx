import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { useIsPhone } from '../../hooks/useResponsive'
import { colors, font } from '../../theme/tokens'
import { formatMonth, formatMoneyShort } from '../../utils/format'
import { AXIS_STYLE, MARK_GAP_COLOR } from './chartTheme'
import ChartTooltip from './ChartTooltip'

// Biểu đồ cột theo tháng. series = [{ key, label, color }]; nhiều chuỗi thì xếp chồng và có chú thích.
// tooltipRows(row) -> các dòng hiện khi rê chuột / chạm vào cột.
export default function MonthlyBarChart({ data, series, tooltipRows, axisFormatter = formatMoneyShort, height = 280, ariaLabel }) {
  const isPhone = useIsPhone()
  const stacked = series.length > 1
  // Điện thoại: nhãn tháng gọn hơn ("10/26" thay cho "T10/26"), chữ trục nhỏ hơn,
  // nhãn chồng nhau thì tự bỏ bớt (luôn giữ tháng đầu và cuối)
  const rows = data.map((row) => ({ ...row, label: formatMonth(row.month, { short: true }).slice(isPhone ? 1 : 0) }))
  const tick = { fill: AXIS_STYLE.tick, fontSize: isPhone ? font.size.chartTick : font.size.small }
  return (
    <div role="img" aria-label={ariaLabel} style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={rows} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid vertical={false} stroke={AXIS_STYLE.grid} />
          <XAxis
            dataKey="label"
            tick={tick}
            tickLine={false}
            axisLine={{ stroke: AXIS_STYLE.line }}
            interval={isPhone ? 'preserveStartEnd' : 0}
            minTickGap={6}
          />
          <YAxis tick={tick} tickLine={false} axisLine={false} tickFormatter={axisFormatter} width={52} allowDecimals={false} />
          <Tooltip cursor={{ fill: AXIS_STYLE.cursor }} content={(props) => <ChartTooltip {...props} rows={tooltipRows} />} />
          {stacked && (
            <Legend
              verticalAlign="top"
              align="left"
              iconType="square"
              iconSize={10}
              height={32}
              // Giữ thứ tự chú thích theo thứ tự chuỗi (mặc định Recharts xếp theo chữ cái)
              itemSorter={(item) => series.findIndex((entry) => entry.key === item.dataKey)}
              formatter={(value) => <span style={{ color: colors.text, fontSize: font.size.small }}>{value}</span>}
            />
          )}
          {series.map((item, index) => (
            <Bar
              key={item.key}
              dataKey={item.key}
              name={item.label}
              fill={item.color}
              stackId={stacked ? 'total' : undefined}
              maxBarSize={36}
              // Đầu cột bo 4px; các đoạn xếp chồng cách nhau bằng khe 2px màu nền thẻ
              radius={index === series.length - 1 ? [4, 4, 0, 0] : 0}
              stroke={stacked ? MARK_GAP_COLOR : undefined}
              strokeWidth={stacked ? 2 : 0}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
