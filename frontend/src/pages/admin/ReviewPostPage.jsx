import { Alert, App, Avatar, Button, Form, Image, Input, Modal } from 'antd'
import { Check, Mail, Phone, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router'
import PageState from '../../components/common/PageState'
import StatusTag from '../../components/common/StatusTag'
import Icon from '../../components/ui/Icon'
import MoneyText from '../../components/ui/MoneyText'
import PageHeader from '../../components/ui/PageHeader'
import SectionCard from '../../components/ui/SectionCard'
import { approvePost, getPostForReview, rejectPost } from '../../services/adminPostService'
import { fileUrl } from '../../services/httpClient'
import { applyServerErrors } from '../../utils/formErrors'
import { formatArea, formatDate, formatMoney } from '../../utils/format'
import '../../components/rooms/rooms.css'
import '../../components/ui/list.css'

// Lý do từ chối lưu ở cột VARCHAR(191), giống backend
const REASON_MAX_LENGTH = 191
const IMAGE_SIZE = { width: 160, height: 120 }

// Danh sách cặp nhãn - giá trị (lưới 2 cột từ 768px); wide: chiếm cả hàng
function InfoList({ items }) {
  return (
    <dl className="dh-kv">
      {items.map((item) => (
        <div key={item.label} className={item.wide ? 'dh-kv__wide' : undefined}>
          <dt>{item.label}</dt>
          <dd>{item.value}</dd>
        </div>
      ))}
    </dl>
  )
}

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
    <div className="dh-stats">
      <PageHeader
        back={{ to: '/admin/posts', label: 'Hàng đợi kiểm duyệt' }}
        title={post.title}
        description={
          <span className="dh-inline">
            <StatusTag type="post" status={post.status} />
            Gửi ngày {formatDate(post.createdAt)}
          </span>
        }
        actions={
          pending && (
            <>
              <Button danger icon={<Icon as={X} size={18} />} onClick={() => setRejectOpen(true)}>
                Từ chối
              </Button>
              <Button type="primary" icon={<Icon as={Check} size={18} />} onClick={handleApprove}>
                Duyệt
              </Button>
            </>
          )
        }
      />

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

      <SectionCard title={`Ảnh phòng (${room.images.length})`}>
        {room.images.length === 0 ? (
          <p className="dh-text-muted">Phòng chưa có ảnh.</p>
        ) : (
          <Image.PreviewGroup>
            <div className="dh-upload-grid">
              {room.images.map((image, index) => (
                <Image
                  key={image.id}
                  src={fileUrl(image.url)}
                  {...IMAGE_SIZE}
                  style={{ objectFit: 'cover', borderRadius: 'var(--dh-radius)' }}
                  alt={`Ảnh ${index + 1}`}
                />
              ))}
            </div>
          </Image.PreviewGroup>
        )}
      </SectionCard>

      <SectionCard title="Nội dung tin">
        <div className="dh-prose">
          <h3>{post.title}</h3>
          {post.description ? <p>{post.description}</p> : <p className="dh-text-muted">Không có mô tả</p>}
        </div>
      </SectionCard>

      <SectionCard title={`Phòng ${room.code}`}>
        <InfoList
          items={[
            {
              label: 'Giá thuê',
              value: (
                <>
                  <MoneyText value={room.price} variant="strong" />
                  /tháng
                </>
              ),
            },
            { label: 'Tiền cọc', value: <MoneyText value={room.deposit} /> },
            { label: 'Diện tích', value: formatArea(room.area) },
            { label: 'Số người tối đa', value: room.maxOccupants },
            { label: 'Trạng thái phòng', value: <StatusTag type="room" status={room.status} /> },
            {
              label: 'Tiện ích',
              wide: true,
              value:
                room.amenities.length > 0 ? (
                  <span className="dh-chip-list">
                    {room.amenities.map((amenity) => (
                      <span key={amenity.id} className="dh-chip">
                        {amenity.name}
                      </span>
                    ))}
                  </span>
                ) : (
                  'Không có'
                ),
            },
          ]}
        />
        {room.description && (
          <div className="dh-prose" style={{ marginTop: 16 }}>
            <h3>Mô tả phòng</h3>
            <p>{room.description}</p>
          </div>
        )}
      </SectionCard>

      <SectionCard title={`Nhà trọ: ${property.name}`}>
        <InfoList
          items={[
            { label: 'Địa chỉ', wide: true, value: `${property.address}, ${property.ward}, ${property.district}, ${property.province}` },
            { label: 'Giá điện', value: `${formatMoney(property.electricPrice)}/kWh` },
            { label: 'Giá nước', value: `${formatMoney(property.waterPrice)}/m³` },
            {
              label: 'Phí dịch vụ',
              wide: true,
              value:
                property.serviceFees.length > 0
                  ? property.serviceFees.map((fee) => `${fee.name}: ${formatMoney(fee.price)}/${fee.unit}`).join(' · ')
                  : 'Không có',
            },
          ]}
        />
      </SectionCard>

      <SectionCard title="Chủ trọ">
        <div className="dh-contact" style={{ marginBottom: 0 }}>
          <Avatar size={48} className="dh-avatar" src={fileUrl(owner.avatar)}>
            {owner.fullName.trim().charAt(0).toUpperCase()}
          </Avatar>
          <div>
            <p className="dh-contact__name">{owner.fullName}</p>
            <p className="dh-item__meta">
              <span>
                <a href={`mailto:${owner.email}`}>
                  <Icon as={Mail} size={14} /> {owner.email}
                </a>{' '}
                ·{' '}
                <a href={`tel:${owner.phone}`}>
                  <Icon as={Phone} size={14} /> {owner.phone}
                </a>
              </span>
            </p>
          </div>
        </div>
      </SectionCard>

      <RejectModal
        open={rejectOpen}
        submitting={submitting}
        form={rejectForm}
        onCancel={() => setRejectOpen(false)}
        onSubmit={handleReject}
      />
    </div>
  )
}
