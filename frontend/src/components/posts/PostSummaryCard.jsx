import { CalendarDays, MapPin } from 'lucide-react'
import { formatArea, formatDate } from '../../utils/format'
import StatusTag from '../common/StatusTag'
import RoomThumb from '../rooms/RoomThumb'
import Icon from '../ui/Icon'
import ItemCard from '../ui/ItemCard'
import MoneyText from '../ui/MoneyText'

// Phần chung của thẻ tin đăng: ảnh bìa, tiêu đề, trạng thái, phòng, địa chỉ, ngày tạo.
// children: nội dung thêm dưới thông tin (lý do từ chối, chủ trọ...); actions: hàng nút phía dưới.
export default function PostSummaryCard({ post, children, actions }) {
  const { room } = post
  const { property } = room

  return (
    <ItemCard
      data-post-id={post.id}
      media={<RoomThumb src={room.coverImage} />}
      title={post.title}
      badges={<StatusTag type="post" status={post.status} />}
      actions={actions}
    >
      <p className="dh-item__text">
        Phòng {room.code} · {formatArea(room.area)} · <MoneyText value={room.price} variant="strong" />
        /tháng
      </p>
      <p className="dh-item__meta">
        <Icon as={MapPin} size={16} />
        <span>
          {property.name} — {property.address}, {property.ward}, {property.district}, {property.province}
        </span>
      </p>
      <p className="dh-item__meta">
        <Icon as={CalendarDays} size={16} />
        Tạo ngày {formatDate(post.createdAt)}
      </p>
      {children}
    </ItemCard>
  )
}
