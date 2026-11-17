import { Button, Empty, Result, Spin } from 'antd'

// Trạng thái chung của một vùng dữ liệu: đang tải, lỗi (kèm Thử lại), rỗng (kèm nút hành động)
export default function PageState({ status, message, onRetry, action }) {
  if (status === 'loading') {
    return (
      <div style={{ padding: 48, textAlign: 'center' }}>
        <Spin size="large" />
      </div>
    )
  }
  if (status === 'error') {
    return (
      <Result
        status="error"
        title="Không tải được dữ liệu"
        subTitle={message}
        extra={onRetry && <Button onClick={onRetry}>Thử lại</Button>}
      />
    )
  }
  return (
    <Empty description={message} style={{ padding: 32 }}>
      {action}
    </Empty>
  )
}
