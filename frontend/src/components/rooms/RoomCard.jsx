import { Card, Flex, Tag, Typography } from 'antd'
import { Link } from 'react-router'
import { fileUrl } from '../../services/httpClient'
import { formatArea, formatMoney } from '../../utils/format'

const { Text, Paragraph } = Typography

const COVER_HEIGHT = 180
const MAX_AMENITY_TAGS = 3

// Thẻ phòng trong kết quả tìm kiếm: ảnh bìa, tiêu đề tin, giá, diện tích, địa chỉ, vài tiện ích.
// Bấm vào thẻ mở trang chi tiết phòng /rooms/:id.
export default function RoomCard({ room }) {
  const { property } = room
  const cover = room.coverImage ? (
    <img
      src={fileUrl(room.coverImage)}
      alt={room.post.title}
      style={{ width: '100%', height: COVER_HEIGHT, objectFit: 'cover', display: 'block' }}
    />
  ) : (
    // antd đặt display:block cho phần tử trong cover, nên ghi đè display:flex để căn giữa chữ
    <Flex align="center" justify="center" style={{ display: 'flex', height: COVER_HEIGHT, background: '#f0f0f0' }}>
      <Text type="secondary">Chưa có ảnh</Text>
    </Flex>
  )
  const extraAmenities = room.amenities.length - MAX_AMENITY_TAGS

  return (
    <Link to={`/rooms/${room.id}`} data-room-id={room.id} style={{ display: 'block', height: '100%' }}>
      <Card hoverable cover={cover} size="small" style={{ height: '100%' }}>
        <Paragraph strong ellipsis={{ rows: 2 }} style={{ marginBottom: 4, minHeight: 44 }} title={room.post.title}>
          {room.post.title}
        </Paragraph>
        <Flex gap={8} align="baseline" wrap>
          <Text strong style={{ color: '#cf1322', fontSize: 16 }}>
            {formatMoney(room.price)}/tháng
          </Text>
          <Text type="secondary">· {formatArea(room.area)}</Text>
        </Flex>
        <Paragraph type="secondary" ellipsis={{ rows: 2 }} style={{ margin: '4px 0 8px' }}>
          {property.address}, {property.ward}, {property.district}, {property.province}
        </Paragraph>
        <Flex gap={4} wrap>
          {room.amenities.slice(0, MAX_AMENITY_TAGS).map((amenity) => (
            <Tag key={amenity.id} style={{ marginInlineEnd: 0 }}>
              {amenity.name}
            </Tag>
          ))}
          {extraAmenities > 0 && <Tag style={{ marginInlineEnd: 0 }}>+{extraAmenities}</Tag>}
        </Flex>
      </Card>
    </Link>
  )
}
