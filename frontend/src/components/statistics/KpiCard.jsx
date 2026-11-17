import { Card, Flex, Typography } from 'antd'

const { Text } = Typography
const valueStyle = { fontSize: 24, fontWeight: 600, lineHeight: 1.3, fontVariantNumeric: 'tabular-nums', overflowWrap: 'anywhere' }

// Thẻ số liệu: tên chỉ số, giá trị lớn, children (vd thanh tiến độ), dòng giải thích, action (liên kết đi tiếp)
export default function KpiCard({ title, value, description, children, action, testId }) {
  return (
    <Card style={{ height: '100%' }} styles={{ body: { padding: 16 } }} data-testid={testId}>
      <Flex vertical gap={4}>
        <Text type="secondary">{title}</Text>
        <div style={valueStyle} data-kpi-value>
          {value}
        </div>
        {children}
        {description && (
          <Text type="secondary" style={{ fontSize: 13 }}>
            {description}
          </Text>
        )}
        {action && <div className="kpi-card-action">{action}</div>}
      </Flex>
    </Card>
  )
}
