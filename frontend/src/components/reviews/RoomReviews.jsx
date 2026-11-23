import { App, Button, Pagination } from 'antd'
import { useEffect, useRef, useState } from 'react'
import { Link, useLocation } from 'react-router'
import { useAuth } from '../../context/AuthContext'
import { createReview, deleteReview, listRoomReviews, updateReview } from '../../services/reviewService'
import PageState from '../common/PageState'
import SectionCard from '../ui/SectionCard'
import RatingSummary from './RatingSummary'
import ReviewForm from './ReviewForm'
import ReviewItem from './ReviewItem'
import './reviews.css'

const PAGE_SIZE = 10
const ANCHOR = 'danh-gia'

// UC-21: mục "Đánh giá & bình luận" ở trang chi tiết phòng.
// onSummary(summary): báo điểm trung bình, số đánh giá cho phần đầu trang.
export default function RoomReviews({ roomId, onSummary }) {
  const { message, modal } = App.useApp()
  const { user } = useAuth()
  const location = useLocation()
  const [page, setPage] = useState(1)
  const [reloadKey, setReloadKey] = useState(0)
  const [result, setResult] = useState(null)
  // Kèm người đang đăng nhập: đăng nhập / đăng xuất thì tải lại để API trả đúng quyền của người xem
  const requestKey = `${roomId}|${page}|${reloadKey}|${user?.id ?? 'khach'}`

  useEffect(() => {
    let active = true
    listRoomReviews(roomId, { page, limit: PAGE_SIZE })
      .then((data) => {
        if (!active) return
        setResult({ key: requestKey, data })
        onSummary?.(data.summary)
      })
      .catch((err) => active && setResult({ key: requestKey, error: err.message }))
    return () => {
      active = false
    }
  }, [roomId, page, requestKey, onSummary])

  // Mở bằng liên kết có #danh-gia (vd từ trang Admin, hoặc quay lại sau đăng nhập): lúc trang vừa tải mục này
  // chưa có nên trình duyệt không tự cuộn được; cuộn tới khi bình luận tải xong lần đầu.
  const scrolledRef = useRef(false)
  const loaded = Boolean(result?.data)
  useEffect(() => {
    if (!loaded || scrolledRef.current || location.hash !== `#${ANCHOR}`) return
    scrolledRef.current = true
    document.getElementById(ANCHOR)?.scrollIntoView()
  }, [loaded, location.hash])

  const reload = () => setReloadKey((key) => key + 1)
  const data = result?.key === requestKey ? result.data : result?.data
  // Quyền do server tính (GET /rooms/:id/reviews kèm token): đã/đang thuê, chủ của phòng, đã có đánh giá chấm sao
  // (kể cả khi đánh giá đó ở trang sau). Server vẫn kiểm tra lại khi gửi.
  const rights = (user && data?.viewer) || {}
  const isTenant = Boolean(rights.canComment)
  const isRenter = Boolean(rights.isRenter)
  const isRoomOwner = Boolean(rights.isRoomOwner)
  const alreadyRated = Boolean(rights.ratedReviewId)
  const viewer = user ? { id: user.id, canReply: isTenant || isRoomOwner, canRate: isRenter } : null

  const handlers = {
    onReply: async (parent, values) => {
      await createReview(roomId, { content: values.content, parentId: parent.id })
      message.success('Đã gửi trả lời')
      reload()
    },
    onEdit: async (review, values) => {
      await updateReview(review.id, values)
      message.success('Đã lưu bình luận')
      reload()
    },
    onDelete: (review) =>
      modal.confirm({
        title: 'Xóa bình luận này?',
        content: review.replies?.length ? 'Các câu trả lời bên dưới cũng bị xóa. Không thể hoàn tác.' : 'Không thể hoàn tác.',
        okText: 'Xóa',
        okButtonProps: { danger: true },
        cancelText: 'Hủy',
        onOk: async () => {
          try {
            await deleteReview(review.id)
            message.success('Đã xóa bình luận')
            reload()
          } catch (err) {
            message.error(err.message)
          }
        },
      }),
  }

  const handleCreate = async (values) => {
    await createReview(roomId, values)
    message.success(values.rating ? 'Cảm ơn bạn đã đánh giá phòng' : 'Đã gửi bình luận')
    if (page !== 1) setPage(1)
    else reload()
  }

  // Ô viết bình luận gốc theo người đang xem
  const renderComposer = () => {
    if (!user) {
      return (
        <p className="dh-review-hint">
          <Link to="/login" state={{ from: `${location.pathname}#${ANCHOR}` }}>
            Đăng nhập
          </Link>{' '}
          bằng tài khoản người thuê để bình luận, hỏi đáp về phòng này.
        </p>
      )
    }
    if (isRoomOwner) return <p className="dh-review-hint">Bạn là chủ phòng này: bấm “Trả lời” dưới từng bình luận để giải đáp.</p>
    if (!isTenant) return <p className="dh-review-hint">Chỉ tài khoản người thuê mới viết được bình luận.</p>
    return (
      <div className="dh-review-composer">
        <p className="dh-review-hint">
          {isRenter
            ? alreadyRated
              ? 'Bạn đã chấm sao cho phòng này. Có thể sửa đánh giá ở danh sách bên dưới, hoặc bình luận thêm.'
              : 'Bạn đã thuê phòng này: hãy chấm sao và gửi ảnh thực tế để người sau tham khảo.'
            : 'Hỏi chủ trọ hoặc người đã thuê về phòng này. Chỉ người đã thuê phòng mới chấm sao được.'}
        </p>
        <ReviewForm mode="new" canRate={isRenter && !alreadyRated} onSubmit={handleCreate} />
      </div>
    )
  }

  const renderList = () => {
    if (!result) return <PageState status="loading" />
    if (result.error && !data) return <PageState status="error" message={result.error} onRetry={reload} />
    if (data.items.length === 0) return <p className="dh-text-muted">Chưa có bình luận nào. Hãy là người đầu tiên đặt câu hỏi.</p>
    return (
      <>
        <div className="dh-review-list">
          {data.items.map((review) => (
            <ReviewItem key={review.id} review={review} viewer={viewer} handlers={handlers} />
          ))}
        </div>
        {data.pagination.total > PAGE_SIZE && (
          <Pagination
            align="center"
            className="dh-pagination"
            current={page}
            pageSize={PAGE_SIZE}
            total={data.pagination.total}
            showSizeChanger={false}
            onChange={setPage}
          />
        )}
      </>
    )
  }

  return (
    <div id={ANCHOR} className="dh-anchor-target">
      <SectionCard
        title="Đánh giá & bình luận"
        description={data ? `${data.summary.commentCount} bình luận` : undefined}
        extra={
          result?.error && data ? (
            <Button size="small" onClick={reload}>
              Tải lại
            </Button>
          ) : null
        }
      >
        {data && <RatingSummary summary={data.summary} />}
        {renderComposer()}
        {renderList()}
      </SectionCard>
    </div>
  )
}
