import { Button, Pagination, Spin, Tabs } from 'antd'
import { Eye, Mail, ShieldCheck } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import PageState from '../../components/common/PageState'
import PostSummaryCard from '../../components/posts/PostSummaryCard'
import Icon from '../../components/ui/Icon'
import PageHeader from '../../components/ui/PageHeader'
import '../../components/ui/list.css'
import { POST_STATUSES } from '../../config/statuses'
import { listPostsForReview } from '../../services/adminPostService'

const PAGE_SIZE = 10
const TABS = [
  ...Object.entries(POST_STATUSES).map(([key, { label }]) => ({ key, label })),
  { key: 'ALL', label: 'Tất cả' },
]
const EMPTY_MESSAGES = {
  PENDING: 'Không có tin nào đang chờ duyệt',
  APPROVED: 'Chưa có tin nào được duyệt',
  REJECTED: 'Chưa có tin nào bị từ chối',
  ALL: 'Chưa có tin đăng nào',
}

// UC-07: hàng đợi kiểm duyệt của Admin. Tab Chờ duyệt: tin cũ nhất lên đầu.
// Trạng thái và trang nằm trên URL (?status=&page=) để quay lại từ trang chi tiết vẫn giữ vị trí.
export default function ReviewQueuePage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const status = searchParams.get('status') || 'PENDING'
  const page = Number(searchParams.get('page')) || 1

  const [reloadKey, setReloadKey] = useState(0)
  const [result, setResult] = useState(null)
  const requestKey = `${status}|${page}|${reloadKey}`
  const loading = result?.key !== requestKey

  useEffect(() => {
    let active = true
    listPostsForReview({ status, page, limit: PAGE_SIZE })
      .then((data) => active && setResult({ key: requestKey, ...data }))
      .catch((err) => active && setResult({ key: requestKey, error: err.message }))
    return () => {
      active = false
    }
  }, [status, page, requestKey])

  const goTo = (next) => {
    const params = {}
    if (next.status !== 'PENDING') params.status = next.status
    if (next.page > 1) params.page = String(next.page)
    setSearchParams(params)
  }

  const renderContent = () => {
    if (!result) return <PageState status="loading" />
    if (result.error) {
      return <PageState status="error" message={result.error} onRetry={() => setReloadKey((key) => key + 1)} />
    }
    if (result.items.length === 0) return <PageState status="empty" message={EMPTY_MESSAGES[status]} />
    return (
      <div className="dh-list">
        {result.items.map((post) => (
          <PostSummaryCard
            key={post.id}
            post={post}
            actions={
              <Button
                type={post.status === 'PENDING' ? 'primary' : 'default'}
                icon={<Icon as={post.status === 'PENDING' ? ShieldCheck : Eye} size={16} />}
                onClick={() => navigate(`/admin/posts/${post.id}`)}
              >
                {post.status === 'PENDING' ? 'Xem và duyệt' : 'Xem chi tiết'}
              </Button>
            }
          >
            <p className="dh-party">
              <span className="dh-party__who">
                Chủ trọ <strong>{post.owner.fullName}</strong>
              </span>
              <a href={`mailto:${post.owner.email}`} className="dh-party__link">
                <Icon as={Mail} size={16} />
                {post.owner.email}
              </a>
            </p>
            {post.status === 'REJECTED' && (
              <div className="dh-reply dh-reply--danger">
                <span className="dh-reply__label">Lý do từ chối</span>
                {post.rejectReason || 'Không ghi lý do'}
              </div>
            )}
          </PostSummaryCard>
        ))}
        {result.pagination.total > PAGE_SIZE && (
          <Pagination
            align="center"
            className="dh-pagination"
            current={page}
            pageSize={PAGE_SIZE}
            total={result.pagination.total}
            showSizeChanger={false}
            onChange={(next) => goTo({ status, page: next })}
          />
        )}
      </div>
    )
  }

  const pendingCount = status === 'PENDING' && result && !result.error ? result.pagination.total : null

  return (
    <>
      <PageHeader
        title="Duyệt tin đăng"
        description={
          <span aria-live="polite">
            {pendingCount !== null ? `${pendingCount} tin đang chờ duyệt, tin gửi sớm nhất ở trên cùng` : 'Kiểm tra nội dung tin trước khi hiển thị công khai'}
          </span>
        }
      />
      <Tabs activeKey={status} items={TABS} onChange={(key) => goTo({ status: key, page: 1 })} />
      <Spin spinning={loading && Boolean(result)}>{renderContent()}</Spin>
    </>
  )
}
