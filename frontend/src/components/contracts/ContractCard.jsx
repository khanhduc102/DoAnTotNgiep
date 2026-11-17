import { Card, Descriptions, Flex, Tag, Typography } from 'antd'
import { formatDay, formatMoney } from '../../utils/format'
import StatusTag from '../common/StatusTag'

const { Text } = Typography

// UC-14: thẻ hợp đồng. perspective = 'tenant' thì hiện chủ nhà, 'owner' thì hiện người thuê.
// highlighted: tô nổi (mở từ link "Xem hợp đồng"); actions: nút phía dưới (vd "Xem hóa đơn").
export default function ContractCard({ contract, perspective, highlighted, actions }) {
  const { property } = contract
  const party = perspective === 'tenant' ? contract.owner : contract.tenant
  const partyLabel = perspective === 'tenant' ? 'Chủ nhà' : 'Người thuê'

  return (
    <Card
      size="small"
      data-contract-id={contract.id}
      style={highlighted ? { borderColor: '#1677ff', boxShadow: '0 0 0 2px rgba(22, 119, 255, 0.2)' } : undefined}
      title={
        <Flex gap={8} align="center" wrap>
          <Text strong>{contract.code}</Text>
          <StatusTag type="contract" status={contract.status} />
        </Flex>
      }
      extra={
        contract.unpaidAmount > 0 ? (
          <Tag color="red" style={{ marginInlineEnd: 0 }}>
            Còn nợ {formatMoney(contract.unpaidAmount)} ({contract.unpaidCount} hóa đơn)
          </Tag>
        ) : (
          <Tag color="green" style={{ marginInlineEnd: 0 }}>
            Không còn nợ
          </Tag>
        )
      }
    >
      <Descriptions
        size="small"
        column={{ xs: 1, md: 2 }}
        items={[
          { key: 'room', label: 'Phòng', children: `${contract.room.code} — ${property.name}` },
          {
            key: 'address',
            label: 'Địa chỉ',
            children: `${property.address}, ${property.ward}, ${property.district}, ${property.province}`,
          },
          {
            key: 'party',
            label: partyLabel,
            children: (
              <>
                {party.fullName} · <a href={`tel:${party.phone}`}>{party.phone}</a>
              </>
            ),
          },
          { key: 'term', label: 'Thời hạn', children: `${formatDay(contract.startDate)} → ${formatDay(contract.endDate)}` },
          { key: 'price', label: 'Giá thuê', children: `${formatMoney(contract.price)}/tháng` },
          { key: 'deposit', label: 'Tiền cọc', children: formatMoney(contract.deposit) },
          {
            key: 'utility',
            label: 'Điện, nước',
            children: `${formatMoney(property.electricPrice)}/kWh · ${formatMoney(property.waterPrice)}/m³`,
          },
          {
            key: 'fees',
            label: 'Phí dịch vụ',
            children: property.serviceFees.length
              ? property.serviceFees.map((fee) => `${fee.name} ${formatMoney(fee.price)}/${fee.unit}`).join(' · ')
              : 'Không có',
          },
        ]}
      />
      {actions && (
        <Flex gap={8} justify="end" wrap style={{ marginTop: 8 }}>
          {actions}
        </Flex>
      )}
    </Card>
  )
}
