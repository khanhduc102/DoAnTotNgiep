import { MapPin } from 'lucide-react'
import { formatDate, formatDay, formatMoney, toDayString } from '../../utils/format'
import StatusTag from '../common/StatusTag'
import RoomThumb from '../rooms/RoomThumb'
import Icon from '../ui/Icon'
import ItemCard from '../ui/ItemCard'
import MoneyText from '../ui/MoneyText'
import { ToneBadge } from '../ui/StatusBadge'
import { formatAddress } from '../../utils/address'

// UC-14: thẻ hợp đồng. perspective = 'tenant' thì hiện chủ nhà, 'owner' thì hiện người thuê.
// highlighted: tô nổi (mở từ link "Xem hợp đồng"); actions: nút phía dưới (vd "Xem hóa đơn").
// Bố cục: phòng và địa chỉ; dải ba con số chính (thời hạn, giá thuê, tiền cọc); rồi các dòng phụ
// (bên kia của hợp đồng, giá điện nước, phí dịch vụ, ngày kết thúc nếu đã kết thúc).
export default function ContractCard({ contract, perspective, highlighted, actions }) {
  const { property } = contract
  const party = perspective === 'tenant' ? contract.owner : contract.tenant
  const partyLabel = perspective === 'tenant' ? 'Chủ nhà' : 'Người thuê'
  // Hợp đồng đang hiệu lực nhưng chưa tới ngày bắt đầu (theo ngày trên máy): hiện ngày bắt đầu thay cho "Đang hiệu lực"
  const notStarted = contract.status === 'ACTIVE' && contract.startDate > toDayString(new Date())

  const details = [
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
      media={<RoomThumb src={contract.room.coverImage} />}
      title={`Hợp đồng ${contract.code}`}
      badges={
        <>
          {notStarted ? (
            <ToneBadge tone="info">Bắt đầu từ {formatDay(contract.startDate)}</ToneBadge>
          ) : (
            <StatusTag type="contract" status={contract.status} />
          )}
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
      <p className="dh-item__text dh-contract__room">
        Phòng {contract.room.code} — {property.name}
      </p>
      <p className="dh-item__meta">
        <Icon as={MapPin} size={16} />
        <span>{formatAddress(property)}</span>
      </p>
      <dl className="dh-figures dh-contract__figures">
        <div>
          <dt>Thời hạn</dt>
          <dd>
            {formatDay(contract.startDate)} → {formatDay(contract.endDate)}
          </dd>
        </div>
        <div>
          <dt>Giá thuê</dt>
          <dd>
            <MoneyText value={contract.price} variant="strong" />
            <span className="dh-figures__unit">/tháng</span>
          </dd>
        </div>
        <div>
          <dt>Tiền cọc</dt>
          <dd>
            <MoneyText value={contract.deposit} />
          </dd>
        </div>
      </dl>
      <dl className="dh-kv dh-contract__details">
        {details.map((item) => (
          <div key={item.key} className={item.wide ? 'dh-kv__wide' : undefined}>
            <dt>{item.label}</dt>
            <dd>{item.value}</dd>
          </div>
        ))}
      </dl>
    </ItemCard>
  )
}
