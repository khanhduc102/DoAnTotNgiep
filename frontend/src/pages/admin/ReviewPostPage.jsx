import { App, Avatar, Button, Form, Image, Input, Modal } from 'antd'
import { Check, Mail, MapPin, Phone, X } from 'lucide-react'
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
import { formatAddress } from '../../utils/address'
import { formatArea, formatDate, formatMoney } from '../../utils/format'
import '../../components/rooms/rooms.css'
import '../../components/ui/list.css'

// Lý do từ chối lưu ở cột VARCHAR(191), giống backend
const REASON_MAX_LENGTH = 191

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

// UC-07: chi tiết kiểm duyệt - ảnh, nội dung tin, phòng (cột chính); khối "Kiểm duyệt": trạng thái, nút Duyệt /
// Từ chối (kèm lý do), chủ trọ, nhà trọ (cột phải từ 1200px, điện thoại nằm trên cùng)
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
      okText: 'Duyệt tin',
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
  const reviewer = post.reviewedBy?.fullName ?? 'Admin'
  const [cover, ...others] = room.images

  return (
    <>
      <PageHeader
        back={{ to: '/admin/posts', label: 'Duyệt tin đăng' }}
        title={post.title}
        description={
          <span className="dh-inline">
            <StatusTag type="post" status={post.status} />
            Gửi ngày {formatDate(post.createdAt)}
          </span>
        }
      />

      <div className="dh-review-post">
        {/* Khối quyết định: điện thoại nằm trên cùng (bấm được ngay); từ 1200px là cột phải, dính khi cuộn */}
        <aside className="dh-review-post__side" aria-labelledby="review-decision-title">
          <section className="dh-decision">
            <h2 id="review-decision-title" className="dh-block-title">
              Kiểm duyệt
            </h2>
            {pending && (
              <>
                <p className="dh-decision__note">Duyệt thì tin hiển thị công khai; từ chối thì chủ trọ thấy lý do để sửa.</p>
                <div className="dh-decision__actions">
                  <Button danger icon={<Icon as={X} size={18} />} onClick={() => setRejectOpen(true)}>
                    Từ chối
                  </Button>
                  <Button type="primary" icon={<Icon as={Check} size={18} />} onClick={handleApprove}>
                    Duyệt tin
                  </Button>
                </div>
              </>
            )}
            {post.status === 'APPROVED' && (
              <div className="dh-reply dh-reply--success">
                <span className="dh-reply__label">Đã duyệt</span>
                Bởi {reviewer} lúc {new Date(post.publishedAt).toLocaleString('vi-VN')}
              </div>
            )}
            {post.status === 'REJECTED' && (
              <div className="dh-reply dh-reply--danger">
                <span className="dh-reply__label">Bị từ chối bởi {reviewer}</span>
                Lý do: {post.rejectReason || 'Không ghi lý do'}
              </div>
            )}

            <div className="dh-decision__group">
              <h3 className="dh-decision__label">Chủ trọ</h3>
              <div className="dh-decision__owner">
                <Avatar size={40} className="dh-avatar" src={fileUrl(owner.avatar)} alt={owner.fullName}>
                  {owner.fullName.trim().charAt(0).toUpperCase()}
                </Avatar>
                <strong>{owner.fullName}</strong>
              </div>
              <p className="dh-party dh-party--stack">
                <a href={`tel:${owner.phone}`} className="dh-party__link">
                  <Icon as={Phone} size={16} />
                  {owner.phone}
                </a>
                <a href={`mailto:${owner.email}`} className="dh-party__link">
                  <Icon as={Mail} size={16} />
                  {owner.email}
                </a>
              </p>
            </div>

            <div className="dh-decision__group">
              <h3 className="dh-decision__label">Nhà trọ {property.name}</h3>
              <p className="dh-item__meta">
                <Icon as={MapPin} size={16} />
                <span>{formatAddress(property)}</span>
              </p>
              <InfoList
                items={[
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
            </div>
          </section>
        </aside>

        <div className="dh-review-post__main">
          <SectionCard title={`Ảnh phòng (${room.images.length})`}>
            {room.images.length === 0 ? (
              <p className="dh-text-muted">Phòng chưa có ảnh.</p>
            ) : (
              <Image.PreviewGroup>
                <div className="dh-review-gallery">
                  <Image src={fileUrl(cover.url)} alt="Ảnh 1" rootClassName="dh-review-gallery__cover" />
                  {others.map((image, index) => (
                    <Image key={image.id} src={fileUrl(image.url)} alt={`Ảnh ${index + 2}`} />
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

          <SectionCard title={`Phòng ${room.code}`} extra={<StatusTag type="room" status={room.status} />}>
            <dl className="dh-figures dh-figures--four dh-review-post__figures">
              <div>
                <dt>Giá thuê</dt>
                <dd>
                  <MoneyText value={room.price} variant="strong" />
                  <span className="dh-figures__unit">/tháng</span>
                </dd>
              </div>
              <div>
                <dt>Tiền cọc</dt>
                <dd>
                  <MoneyText value={room.deposit} />
                </dd>
              </div>
              <div>
                <dt>Diện tích</dt>
                <dd>{formatArea(room.area)}</dd>
              </div>
              <div>
                <dt>Ở tối đa</dt>
                <dd>{room.maxOccupants} người</dd>
              </div>
            </dl>
            <div className="dh-prose">
              <h3>Tiện ích</h3>
              {room.amenities.length > 0 ? (
                <span className="dh-chip-list">
                  {room.amenities.map((amenity) => (
                    <span key={amenity.id} className="dh-chip">
                      {amenity.name}
                    </span>
                  ))}
                </span>
              ) : (
                <p className="dh-text-muted">Không có</p>
              )}
              {room.description && (
                <>
                  <h3>Mô tả phòng</h3>
                  <p>{room.description}</p>
                </>
              )}
            </div>
          </SectionCard>
        </div>
      </div>

      <RejectModal
        open={rejectOpen}
        submitting={submitting}
        form={rejectForm}
        onCancel={() => setRejectOpen(false)}
        onSubmit={handleReject}
      />
    </>
  )
}
