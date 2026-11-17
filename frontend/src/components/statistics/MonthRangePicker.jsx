import { DatePicker, Flex, Select } from 'antd'
import dayjs from 'dayjs'
import { useIsPhone } from '../../hooks/useResponsive'

const MONTH_KEY = /^\d{4}-(0[1-9]|1[0-2])$/
const MAX_MONTHS = 24
const PRESETS = [
  { value: 'last6', label: '6 tháng gần nhất' },
  { value: 'last12', label: '12 tháng gần nhất' },
  { value: 'year', label: 'Năm nay' },
  { value: 'custom', label: 'Tùy chọn', disabled: true },
]

const toKey = (date) => date.format('YYYY-MM')
const toDate = (key) => (MONTH_KEY.test(key ?? '') ? dayjs(`${key}-01`) : null)

function presetRange(preset) {
  const now = dayjs()
  if (preset === 'last12') return { from: toKey(now.subtract(11, 'month')), to: toKey(now) }
  if (preset === 'year') return { from: toKey(now.startOf('year')), to: toKey(now) }
  return { from: toKey(now.subtract(5, 'month')), to: toKey(now) }
}

// Chọn khoảng tháng: mốc nhanh (6 tháng, 12 tháng, năm nay) hoặc chọn từ tháng / đến tháng (tối đa 24 tháng).
// value: { from, to } trên URL (trống = 6 tháng gần nhất); onChange(null) = về mặc định.
// Dùng hai ô chọn tháng riêng thay vì RangePicker vì bảng chọn của RangePicker rộng hơn màn điện thoại.
export default function MonthRangePicker({ value, onChange, disabled }) {
  const isPhone = useIsPhone()
  const isDefault = !value.from && !value.to
  const shown = isDefault ? presetRange('last6') : value
  const from = toDate(shown.from)
  const to = toDate(shown.to)
  const preset = isDefault
    ? 'last6'
    : (PRESETS.find((item) => {
        if (item.value === 'custom') return false
        const range = presetRange(item.value)
        return range.from === value.from && range.to === value.to
      })?.value ?? 'custom')

  const choosePreset = (next) => onChange(next === 'last6' ? null : presetRange(next))
  const change = (key, date) => {
    if (!date) return
    onChange({ from: shown.from, to: shown.to, [key]: toKey(date) })
  }

  return (
    <Flex gap={8} wrap align="center">
      <Select
        aria-label="Khoảng thời gian"
        value={preset}
        options={PRESETS}
        onChange={choosePreset}
        disabled={disabled}
        style={{ flex: isPhone ? '1 1 100%' : '0 0 190px' }}
      />
      <Flex gap={8} style={{ flex: isPhone ? '1 1 100%' : '0 1 auto' }}>
        <DatePicker
          aria-label="Từ tháng"
          picker="month"
          format="MM/YYYY"
          placeholder="Từ tháng"
          allowClear={false}
          inputReadOnly={isPhone}
          value={from}
          disabled={disabled}
          disabledDate={(date) => to !== null && (date.isAfter(to, 'month') || to.diff(date, 'month') >= MAX_MONTHS)}
          onChange={(date) => change('from', date)}
          style={{ flex: 1, minWidth: 0 }}
        />
        <DatePicker
          aria-label="Đến tháng"
          picker="month"
          format="MM/YYYY"
          placeholder="Đến tháng"
          allowClear={false}
          inputReadOnly={isPhone}
          value={to}
          disabled={disabled}
          disabledDate={(date) => from !== null && (date.isBefore(from, 'month') || date.diff(from, 'month') >= MAX_MONTHS)}
          onChange={(date) => change('to', date)}
          style={{ flex: 1, minWidth: 0 }}
        />
      </Flex>
    </Flex>
  )
}
