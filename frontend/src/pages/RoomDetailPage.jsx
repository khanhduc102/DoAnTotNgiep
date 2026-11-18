import { Avatar, Button, Card, Col, Descriptions, Flex, Result, Row, Tag, Typography } from 'antd'
import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router'
import PageState from '../components/common/PageState'
import StatusTag from '../components/common/StatusTag'
import RentRequestModal from '../components/rentals/RentRequestModal'
import RoomGallery from '../components/rooms/RoomGallery'
import { useAuth } from '../context/AuthContext'
import { fileUrl } from '../services/httpClient'
import { listMyRequests } from '../services/rentalRequestService'
import { getRoomDetail } from '../services/roomService'
import { formatArea, formatDate, formatDay, formatMoney } from '../utils/format'

const { Title, Text, Paragraph } = Typography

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
        <Button block size="large" disabled>
          Đã gửi yêu cầu, đang chờ chủ trọ phản hồi
        </Button>
        <Text type="secondary">
          {pending.expectedMoveIn && <>Ngày dự kiến vào ở: {formatDay(pending.expectedMoveIn)}. </>}
          <Link to="/tenant/requests">Xem yêu cầu của tôi</Link>
        </Text>
      </>
    )
  }
  return (
    <>
      <Button type="primary" block size="large" loading={result?.key !== requestKey} onClick={() => setModalOpen(true)}>
        Gửi yêu cầu thuê
      </Button>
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
      <Button block size="large" disabled>
        Phòng đã cho thuê
      </Button>
    )
  }
  if (!user) {
    return (
      <>
        <Button type="primary" block size="large" onClick={() => navigate('/login', { state: { from: location.pathname } })}>
          Gửi yêu cầu thuê
        </Button>
        <Text type="secondary">Bạn cần đăng nhập bằng tài khoản người thuê.</Text>
      </>
    )
  }
  if (user.role !== 'TENANT') {
    return (
      <>
        <Button block size="large" disabled>
          Gửi yêu cầu thuê
        </Button>
        <Text type="secondary">Chỉ người thuê gửi được yêu cầu thuê.</Text>
      </>
    )
  }
  return <TenantRentButton room={room} />
}

// UC-12: chi tiết phòng (công khai): bộ ảnh, thông tin, tiện ích, bảng giá, liên hệ chủ nhà
export default function RoomDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const [reloadKey, setReloadKey] = useState(0)
  const [result, setResult] = useState(null)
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
  const backButton = <Button onClick={goBack}>← Quay lại</Button>

  if (result?.key !== requestKey) return <PageState status="loading" />
  if (result.error?.status === 404) {
    return (
      <Result
        status="404"
        title="Không tìm thấy phòng"
        subTitle="Phòng không tồn tại hoặc tin đăng không còn hiển thị."
        extra={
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
  const address = `${property.address}, ${property.ward}, ${property.district}, ${property.province}`

  const priceItems = [
    { key: 'price', label: 'Tiền thuê', children: `${formatMoney(room.price)}/tháng` },
    { key: 'deposit', label: 'Tiền cọc', children: formatMoney(room.deposit) },
    { key: 'electric', label: 'Điện', children: `${formatMoney(property.electricPrice)}/kWh` },
    { key: 'water', label: 'Nước', children: `${formatMoney(property.waterPrice)}/m³` },
    ...property.serviceFees.map((fee) => ({
      key: `fee-${fee.id}`,
      label: fee.name,
      children: `${formatMoney(fee.price)}/${fee.unit}`,
    })),
  ]

  return (
    <Flex vertical gap={16}>
      <div>{backButton}</div>
      <Row gutter={[16, 16]}>
        <Col xs={24} lg={16}>
          <Flex vertical gap={16}>
            <RoomGallery images={room.images} title={post.title} />
            <Card>
              <Title level={3} style={{ marginTop: 0 }}>
                {post.title}
              </Title>
              <Flex gap={8} wrap align="center" style={{ marginBottom: 8 }}>
                <StatusTag type="room" status={room.status} />
                <Text type="secondary">
                  Đăng ngày {formatDate(post.publishedAt)} · {post.viewCount} lượt xem
                </Text>
              </Flex>
              <Paragraph type="secondary">{address}</Paragraph>
              <Descriptions
                size="small"
                column={{ xs: 1, sm: 2 }}
                items={[
                  { key: 'code', label: 'Mã phòng', children: room.code },
                  { key: 'area', label: 'Diện tích', children: formatArea(room.area) },
                  { key: 'people', label: 'Số người tối đa', children: `${room.maxOccupants} người` },
                  { key: 'property', label: 'Nhà trọ', children: property.name },
                ]}
              />

              <Title level={5}>Tiện ích</Title>
              {room.amenities.length > 0 ? (
                <Flex gap={8} wrap>
                  {room.amenities.map((amenity) => (
                    <Tag key={amenity.id} color="blue" style={{ marginInlineEnd: 0 }}>
                      {amenity.name}
                    </Tag>
                  ))}
                </Flex>
              ) : (
                <Text type="secondary">Chưa cập nhật tiện ích</Text>
              )}

              {post.description && (
                <>
                  <Title level={5}>Mô tả</Title>
                  <Paragraph style={{ whiteSpace: 'pre-line' }}>{post.description}</Paragraph>
                </>
              )}
              {room.description && (
                <>
                  <Title level={5}>Về phòng</Title>
                  <Paragraph style={{ whiteSpace: 'pre-line' }}>{room.description}</Paragraph>
                </>
              )}
              {property.description && (
                <>
                  <Title level={5}>Về nhà trọ</Title>
                  <Paragraph style={{ whiteSpace: 'pre-line' }}>{property.description}</Paragraph>
                </>
              )}
            </Card>
          </Flex>
        </Col>

        <Col xs={24} lg={8}>
          <Flex vertical gap={16}>
            <Card>
              <Text strong style={{ color: '#cf1322', fontSize: 24 }}>
                {formatMoney(room.price)}
              </Text>
              <Text type="secondary"> /tháng</Text>
              <Title level={5}>Bảng giá</Title>
              <Descriptions size="small" bordered column={1} items={priceItems} />
              <Flex vertical gap={4} style={{ marginTop: 16 }}>
                <RentRequestAction room={room} />
              </Flex>
            </Card>
            <Card title="Liên hệ chủ nhà" size="small">
              <Flex gap={12} align="center">
                <Avatar size={48} src={fileUrl(owner.avatar)} style={{ backgroundColor: '#1677ff' }}>
                  {owner.fullName.trim().charAt(0).toUpperCase()}
                </Avatar>
                <Flex vertical>
                  <Text strong>{owner.fullName}</Text>
                  <a href={`tel:${owner.phone}`}>{owner.phone}</a>
                </Flex>
              </Flex>
            </Card>
          </Flex>
        </Col>
      </Row>
    </Flex>
  )
}
