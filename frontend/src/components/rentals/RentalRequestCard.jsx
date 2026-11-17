import { Alert, Card, Flex, Image, Typography } from 'antd'
import { Link } from 'react-router'
import { fileUrl } from '../../services/httpClient'
import { formatArea, formatDate, formatDay, formatMoney } from '../../utils/format'
import StatusTag from '../common/StatusTag'

const { Text } = Typography

const THUMB_WIDTH = 120
const THUMB_HEIGHT = 90

// Thẻ yêu cầu thuê: phòng (ảnh, mã, nhà trọ, địa chỉ), trạng thái, ngày vào ở, lời nhắn, phản hồi của chủ trọ.
// children: nội dung thêm (vd liên hệ người thuê); actions: hàng nút phía dưới.
export default function RentalRequestCard({ request, children, actions }) {
  const { room } = request
  const { property } = room

  return (
    <Card size="small" data-request-id={request.id}>
      <Flex gap={12} wrap>
        {room.coverImage ? (
          <Image
            src={fileUrl(room.coverImage)}
            width={THUMB_WIDTH}
            height={THUMB_HEIGHT}
            style={{ objectFit: 'cover', borderRadius: 6 }}
            alt={`Phòng ${room.code}`}
          />
        ) : (
          <Flex
            align="center"
            justify="center"
            style={{ width: THUMB_WIDTH, height: THUMB_HEIGHT, background: '#f0f0f0', borderRadius: 6 }}
          >
            <Text type="secondary">Chưa có ảnh</Text>
          </Flex>
        )}

        <Flex vertical gap={4} style={{ flex: '1 1 240px', minWidth: 0 }}>
          <Flex gap={8} align="start" wrap>
            <Link to={`/rooms/${room.id}`}>
              <Text strong style={{ fontSize: 16 }}>
                Phòng {room.code} — {property.name}
              </Text>
            </Link>
            <StatusTag type="request" status={request.status} />
          </Flex>
          <Text type="secondary">
            {property.address}, {property.ward}, {property.district}, {property.province}
          </Text>
          <Text>
            {formatMoney(room.price)}/tháng · {formatArea(room.area)}
          </Text>
          <Text>
            Ngày dự kiến vào ở: <Text strong>{formatDay(request.expectedMoveIn)}</Text>
            <Text type="secondary"> · Gửi ngày {formatDate(request.createdAt)}</Text>
          </Text>
          {request.note && <Text italic>“{request.note}”</Text>}
          {request.status !== 'PENDING' && (
            <Alert
              type={request.status === 'APPROVED' ? 'success' : 'error'}
              showIcon
              title={`Phản hồi của chủ trọ${request.respondedAt ? ` (${formatDate(request.respondedAt)})` : ''}: ${
                request.ownerReply || 'Không có lời nhắn'
              }`}
            />
          )}
          {request.contractCode && (
            <Text>
              Hợp đồng: <Text strong>{request.contractCode}</Text>
            </Text>
          )}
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
