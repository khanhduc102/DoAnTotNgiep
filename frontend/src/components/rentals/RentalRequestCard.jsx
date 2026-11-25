import { CalendarDays, Mail, MapPin, Phone, UserRound } from 'lucide-react'
import { Link } from 'react-router'
import { formatArea, formatDate, formatDay } from '../../utils/format'
import StatusTag from '../common/StatusTag'
import RoomThumb from '../rooms/RoomThumb'
import Icon from '../ui/Icon'
import ItemCard from '../ui/ItemCard'
import MoneyText from '../ui/MoneyText'
import { formatAddress } from '../../utils/address'
import { HABIT_OPTIONS, tenantSummary } from '../../utils/profile'

// Thẻ yêu cầu thuê: phòng (ảnh, mã, nhà trọ, địa chỉ), trạng thái, ngày vào ở, lời nhắn, phản hồi của chủ trọ.
// children: nội dung thêm; actions: hàng nút phía dưới.
// ownerView (trang chủ trọ): người gửi và cách liên lạc lên đầu, dải ba con số (giá thuê, diện tích, ngày vào ở),
// lời nhắn có nhãn; trang người thuê không truyền nên giữ bố cục cũ.
// Người thuê đã điền hồ sơ thì chủ trọ thấy thêm nghề nghiệp, tuổi, giới tính, thói quen sinh hoạt, lời giới thiệu.
export default function RentalRequestCard({ request, children, actions, ownerView = false }) {
  const { room } = request
  const { property } = room
  const approved = request.status === 'APPROVED'
  const tenant = ownerView ? request.tenant : null
  const summary = tenant ? tenantSummary(tenant) : ''
  const habits = tenant ? HABIT_OPTIONS.filter((option) => tenant.habits?.includes(option.value)) : []

  return (
    <ItemCard
      className={ownerView ? 'dh-item--photo' : ''}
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
      {ownerView ? (
        <>
          <p className="dh-party">
            <span className="dh-party__who">
              Người thuê <strong>{request.tenant.fullName}</strong>
            </span>
            <a href={`tel:${request.tenant.phone}`} className="dh-party__link">
              <Icon as={Phone} size={16} />
              {request.tenant.phone}
            </a>
            <a href={`mailto:${request.tenant.email}`} className="dh-party__link">
              <Icon as={Mail} size={16} />
              {request.tenant.email}
            </a>
          </p>
          {(summary || habits.length > 0 || tenant.bio) && (
            <div className="dh-party-profile">
              {summary && (
                <p className="dh-item__meta">
                  <Icon as={UserRound} size={16} />
                  <span>{summary}</span>
                </p>
              )}
              {habits.length > 0 && (
                <ul className="dh-trait-list" aria-label="Thói quen sinh hoạt">
                  {habits.map((option) => (
                    <li key={option.value} className="dh-trait">
                      {option.label}
                    </li>
                  ))}
                </ul>
              )}
              {tenant.bio && <p className="dh-person-bio">{tenant.bio}</p>}
            </div>
          )}
          <p className="dh-item__meta">
            <Icon as={MapPin} size={16} />
            <span>{formatAddress(property)}</span>
          </p>
          <dl className="dh-figures dh-item__figures">
            <div>
              <dt>Giá thuê</dt>
              <dd>
                <MoneyText value={room.price} variant="strong" />
                <span className="dh-figures__unit">/tháng</span>
              </dd>
            </div>
            <div>
              <dt>Diện tích</dt>
              <dd>{formatArea(room.area)}</dd>
            </div>
            <div>
              <dt>Muốn vào ở</dt>
              <dd>{formatDay(request.expectedMoveIn)}</dd>
            </div>
          </dl>
          <p className="dh-item__meta">
            <Icon as={CalendarDays} size={16} />
            <span>Gửi ngày {formatDate(request.createdAt)}</span>
          </p>
          {request.note && (
            <blockquote className="dh-item__note">
              <span className="dh-item__note-label">Lời nhắn của người thuê</span>
              {request.note}
            </blockquote>
          )}
        </>
      ) : (
        <>
          <p className="dh-item__text">
            <MoneyText value={room.price} variant="strong" />
            /tháng · {formatArea(room.area)}
          </p>
          <p className="dh-item__meta">
            <Icon as={MapPin} size={16} />
            <span>
              {formatAddress(property)}
            </span>
          </p>
          <p className="dh-item__meta">
            <Icon as={CalendarDays} size={16} />
            <span>
              Dự kiến vào ở <strong>{formatDay(request.expectedMoveIn)}</strong> · gửi ngày {formatDate(request.createdAt)}
            </span>
          </p>
          {request.note && <blockquote className="dh-item__note">{request.note}</blockquote>}
        </>
      )}
      {request.status !== 'PENDING' && (
        <div className={`dh-reply dh-reply--${approved ? 'success' : 'danger'}`}>
          <span className="dh-reply__label">
            {ownerView ? 'Phản hồi của bạn' : 'Phản hồi của chủ trọ'}{request.respondedAt ? ` (${formatDate(request.respondedAt)})` : ''}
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
