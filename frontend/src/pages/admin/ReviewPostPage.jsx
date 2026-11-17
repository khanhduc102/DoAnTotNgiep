import { Alert, App, Avatar, Button, Card, Descriptions, Flex, Form, Image, Input, Modal, Tag, Typography } from 'antd'
import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router'
import PageState from '../../components/common/PageState'
import StatusTag from '../../components/common/StatusTag'
import { approvePost, getPostForReview, rejectPost } from '../../services/adminPostService'
import { fileUrl } from '../../services/httpClient'
import { applyServerErrors } from '../../utils/formErrors'
import { formatArea, formatDate, formatMoney } from '../../utils/format'

const { Title, Text, Paragraph } = Typography

// Lý do từ chối lưu ở cột VARCHAR(191), giống backend
const REASON_MAX_LENGTH = 191
const IMAGE_SIZE = { width: 160, height: 120 }

// Hộp nhập lý do từ chối
function RejectModal({ open, submitting, form, onCancel, onSubmit }) {
  return (
    <Modal
      open={open}
      title="Từ chối tin đăng"
      okText="Từ chối"
      okButtonProps={{ danger: true }}
      cancelText="Hủy"
      confirmLoading={submitting}
      onOk={() => form.submit()}
      onCancel={onCancel}
      destroyOnHidden
    >
      <Form form={form} layout="vertical" onFinish={onSubmit} requiredMark={false}>
        <Form.Item
          name="reason"
          label="Lý do (chủ trọ sẽ thấy lý do này)"
          rules={[
            { required: true, whitespace: true, message: 'Vui lòng nhập lý do từ chối' },
            { max: REASON_MAX_LENGTH, message: `Lý do tối đa ${REASON_MAX_LENGTH} ký tự` },
          ]}
        >
          <Input.TextArea rows={3} showCount maxLength={REASON_MAX_LENGTH} placeholder="VD: Ảnh chưa rõ phòng" />
        </Form.Item>
      </Form>
    </Modal>
  )
}

// UC-07: chi tiết kiểm duyệt - ảnh, phòng, nhà trọ, chủ trọ, nội dung tin; Duyệt hoặc Từ chối (kèm lý do)
export default function ReviewPostPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { message, modal } = App.useApp()
  const [rejectForm] = Form.useForm()
  const [reloadKey, setReloadKey] = useState(0)
  const [result, setResult] = useState(null)
  const [rejectOpen, setRejectOpen] = useState(false)
  const [submitting, setSubmitting] = useState(false)

  const requestKey = `${id}|${reloadKey}`
  const loading = result?.key !== requestKey

  useEffect(() => {
    let active = true
    getPostForReview(id)
      .then((post) => active && setResult({ key: requestKey, post }))
      .catch((err) => active && setResult({ key: requestKey, error: err.message }))
    return () => {
      active = false
    }
  }, [id, requestKey])

  const reload = () => setReloadKey((key) => key + 1)

  // Xử lý chung sau khi Duyệt / Từ chối: thành công thì quay về hàng đợi;
  // 409 (Admin khác vừa xử lý) thì báo lỗi và tải lại để thấy trạng thái mới
  const handleDecisionError = (err) => {
    message.error(err.message)
    if (err.status === 409 || err.status === 404) reload()
  }

  const handleApprove = () => {
    modal.confirm({
      title: 'Duyệt tin đăng này?',
      content: 'Tin sẽ được hiển thị công khai cho người thuê.',
      okText: 'Duyệt',
      cancelText: 'Hủy',
      onOk: async () => {
        try {
          await approvePost(id)
          message.success('Đã duyệt tin đăng')
          navigate('/admin/posts')
        } catch (err) {
          handleDecisionError(err)
        }
      },
    })
  }

  const handleReject = async ({ reason }) => {
    setSubmitting(true)
    try {
      await rejectPost(id, reason)
      setRejectOpen(false)
      message.success('Đã từ chối tin đăng')
      navigate('/admin/posts')
    } catch (err) {
      if (err.status === 400 && applyServerErrors(rejectForm, err, ['reason'])) return
      setRejectOpen(false)
      handleDecisionError(err)
    } finally {
      setSubmitting(false)
    }
  }

  if (!result || (loading && !result.post)) return <PageState status="loading" />
  if (result.error) return <PageState status="error" message={result.error} onRetry={reload} />

  const { post } = result
  const { room, property, owner } = post
  const pending = post.status === 'PENDING'

  return (
    <Flex vertical gap={16}>
      <Link to="/admin/posts">← Hàng đợi kiểm duyệt</Link>
      <Flex justify="space-between" align="start" wrap gap={8}>
        <div style={{ minWidth: 0 }}>
          <Flex gap={8} align="center" wrap>
            <Title level={3} style={{ margin: 0 }}>
              {post.title}
            </Title>
            <StatusTag type="post" status={post.status} />
          </Flex>
          <Text type="secondary">Gửi ngày {formatDate(post.createdAt)}</Text>
        </div>
        {pending && (
          <Flex gap={8}>
            <Button danger onClick={() => setRejectOpen(true)}>
              Từ chối
            </Button>
            <Button type="primary" onClick={handleApprove}>
              Duyệt
            </Button>
          </Flex>
        )}
      </Flex>

      {post.status === 'APPROVED' && (
        <Alert
          type="success"
          showIcon
          title={`Đã duyệt bởi ${post.reviewedBy?.fullName ?? 'Admin'} lúc ${new Date(post.publishedAt).toLocaleString('vi-VN')}`}
        />
      )}
      {post.status === 'REJECTED' && (
        <Alert
          type="error"
          showIcon
          title={`Bị từ chối bởi ${post.reviewedBy?.fullName ?? 'Admin'}`}
          description={`Lý do: ${post.rejectReason || 'Không ghi lý do'}`}
        />
      )}

      <Card title={`Ảnh phòng (${room.images.length})`} size="small">
        {room.images.length === 0 ? (
          <Text type="secondary">Phòng chưa có ảnh</Text>
        ) : (
          <Image.PreviewGroup>
            <Flex wrap gap={8}>
              {room.images.map((image, index) => (
                <Image
                  key={image.id}
                  src={fileUrl(image.url)}
                  {...IMAGE_SIZE}
                  style={{ objectFit: 'cover', borderRadius: 6 }}
                  alt={`Ảnh ${index + 1}`}
                />
              ))}
            </Flex>
          </Image.PreviewGroup>
        )}
      </Card>

      <Card title="Nội dung tin" size="small">
        <Paragraph strong>{post.title}</Paragraph>
        <Paragraph style={{ whiteSpace: 'pre-line', marginBottom: 0 }}>
          {post.description || <Text type="secondary">Không có mô tả</Text>}
        </Paragraph>
      </Card>

      <Card title={`Phòng ${room.code}`} size="small">
        <Descriptions
          size="small"
          column={{ xs: 1, sm: 2 }}
          items={[
            { key: 'price', label: 'Giá thuê', children: `${formatMoney(room.price)}/tháng` },
            { key: 'deposit', label: 'Tiền cọc', children: formatMoney(room.deposit) },
            { key: 'area', label: 'Diện tích', children: formatArea(room.area) },
            { key: 'max', label: 'Số người tối đa', children: room.maxOccupants },
            { key: 'status', label: 'Trạng thái phòng', children: <StatusTag type="room" status={room.status} /> },
            {
              key: 'amenities',
              label: 'Tiện ích',
              children:
                room.amenities.length > 0 ? room.amenities.map((a) => <Tag key={a.id}>{a.name}</Tag>) : 'Không có',
            },
          ]}
        />
        {room.description && (
          <Paragraph style={{ whiteSpace: 'pre-line', marginTop: 12, marginBottom: 0 }}>{room.description}</Paragraph>
        )}
      </Card>

      <Card title={`Nhà trọ: ${property.name}`} size="small">
        <Descriptions
          size="small"
          column={{ xs: 1, sm: 2 }}
          items={[
            {
              key: 'address',
              label: 'Địa chỉ',
              span: { xs: 1, sm: 2 },
              children: `${property.address}, ${property.ward}, ${property.district}, ${property.province}`,
            },
            { key: 'electric', label: 'Giá điện', children: `${formatMoney(property.electricPrice)}/kWh` },
            { key: 'water', label: 'Giá nước', children: `${formatMoney(property.waterPrice)}/m³` },
            {
              key: 'fees',
              label: 'Phí dịch vụ',
              span: { xs: 1, sm: 2 },
              children:
                property.serviceFees.length > 0
                  ? property.serviceFees.map((fee) => `${fee.name}: ${formatMoney(fee.price)}/${fee.unit}`).join(' · ')
                  : 'Không có',
            },
          ]}
        />
      </Card>

      <Card title="Chủ trọ" size="small">
        <Flex gap={12} align="center" wrap>
          <Avatar size={48} src={fileUrl(owner.avatar)} style={{ backgroundColor: '#1677ff' }}>
            {owner.fullName.trim().charAt(0).toUpperCase()}
          </Avatar>
          <Flex vertical>
            <Text strong>{owner.fullName}</Text>
            <Text>{owner.email}</Text>
            <Text>{owner.phone}</Text>
          </Flex>
        </Flex>
      </Card>

      <RejectModal
        open={rejectOpen}
        submitting={submitting}
        form={rejectForm}
        onCancel={() => setRejectOpen(false)}
        onSubmit={handleReject}
      />
    </Flex>
  )
}
