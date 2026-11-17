import { Button, Card, Col, Empty, Result, Row, Skeleton } from 'antd'
import PageState from '../common/PageState'

// Khung chờ khi tải lần đầu: các thẻ số và một khối biểu đồ
export function ReportSkeleton({ cards = 4 }) {
  return (
    <Row gutter={[16, 16]}>
      {Array.from({ length: cards }, (_, index) => (
        <Col key={index} xs={24} sm={12} xl={6}>
          <Card>
            <Skeleton active title={false} paragraph={{ rows: 3 }} />
          </Card>
        </Col>
      ))}
      <Col span={24}>
        <Card>
          <Skeleton active paragraph={{ rows: 7 }} />
        </Card>
      </Col>
    </Row>
  )
}

// Lỗi tải báo cáo: khoảng tháng trên URL sai (400) -> nêu lỗi từng ô, nút về mặc định; lỗi khác -> Thử lại
export function ReportError({ error, onReset, onRetry }) {
  if (error.status === 400) {
    return (
      <Result
        status="warning"
        title={error.message}
        subTitle={Object.values(error.errors ?? {}).join('. ')}
        extra={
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
    <div style={{ height, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={message} />
    </div>
  )
}
