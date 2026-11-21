import { Button, Skeleton } from 'antd'
import { ChartColumn } from 'lucide-react'
import PageState from '../common/PageState'
import EmptyState from '../ui/EmptyState'
import Icon from '../ui/Icon'
import './statistics.css'

// Khung chờ khi tải lần đầu: các thẻ số và một khối biểu đồ
export function ReportSkeleton({ cards = 4 }) {
  return (
    <div className="dh-stats" aria-busy="true" aria-label="Đang tải">
      <div className="dh-kpi-grid" data-count={cards}>
        {Array.from({ length: cards }, (_, index) => (
          <div key={index} className="dh-skeleton-card">
            <Skeleton active title={false} paragraph={{ rows: 3 }} />
          </div>
        ))}
      </div>
      <div className="dh-skeleton-card">
        <Skeleton active paragraph={{ rows: 7 }} />
      </div>
    </div>
  )
}

// Lỗi tải báo cáo: khoảng tháng trên URL sai (400) -> nêu lỗi từng ô, nút về mặc định; lỗi khác -> Thử lại
export function ReportError({ error, onReset, onRetry }) {
  if (error.status === 400) {
    return (
      <EmptyState
        tone="error"
        title={error.message}
        description={Object.values(error.errors ?? {}).join('. ')}
        action={
          <Button type="primary" onClick={onReset}>
            Về 6 tháng gần nhất
          </Button>
        }
      />
    )
  }
  return <PageState status="error" message={error.message} onRetry={onRetry} />
}

// Vùng biểu đồ khi khoảng thời gian chưa có số liệu
export function ChartEmpty({ message, height = 280 }) {
  return (
    <div className="dh-chart-empty" style={{ minHeight: height }}>
      <Icon as={ChartColumn} size={28} />
      <p>{message}</p>
    </div>
  )
}
