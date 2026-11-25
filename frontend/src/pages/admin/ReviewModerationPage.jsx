import { App, Button, Image, Pagination, Spin, Tabs } from 'antd'
import { CalendarDays, Eye, EyeOff, Mail } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import PageState from '../../components/common/PageState'
import StarRating from '../../components/reviews/StarRating'
import Icon from '../../components/ui/Icon'
import ItemCard from '../../components/ui/ItemCard'
import PageHeader from '../../components/ui/PageHeader'
import { ToneBadge } from '../../components/ui/StatusBadge'
import { fileUrl } from '../../services/httpClient'
import { listReviewsForModeration, setReviewStatus } from '../../services/reviewService'
import { formatDate } from '../../utils/format'
import { ROLE_LABELS } from '../../utils/roles'
import '../../components/reviews/reviews.css'
import '../../components/ui/list.css'

const PAGE_SIZE = 10
const TABS = [
  { key: '', label: 'Tất cả' },
  { key: 'VISIBLE', label: 'Đang hiện' },
  { key: 'HIDDEN', label: 'Đã ẩn' },
]

// UC-21: Admin xem mọi bình luận, đánh giá phòng (mới nhất trước) và ẩn / hiện bình luận vi phạm.
// Trạng thái lọc và trang nằm trên URL (?status=&page=).
export default function ReviewModerationPage() {
  const { message, modal } = App.useApp()
  const [searchParams, setSearchParams] = useSearchParams()
  const status = searchParams.get('status') ?? ''
  const page = Math.max(Number(searchParams.get('page')) || 1, 1)
  const [reloadKey, setReloadKey] = useState(0)
  const [result, setResult] = useState(null)
  const requestKey = `${status}|${page}|${reloadKey}`

  useEffect(() => {
    let active = true
    listReviewsForModeration({ status, page, limit: PAGE_SIZE })
      .then((data) => active && setResult({ key: requestKey, data }))
      .catch((err) => active && setResult({ key: requestKey, error: err.message }))
    return () => {
      active = false
    }
  }, [status, page, requestKey])

  const reload = () => setReloadKey((key) => key + 1)
  const goTo = (next) => {
    const params = {}
    if (next.status) params.status = next.status
    if (next.page > 1) params.page = String(next.page)
    setSearchParams(params)
  }

  const changeStatus = (review, nextStatus) => {
    const hiding = nextStatus === 'HIDDEN'
    modal.confirm({
      title: hiding ? 'Ẩn bình luận này?' : 'Hiện lại bình luận này?',
      content: hiding
        ? 'Bình luận (và các câu trả lời của nó) không còn hiện ở trang chi tiết phòng. Có thể hiện lại sau.'
        : 'Bình luận sẽ hiện lại ở trang chi tiết phòng.',
      okText: hiding ? 'Ẩn' : 'Hiện lại',
      okButtonProps: { danger: hiding },
      cancelText: 'Hủy',
      onOk: async () => {
        try {
          await setReviewStatus(review.id, nextStatus)
          message.success(hiding ? 'Đã ẩn bình luận' : 'Đã hiện lại bình luận')
          reload()
        } catch (err) {
          message.error(err.message)
        }
      },
    })
  }

  const renderContent = () => {
    if (!result) return <PageState status="loading" />
    if (result.error) return <PageState status="error" message={result.error} onRetry={reload} />
    const { items, pagination } = result.data
    if (items.length === 0) {
      return <PageState status="empty" message={status === 'HIDDEN' ? 'Không có bình luận nào đang bị ẩn' : 'Chưa có bình luận nào'} />
    }
    return (
      <div className="dh-list">
        {items.map((review) => (
          <ItemCard
            key={review.id}
            data-review-id={review.id}
            title={review.author.fullName}
            badges={
              <>
                <span className="dh-role-chip">{ROLE_LABELS[review.author.role]}</span>
                <ToneBadge tone={review.status === 'HIDDEN' ? 'danger' : 'success'}>
                  {review.status === 'HIDDEN' ? 'Đã ẩn' : 'Đang hiện'}
                </ToneBadge>
                {review.parentId && <ToneBadge tone="neutral">Trả lời</ToneBadge>}
              </>
            }
            actions={
              review.status === 'HIDDEN' ? (
                <Button icon={<Icon as={Eye} size={16} />} onClick={() => changeStatus(review, 'VISIBLE')}>
                  Hiện lại
                </Button>
              ) : (
                <Button danger icon={<Icon as={EyeOff} size={16} />} onClick={() => changeStatus(review, 'HIDDEN')}>
                  Ẩn bình luận
                </Button>
              )
            }
          >
            <p className="dh-party">
              <a href={`mailto:${review.author.email}`} className="dh-party__link">
                <Icon as={Mail} size={16} />
                {review.author.email}
              </a>
            </p>
            <p className="dh-item__meta">
              <Icon as={CalendarDays} size={16} />
              <span>
                {formatDate(review.createdAt)} · về phòng{' '}
                <Link to={`/rooms/${review.room.id}#danh-gia`}>
                  {review.room.code} — {review.room.propertyName}
                </Link>
              </span>
            </p>
            {review.parentContent && (
              <blockquote className="dh-item__note">
                <span className="dh-item__note-label">Trả lời bình luận</span>
                {review.parentContent.length > 120 ? `${review.parentContent.slice(0, 120)}…` : review.parentContent}
              </blockquote>
            )}
            <div className="dh-comment">
              {review.rating && <StarRating value={review.rating} />}
              <p className="dh-review__content">{review.content}</p>
            </div>
            {review.images.length > 0 && (
              <Image.PreviewGroup>
                <div className="dh-review__photos">
                  {review.images.map((image, index) => (
                    <Image key={image.id} src={fileUrl(image.url)} width={72} height={72} alt={`Ảnh thực tế ${index + 1}`} />
                  ))}
                </div>
              </Image.PreviewGroup>
            )}
          </ItemCard>
        ))}
        {pagination.total > PAGE_SIZE && (
          <Pagination
            align="center"
            className="dh-pagination"
            current={page}
            pageSize={PAGE_SIZE}
            total={pagination.total}
            showSizeChanger={false}
            onChange={(next) => goTo({ status, page: next })}
          />
        )}
      </div>
    )
  }

  return (
    <>
      <PageHeader
        title="Bình luận & đánh giá"
        description="Xem bình luận, đánh giá phòng mới nhất và ẩn những nội dung vi phạm (quảng cáo, xúc phạm, thông tin sai)."
      />
      <Tabs activeKey={status} items={TABS} onChange={(key) => goTo({ status: key, page: 1 })} />
      <Spin spinning={Boolean(result) && result.key !== requestKey}>{renderContent()}</Spin>
    </>
  )
}
