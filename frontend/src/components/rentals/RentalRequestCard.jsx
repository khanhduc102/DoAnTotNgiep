import { CalendarDays, MapPin } from 'lucide-react'
import { Link } from 'react-router'
import { formatArea, formatDate, formatDay } from '../../utils/format'
import StatusTag from '../common/StatusTag'
import RoomThumb from '../rooms/RoomThumb'
import Icon from '../ui/Icon'
import ItemCard from '../ui/ItemCard'
import MoneyText from '../ui/MoneyText'

// Thẻ yêu cầu thuê: phòng (ảnh, mã, nhà trọ, địa chỉ), trạng thái, ngày vào ở, lời nhắn, phản hồi của chủ trọ.
// children: nội dung thêm (vd liên hệ người thuê); actions: hàng nút phía dưới.
export default function RentalRequestCard({ request, children, actions }) {
  const { room } = request
  const { property } = room
  const approved = request.status === 'APPROVED'

  return (
    <ItemCard
      data-request-id={request.id}
      media={<RoomThumb src={room.coverImage} />}
      title={
        <Link to={`/rooms/${room.id}`}>
          Phòng {room.code} — {property.name}
        </Link>
      }
      badges={<StatusTag type="request" status={request.status} />}
      actions={actions}
    >
      <p className="dh-item__text">
        <MoneyText value={room.price} variant="strong" />
        /tháng · {formatArea(room.area)}
      </p>
      <p className="dh-item__meta">
        <Icon as={MapPin} size={16} />
        <span>
          {property.address}, {property.ward}, {property.district}, {property.province}
        </span>
      </p>
      <p className="dh-item__meta">
        <Icon as={CalendarDays} size={16} />
        <span>
          Dự kiến vào ở <strong>{formatDay(request.expectedMoveIn)}</strong> · gửi ngày {formatDate(request.createdAt)}
        </span>
      </p>
      {request.note && <blockquote className="dh-item__note">{request.note}</blockquote>}
      {request.status !== 'PENDING' && (
        <div className={`dh-reply dh-reply--${approved ? 'success' : 'danger'}`}>
          <span className="dh-reply__label">
            Phản hồi của chủ trọ{request.respondedAt ? ` (${formatDate(request.respondedAt)})` : ''}
          </span>
          {request.ownerReply || 'Không có lời nhắn'}
        </div>
      )}
      {request.contractCode && (
        <p className="dh-item__text">
          Hợp đồng: <strong>{request.contractCode}</strong>
        </p>
      )}
      {children}
    </ItemCard>
  )
}
