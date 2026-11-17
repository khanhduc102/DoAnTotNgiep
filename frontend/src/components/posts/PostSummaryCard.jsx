import { Card, Flex, Image, Typography } from 'antd'
import { fileUrl } from '../../services/httpClient'
import { formatArea, formatDate, formatMoney } from '../../utils/format'
import StatusTag from '../common/StatusTag'

const { Text } = Typography

const THUMB_WIDTH = 120
const THUMB_HEIGHT = 90

// Phần chung của thẻ tin đăng: ảnh bìa, tiêu đề, trạng thái, phòng, địa chỉ, ngày tạo.
// children: nội dung thêm dưới thông tin (lý do từ chối, chủ trọ...); actions: hàng nút phía dưới.
export default function PostSummaryCard({ post, children, actions }) {
  const { room } = post
  const { property } = room

  return (
    <Card size="small" data-post-id={post.id}>
      <Flex gap={12} wrap>
        {room.coverImage ? (
          <Image
            src={fileUrl(room.coverImage)}
            width={THUMB_WIDTH}
            height={THUMB_HEIGHT}
            style={{ objectFit: 'cover', borderRadius: 6 }}
            alt={post.title}
          />
        ) : (
          <Flex
            align="center"
            justify="center"
            style={{ width: THUMB_WIDTH, height: THUMB_HEIGHT, background: '#f5f5f5', borderRadius: 6 }}
          >
            <Text type="secondary">Chưa có ảnh</Text>
          </Flex>
        )}

        <Flex vertical gap={4} style={{ flex: '1 1 220px', minWidth: 0 }}>
          <Flex gap={8} align="start" wrap>
            <Text strong style={{ fontSize: 16 }}>
              {post.title}
            </Text>
            <StatusTag type="post" status={post.status} />
          </Flex>
          <Text>
            Phòng {room.code} · {formatArea(room.area)} · {formatMoney(room.price)}/tháng
          </Text>
          <Text type="secondary">
            {property.name} — {property.address}, {property.ward}, {property.district}, {property.province}
          </Text>
          <Text type="secondary">Tạo ngày {formatDate(post.createdAt)}</Text>
          {children}
        </Flex>
      </Flex>

      {actions && (
        <Flex gap={8} wrap justify="end" align="center" style={{ marginTop: 12 }}>
          {actions}
        </Flex>
      )}
    </Card>
  )
}
