import { Col, Row, Skeleton } from 'antd'
import './ui.css'

// Khung chờ khi đang tải (thay cho vòng quay): danh sách thẻ, lưới thẻ có ảnh
export function ListSkeleton({ rows = 3 }) {
  return (
    <div className="dh-card-list" aria-busy="true" aria-label="Đang tải">
      {Array.from({ length: rows }, (_, index) => (
        <div key={index} className="dh-skeleton-card">
          <Skeleton active title={{ width: '40%' }} paragraph={{ rows: 2 }} />
        </div>
      ))}
    </div>
  )
}

// cols: độ rộng cột antd theo mốc màn hình, giống lưới thẻ thật để trang không nhảy khi tải xong
export function CardGridSkeleton({ count = 6, cols = { xs: 24, sm: 12, xl: 8 } }) {
  return (
    <Row gutter={[16, 16]} aria-busy="true" aria-label="Đang tải">
      {Array.from({ length: count }, (_, index) => (
        <Col key={index} {...cols}>
          <div className="dh-skeleton-card">
            <Skeleton.Node active style={{ width: '100%', height: 0, paddingBottom: '75%' }} />
            <Skeleton active title={{ width: '70%' }} paragraph={{ rows: 2 }} style={{ marginTop: 16 }} />
          </div>
        </Col>
      ))}
    </Row>
  )
}
