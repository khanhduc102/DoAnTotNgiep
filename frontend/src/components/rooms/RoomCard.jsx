import { MapPin, Ruler } from 'lucide-react'
import { Link } from 'react-router'
import { fileUrl } from '../../services/httpClient'
import { formatArea } from '../../utils/format'
import Icon from '../ui/Icon'
import MoneyText from '../ui/MoneyText'
import RoomImagePlaceholder from './RoomImagePlaceholder'
import StarRating from '../reviews/StarRating'
import { formatAddress } from '../../utils/address'
import './rooms.css'

const MAX_AMENITY_TAGS = 3

// Thẻ phòng (trang chủ, kết quả tìm kiếm): ảnh bìa 4:3, giá, tiêu đề tin, diện tích, địa chỉ, vài tiện ích.
// Cả thẻ là một liên kết tới trang chi tiết phòng /rooms/:id. Ảnh có width/height theo tỉ lệ khung 4:3 để trình duyệt
// giữ chỗ trước khi ảnh tải (cỡ hiển thị thật do CSS quyết định).
export default function RoomCard({ room }) {
  const { property } = room
  const extraAmenities = room.amenities.length - MAX_AMENITY_TAGS
  const address = formatAddress(property)

  return (
    <Link to={`/rooms/${room.id}`} data-room-id={room.id} className="dh-room-card">
      <div className="dh-room-card__media">
        {room.coverImage ? (
          <img src={fileUrl(room.coverImage)} alt="" width="800" height="600" loading="lazy" decoding="async" />
        ) : (
          <RoomImagePlaceholder />
        )}
      </div>
      <div className="dh-room-card__body">
        <div className="dh-room-card__price">
          <MoneyText value={room.price} variant="price" />
          <span className="dh-per-month">/tháng</span>
        </div>
        <h3 className="dh-room-card__title" title={room.post.title}>
          {room.post.title}
        </h3>
        {room.rating && (
          <p className="dh-room-card__rating">
            <StarRating value={room.rating.average} size={14} showValue count={room.rating.count} />
          </p>
        )}
        <p className="dh-room-card__meta">
          <Icon as={Ruler} size={16} />
          {formatArea(room.area)}
        </p>
        <p className="dh-room-card__meta" title={address}>
          <Icon as={MapPin} size={16} />
          <span className="dh-room-card__address">{address}</span>
        </p>
        {room.amenities.length > 0 && (
          <div className="dh-room-card__chips">
            {room.amenities.slice(0, MAX_AMENITY_TAGS).map((amenity) => (
              <span key={amenity.id} className="dh-chip">
                {amenity.name}
              </span>
            ))}
            {extraAmenities > 0 && (
              <span className="dh-chip" aria-label={`và ${extraAmenities} tiện ích khác`}>
                +{extraAmenities}
              </span>
            )}
          </div>
        )}
      </div>
    </Link>
  )
}
