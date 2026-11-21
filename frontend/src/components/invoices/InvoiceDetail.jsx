import { Descriptions, Typography } from 'antd'
import { useIsPhone } from '../../hooks/useResponsive'
import { formatDate, formatMoney } from '../../utils/format'
import StatusTag from '../common/StatusTag'
import MoneyText from '../ui/MoneyText'

const { Text } = Typography

const number = new Intl.NumberFormat('vi-VN')

// Chi tiết hóa đơn: từng khoản tiền kèm chỉ số cũ -> mới và mức dùng (UC-05; người thuê dùng lại ở UC-14).
// Điện thoại: bỏ kẻ ô, nhãn nằm trên giá trị để số tiền không bị ép xuống dòng giữa chữ số.
export default function InvoiceDetail({ invoice }) {
  const isPhone = useIsPhone()
  const { reading, contract } = invoice
  // Chỉ số cũ -> mới (mức dùng × đơn giá); đơn giá suy ra từ hóa đơn, tháng dùng 0 thì không có
  const meter = (oldValue, newValue, used, unit, unitPrice) =>
    `${number.format(oldValue)} → ${number.format(newValue)} (${number.format(used)} ${unit}${
      unitPrice ? ` × ${formatMoney(unitPrice)}` : ''
    })`

  return (
    <Descriptions
      size="small"
      bordered={!isPhone}
      layout={isPhone ? 'vertical' : 'horizontal'}
      column={1}
      items={[
        { key: 'contract', label: 'Hợp đồng', children: contract.code },
        { key: 'room', label: 'Phòng', children: `${contract.room.code} — ${contract.room.property.name}` },
        { key: 'tenant', label: 'Người thuê', children: `${contract.tenant.fullName} (${contract.tenant.phone})` },
        { key: 'month', label: 'Tháng', children: `${invoice.month}/${invoice.year}` },
        { key: 'room-amount', label: 'Tiền phòng (theo hợp đồng)', children: <MoneyText value={invoice.roomAmount} /> },
        {
          key: 'electric',
          label: 'Tiền điện',
          children: (
            <>
              <MoneyText value={invoice.electricAmount} />
              {reading && <Text type="secondary"> · {meter(reading.electricOld, reading.electricNew, reading.electricUsed, 'kWh', reading.electricUnitPrice)}</Text>}
            </>
          ),
        },
        {
          key: 'water',
          label: 'Tiền nước',
          children: (
            <>
              <MoneyText value={invoice.waterAmount} />
              {reading && <Text type="secondary"> · {meter(reading.waterOld, reading.waterNew, reading.waterUsed, 'm³', reading.waterUnitPrice)}</Text>}
            </>
          ),
        },
        { key: 'fees', label: 'Phí dịch vụ', children: <MoneyText value={invoice.otherFees} /> },
        {
          key: 'total',
          label: 'Tổng cộng',
          children: <MoneyText value={invoice.totalAmount} variant={invoice.status === 'UNPAID' ? 'debt' : 'total'} />,
        },
        { key: 'status', label: 'Trạng thái', children: <StatusTag type="invoice" status={invoice.status} /> },
        ...(invoice.paidAt ? [{ key: 'paid-at', label: 'Ngày thanh toán', children: formatDate(invoice.paidAt) }] : []),
      ]}
    />
  )
}
