import { Table, Typography } from 'antd'
import { formatMonth } from '../../utils/format'

const { Text } = Typography
const numeric = { fontVariantNumeric: 'tabular-nums' }

// Bảng số liệu theo tháng (bản dạng bảng của biểu đồ) kèm dòng tổng.
// columns = [{ key, title, format }]; cột "Tháng" cố định bên trái khi cuộn ngang trên điện thoại.
export default function StatisticsTable({ rows, columns }) {
  const tableColumns = [
    { title: 'Tháng', dataIndex: 'month', key: 'month', fixed: 'left', width: 96, render: (month) => formatMonth(month) },
    ...columns.map((column) => ({
      title: column.title,
      dataIndex: column.key,
      key: column.key,
      align: 'right',
      render: (value) => <span style={numeric}>{column.format(value)}</span>,
    })),
  ]
  const totals = Object.fromEntries(columns.map((column) => [column.key, rows.reduce((sum, row) => sum + row[column.key], 0)]))
  return (
    <Table
      rowKey="month"
      size="small"
      columns={tableColumns}
      dataSource={rows}
      pagination={false}
      scroll={{ x: 'max-content' }}
      summary={() => (
        <Table.Summary.Row>
          <Table.Summary.Cell index={0} fixed="left">
            <Text strong>Tổng</Text>
          </Table.Summary.Cell>
          {columns.map((column, index) => (
            <Table.Summary.Cell key={column.key} index={index + 1} align="right">
              <Text strong style={numeric}>
                {column.format(totals[column.key])}
              </Text>
            </Table.Summary.Cell>
          ))}
        </Table.Summary.Row>
      )}
    />
  )
}
