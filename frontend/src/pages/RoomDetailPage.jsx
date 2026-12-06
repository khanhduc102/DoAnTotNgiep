import { Avatar, Button } from 'antd'
import { ArrowLeft, Building2, CalendarDays, Check, Clock, ExternalLink, Eye, Hash, MapPin, Phone, Ruler, SearchX, Users } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import PageState from '../components/common/PageState'
import StatusTag from '../components/common/StatusTag'
import RentRequestModal from '../components/rentals/RentRequestModal'
import RoomReviews from '../components/reviews/RoomReviews'
import { formatStars } from '../components/reviews/reviewFormat'
import StarRating from '../components/reviews/StarRating'
import RoomGallery from '../components/rooms/RoomGallery'
import CtaButton from '../components/ui/CtaButton'
import EmptyState from '../components/ui/EmptyState'
import Icon from '../components/ui/Icon'
import MoneyText from '../components/ui/MoneyText'
import SectionCard from '../components/ui/SectionCard'
import { useAuth } from '../context/AuthContext'
import { fileUrl } from '../services/httpClient'
import { listMyRequests } from '../services/rentalRequestService'
import { getRoomDetail } from '../services/roomService'
import { formatAddress, mapSearchUrl } from '../utils/address'
import { formatArea, formatDate, formatDay, formatMoney } from '../utils/format'
import { formatContactHours } from '../utils/profile'
import '../components/rooms/rooms.css'

// TENANT: đã có yêu cầu đang chờ cho phòng này thì báo đang chờ; chưa có thì mở hộp thoại gửi yêu cầu (UC-03)
function TenantRentButton({ room }) {
  const [reloadKey, setReloadKey] = useState(0)
  const [result, setResult] = useState(null)
  const [modalOpen, setModalOpen] = useState(false)
  const requestKey = `${room.id}|${reloadKey}`

  useEffect(() => {
    let active = true
    const query = new URLSearchParams({ roomId: requestKey.split('|')[0], status: 'PENDING', limit: '1' })
    listMyRequests(query)
      .then((data) => active && setResult({ key: requestKey, pending: data.items[0] ?? null }))
      // Không kiểm tra được thì vẫn cho gửi; máy chủ sẽ chặn nếu trùng
      .catch(() => active && setResult({ key: requestKey, pending: null }))
    return () => {
      active = false
    }
  }, [requestKey])

  const pending = result?.key === requestKey ? result.pending : null
  if (pending) {
    return (
      <>
        <Button block disabled>
          Đã gửi yêu cầu, đang chờ chủ trọ phản hồi
        </Button>
        <span>
          {pending.expectedMoveIn && <>Ngày dự kiến vào ở: {formatDay(pending.expectedMoveIn)}. </>}
          <Link to="/tenant/requests">Xem yêu cầu của tôi</Link>
        </span>
      </>
    )
  }
  return (
    <>
      <CtaButton block loading={result?.key !== requestKey} onClick={() => setModalOpen(true)}>
        Gửi yêu cầu thuê
      </CtaButton>
      <RentRequestModal
        open={modalOpen}
        room={room}
        onClose={() => setModalOpen(false)}
        onSent={() => {
          setModalOpen(false)
          setReloadKey((key) => key + 1)
        }}
      />
    </>
  )
}

// Nút "Gửi yêu cầu thuê": chỉ TENANT đã đăng nhập dùng được.
// Chưa đăng nhập: chuyển tới /login, đăng nhập xong quay lại đúng trang phòng này.
function RentRequestAction({ room }) {
  const { user } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()

  if (room.status === 'RENTED') {
    return (
      <Button block disabled>
        Phòng đã cho thuê
      </Button>
    )
  }
  if (!user) {
    return (
      <>
        <CtaButton block onClick={() => navigate('/login', { state: { from: location.pathname } })}>
          Gửi yêu cầu thuê
        </CtaButton>
        <span>Bạn cần đăng nhập bằng tài khoản người thuê.</span>
      </>
    )
  }
  if (user.role !== 'TENANT') {
    return (
      <>
        <Button block disabled>
          Gửi yêu cầu thuê
        </Button>
        <span>Chỉ người thuê gửi được yêu cầu thuê.</span>
      </>
    )
  }
  return <TenantRentButton room={room} />
}

// UC-12: chi tiết phòng (công khai): bộ ảnh, thông tin, tiện ích, bảng giá, liên hệ chủ nhà.
// Máy tính: cột phải (giá, nút gửi yêu cầu, liên hệ) đứng yên khi cuộn. Điện thoại: giá nằm ngay dưới ảnh.
export default function RoomDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const [reloadKey, setReloadKey] = useState(0)
  const [result, setResult] = useState(null)
  // UC-21: điểm sao trung bình (do mục Đánh giá & bình luận báo lên) để hiện cạnh tiêu đề
  const [ratingSummary, setRatingSummary] = useState(null)
  const requestKey = `${id}|${reloadKey}`

  useEffect(() => {
    let active = true
    getRoomDetail(requestKey.split('|')[0])
      .then((room) => active && setResult({ key: requestKey, room }))
      .catch((error) => active && setResult({ key: requestKey, error }))
    return () => {
      active = false
    }
  }, [requestKey])

  // Mở thẳng bằng link (không có trang trước trong ứng dụng) thì quay về trang tìm phòng
  const goBack = () => (location.key === 'default' ? navigate('/rooms') : navigate(-1))

  if (result?.key !== requestKey) return <PageState status="loading" />
  if (result.error?.status === 404) {
    return (
      <EmptyState
        headingLevel={1}
        icon={SearchX}
        title="Không tìm thấy phòng"
        description="Phòng không tồn tại hoặc tin đăng không còn hiển thị."
        action={
          <Button type="primary" onClick={() => navigate('/rooms')}>
            Tìm phòng khác
          </Button>
        }
      />
    )
  }
  if (result.error) {
    return <PageState status="error" message={result.error.message} onRetry={() => setReloadKey((k) => k + 1)} />
  }

  const { room } = result
  const { property, post, owner } = room
  const address = formatAddress(property)

  const priceItems = [
    { key: 'deposit', label: 'Tiền cọc', value: formatMoney(room.deposit) },
    { key: 'electric', label: 'Điện', value: `${formatMoney(property.electricPrice)}/kWh` },
    { key: 'water', label: 'Nước', value: `${formatMoney(property.waterPrice)}/m³` },
    ...property.serviceFees.map((fee) => ({ key: `fee-${fee.id}`, label: fee.name, value: `${formatMoney(fee.price)}/${fee.unit}` })),
  ]
  const facts = [
    { key: 'area', icon: Ruler, label: 'Diện tích', value: formatArea(room.area) },
    { key: 'people', icon: Users, label: 'Ở tối đa', value: `${room.maxOccupants} người` },
    { key: 'code', icon: Hash, label: 'Mã phòng', value: room.code },
    { key: 'property', icon: Building2, label: 'Nhà trọ', value: property.name },
  ]
  const hasDescription = post.description || room.description || property.description

  return (
    <>
      <button type="button" className="dh-back-link" onClick={goBack}>
        <Icon as={ArrowLeft} size={18} />
        Quay lại
      </button>

      <div className="dh-room-detail">
        <div className="dh-room-detail__media">
          <RoomGallery images={room.images} title={post.title} />
          <h1 className="dh-room-detail__title">{post.title}</h1>
          <div className="dh-room-detail__meta">
            <StatusTag type="room" status={room.status} />
            <span>
              <Icon as={CalendarDays} size={16} />
              Đăng ngày {formatDate(post.publishedAt)}
            </span>
            <span>
              <Icon as={Eye} size={16} />
              {post.viewCount} lượt xem
            </span>
          </div>
          <p className="dh-room-detail__address">
            <Icon as={MapPin} size={18} />
            {address}
          </p>
          {ratingSummary && (
            <a className="dh-room-detail__rating" href="#danh-gia">
              {ratingSummary.ratingCount > 0 ? (
                <>
                  <StarRating value={ratingSummary.average} count={ratingSummary.ratingCount} />
                  <span aria-hidden="true">
                    <strong>{formatStars(ratingSummary.average)}</strong> · {ratingSummary.ratingCount} đánh giá
                  </span>
                </>
              ) : (
                <span>{ratingSummary.commentCount > 0 ? `${ratingSummary.commentCount} bình luận` : 'Chưa có đánh giá'}</span>
              )}
            </a>
          )}
          {/* Tìm theo địa chỉ trên Google Maps (tab mới), không cần khóa API */}
          <a className="dh-room-detail__map" href={mapSearchUrl(property)} target="_blank" rel="noopener noreferrer">
            Xem trên bản đồ
            <Icon as={ExternalLink} size={16} />
            <span className="dh-sr-only">(mở Google Maps ở tab mới)</span>
          </a>
        </div>

        <aside className="dh-room-detail__aside" aria-label="Giá thuê và liên hệ">
          <SectionCard>
            <div className="dh-price-card__price">
              <MoneyText value={room.price} variant="price" />
              <span className="dh-per-month">/tháng</span>
            </div>
            <dl className="dh-price-list">
              {priceItems.map((item) => (
                <div key={item.key}>
                  <dt>{item.label}</dt>
                  <dd className="dh-number">{item.value}</dd>
                </div>
              ))}
            </dl>
            <div className="dh-rent-action">
              <RentRequestAction room={room} />
            </div>
          </SectionCard>

          <SectionCard title="Liên hệ chủ nhà">
            <div className="dh-contact">
              <Avatar size={48} className="dh-avatar" src={fileUrl(owner.avatar)} alt={owner.fullName}>
                {owner.fullName.trim().charAt(0).toUpperCase()}
              </Avatar>
              <div>
                <p className="dh-contact__name">{owner.fullName}</p>
                <p className="dh-contact__role">Chủ nhà</p>
              </div>
            </div>
            {owner.bio && <p className="dh-person-bio dh-contact__bio">{owner.bio}</p>}
            {owner.contactHours && (
              <p className="dh-person-hours dh-contact__hours">
                <Icon as={Clock} size={16} />
                Nhận gọi {formatContactHours(owner.contactHours)}
              </p>
            )}
            <Button block href={`tel:${owner.phone}`} icon={<Icon as={Phone} size={18} />}>
              Gọi {owner.phone}
            </Button>
          </SectionCard>
        </aside>

        <div className="dh-room-detail__info">
          <SectionCard title="Thông tin phòng">
            <dl className="dh-facts">
              {facts.map((fact) => (
                <div key={fact.key} className="dh-fact">
                  <Icon as={fact.icon} />
                  <div>
                    <dt>{fact.label}</dt>
                    <dd>{fact.value}</dd>
                  </div>
                </div>
              ))}
            </dl>
          </SectionCard>

          <SectionCard title="Tiện ích">
            {room.amenities.length > 0 ? (
              <ul className="dh-chip-list">
                {room.amenities.map((amenity) => (
                  <li key={amenity.id} className="dh-chip dh-chip--soft">
                    <Icon as={Check} size={16} />
                    {amenity.name}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="dh-text-muted">Chủ nhà chưa cập nhật tiện ích.</p>
            )}
          </SectionCard>

          {hasDescription && (
            <SectionCard title="Mô tả">
              <div className="dh-prose">
                {post.description && <p>{post.description}</p>}
                {room.description && (
                  <>
                    <h3>Về phòng</h3>
                    <p>{room.description}</p>
                  </>
                )}
                {property.description && (
                  <>
                    <h3>Về nhà trọ</h3>
                    <p>{property.description}</p>
                  </>
                )}
              </div>
            </SectionCard>
          )}

          <RoomReviews roomId={room.id} onSummary={setRatingSummary} />
        </div>
      </div>
    </>
  )
}
