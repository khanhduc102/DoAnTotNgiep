import { Alert, Button, Flex, Pagination, Spin, Tabs, Typography } from 'antd'
import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import PageState from '../../components/common/PageState'
import PostSummaryCard from '../../components/posts/PostSummaryCard'
import { POST_STATUSES } from '../../config/statuses'
import { listPostsForReview } from '../../services/adminPostService'

const { Title, Text } = Typography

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
      <Flex vertical gap={12}>
        {result.items.map((post) => (
          <PostSummaryCard
            key={post.id}
            post={post}
            actions={
              <Button
                type={post.status === 'PENDING' ? 'primary' : 'default'}
                onClick={() => navigate(`/admin/posts/${post.id}`)}
              >
                {post.status === 'PENDING' ? 'Xem và duyệt' : 'Xem chi tiết'}
              </Button>
            }
          >
            <Text>
              Chủ trọ: {post.owner.fullName} ({post.owner.email})
            </Text>
            {post.status === 'REJECTED' && (
              <Alert type="error" showIcon title={`Lý do từ chối: ${post.rejectReason || 'Không ghi lý do'}`} />
            )}
          </PostSummaryCard>
        ))}
        {result.pagination.total > PAGE_SIZE && (
          <Pagination
            align="center"
            current={page}
            pageSize={PAGE_SIZE}
            total={result.pagination.total}
            showSizeChanger={false}
            onChange={(next) => goTo({ status, page: next })}
          />
        )}
      </Flex>
    )
  }

  const pendingCount = status === 'PENDING' && result && !result.error ? result.pagination.total : null

  return (
    <>
      <Title level={3} style={{ margin: 0 }}>
        Duyệt tin đăng
      </Title>
      {pendingCount !== null && <Text type="secondary">{pendingCount} tin đang chờ duyệt</Text>}
      <Tabs activeKey={status} items={TABS} onChange={(key) => goTo({ status: key, page: 1 })} />
      <Spin spinning={loading && Boolean(result)}>{renderContent()}</Spin>
    </>
  )
}
