import { CalendarDays, MapPin } from 'lucide-react'
import { formatArea, formatDate } from '../../utils/format'
import StatusTag from '../common/StatusTag'
import RoomThumb from '../rooms/RoomThumb'
import Icon from '../ui/Icon'
import ItemCard from '../ui/ItemCard'
import MoneyText from '../ui/MoneyText'
import { formatAddress } from '../../utils/address'

// Phần chung của thẻ tin đăng: ảnh bìa, tiêu đề, trạng thái; nhà trọ và địa chỉ; dải ba con số
// (giá thuê, diện tích, phòng); ngày tạo. Dùng ở "Tin đăng của tôi" (chủ trọ) và hàng chờ duyệt (Admin).
// children: nội dung thêm dưới thông tin (lý do từ chối, chủ trọ...); actions: hàng nút phía dưới.
export default function PostSummaryCard({ post, children, actions }) {
  const { room } = post
  const { property } = room

  return (
    <ItemCard
      className="dh-item--photo"
      data-post-id={post.id}
      media={<RoomThumb src={room.coverImage} />}
      title={post.title}
      badges={<StatusTag type="post" status={post.status} />}
      actions={actions}
    >
      <p className="dh-item__meta">
        <Icon as={MapPin} size={16} />
        <span>
          {property.name} — {formatAddress(property)}
        </span>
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
          <dt>Phòng</dt>
          <dd>{room.code}</dd>
        </div>
      </dl>
      <p className="dh-item__meta">
        <Icon as={CalendarDays} size={16} />
        Tạo ngày {formatDate(post.createdAt)}
      </p>
      {children}
    </ItemCard>
  )
}
