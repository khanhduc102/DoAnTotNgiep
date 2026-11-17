import { Flex, Pagination, Spin, Tabs, Typography } from 'antd'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { REQUEST_STATUSES } from '../../config/statuses'
import PageState from '../common/PageState'

const { Title, Text } = Typography

const PAGE_SIZE = 10
const TABS = [{ key: 'ALL', label: 'Tất cả' }, ...Object.entries(REQUEST_STATUSES).map(([key, { label }]) => ({ key, label }))]

// Danh sách yêu cầu thuê có tab trạng thái và phân trang, lưu trên URL (?status=&page=).
// Dùng chung cho "Yêu cầu thuê của tôi" (TENANT) và "Yêu cầu thuê" nhận được (OWNER).
// load(query): hàm gọi API; renderItem(request, reload): vẽ một thẻ; emptyMessages: theo tab.
export default function RentalRequestList({ title, description, load, renderItem, emptyMessages, emptyAction }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const status = searchParams.get('status') || 'ALL'
  const page = Number(searchParams.get('page')) || 1

  const [reloadKey, setReloadKey] = useState(0)
  const [result, setResult] = useState(null)
  const requestKey = `${status}|${page}|${reloadKey}`
  const loading = result?.key !== requestKey

  useEffect(() => {
    let active = true
    const [currentStatus, currentPage] = requestKey.split('|')
    const query = new URLSearchParams({ page: currentPage, limit: String(PAGE_SIZE) })
    if (currentStatus !== 'ALL') query.set('status', currentStatus)
    load(query)
      .then((data) => active && setResult({ key: requestKey, ...data }))
      .catch((err) => active && setResult({ key: requestKey, error: err.message }))
    return () => {
      active = false
    }
  }, [requestKey, load])

  const reload = () => setReloadKey((key) => key + 1)
  const goTo = (next) => {
    const params = {}
    if (next.status !== 'ALL') params.status = next.status
    if (next.page > 1) params.page = String(next.page)
    setSearchParams(params)
  }

  const renderContent = () => {
    if (!result) return <PageState status="loading" />
    if (result.error) return <PageState status="error" message={result.error} onRetry={reload} />
    if (result.items.length === 0) {
      return <PageState status="empty" message={emptyMessages[status]} action={status === 'ALL' ? emptyAction : null} />
    }
    return (
      <Flex vertical gap={12}>
        {result.items.map((request) => renderItem(request, reload))}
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

  return (
    <>
      <Title level={3} style={{ margin: 0 }}>
        {title}
      </Title>
      {description && <Text type="secondary">{description}</Text>}
      <Tabs activeKey={status} items={TABS} onChange={(key) => goTo({ status: key, page: 1 })} />
      <Spin spinning={loading && Boolean(result)}>{renderContent()}</Spin>
    </>
  )
}
