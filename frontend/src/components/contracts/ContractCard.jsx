import { formatDate, formatDay, formatMoney } from '../../utils/format'
import StatusTag from '../common/StatusTag'
import ItemCard from '../ui/ItemCard'
import MoneyText from '../ui/MoneyText'
import { ToneBadge } from '../ui/StatusBadge'

// UC-14: thẻ hợp đồng. perspective = 'tenant' thì hiện chủ nhà, 'owner' thì hiện người thuê.
// highlighted: tô nổi (mở từ link "Xem hợp đồng"); actions: nút phía dưới (vd "Xem hóa đơn").
export default function ContractCard({ contract, perspective, highlighted, actions }) {
  const { property } = contract
  const party = perspective === 'tenant' ? contract.owner : contract.tenant
  const partyLabel = perspective === 'tenant' ? 'Chủ nhà' : 'Người thuê'

  const items = [
    { key: 'room', label: 'Phòng', value: `${contract.room.code} — ${property.name}` },
    {
      key: 'party',
      label: partyLabel,
      value: (
        <>
          {party.fullName} · <a href={`tel:${party.phone}`}>{party.phone}</a>
        </>
      ),
    },
    {
      key: 'address',
      label: 'Địa chỉ',
      value: `${property.address}, ${property.ward}, ${property.district}, ${property.province}`,
      wide: true,
    },
    { key: 'term', label: 'Thời hạn', value: `${formatDay(contract.startDate)} → ${formatDay(contract.endDate)}` },
    {
      key: 'price',
      label: 'Giá thuê',
      value: (
        <>
          <MoneyText value={contract.price} variant="strong" />
          /tháng
        </>
      ),
    },
    { key: 'deposit', label: 'Tiền cọc', value: <MoneyText value={contract.deposit} /> },
    {
      key: 'utility',
      label: 'Điện, nước',
      value: `${formatMoney(property.electricPrice)}/kWh · ${formatMoney(property.waterPrice)}/m³`,
    },
    {
      key: 'fees',
      label: 'Phí dịch vụ',
      value: property.serviceFees.length
        ? property.serviceFees.map((fee) => `${fee.name} ${formatMoney(fee.price)}/${fee.unit}`).join(' · ')
        : 'Không có',
      wide: true,
    },
    // UC-18: hợp đồng đã kết thúc: ngày kết thúc thực tế, ai kết thúc và lý do
    ...(contract.status === 'TERMINATED' && contract.terminatedAt
      ? [
          {
            key: 'terminated',
            label: 'Đã kết thúc',
            value: `Ngày ${formatDate(contract.terminatedAt)}${contract.terminationNote ? ` · ${contract.terminationNote}` : ''}`,
            wide: true,
          },
        ]
      : []),
  ]

  return (
    <ItemCard
      data-contract-id={contract.id}
      highlighted={highlighted}
      title={`Hợp đồng ${contract.code}`}
      badges={
        <>
          <StatusTag type="contract" status={contract.status} />
          {contract.unpaidAmount > 0 ? (
            <ToneBadge tone="unpaid">
              Còn nợ {formatMoney(contract.unpaidAmount)} ({contract.unpaidCount} hóa đơn)
            </ToneBadge>
          ) : (
            <ToneBadge tone="success">Không còn nợ</ToneBadge>
          )}
        </>
      }
      actions={actions}
    >
      <dl className="dh-kv" style={{ marginTop: 8 }}>
        {items.map((item) => (
          <div key={item.key} className={item.wide ? 'dh-kv__wide' : undefined}>
            <dt>{item.label}</dt>
            <dd>{item.value}</dd>
          </div>
        ))}
      </dl>
    </ItemCard>
  )
}
