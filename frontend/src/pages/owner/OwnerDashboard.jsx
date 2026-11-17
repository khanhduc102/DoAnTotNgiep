import { Button, Card, Col, Flex, Progress, Row, Typography } from 'antd'
import { Link, useNavigate } from 'react-router'
import { INVOICE_PARTS } from '../../components/statistics/chartTheme'
import KpiCard from '../../components/statistics/KpiCard'
import MonthlyBarChart from '../../components/statistics/MonthlyBarChart'
import { ChartEmpty, ReportError, ReportSkeleton } from '../../components/statistics/ReportStatus'
import { moneyTooltipRows } from '../../components/statistics/tooltipRows'
import { useStatisticsReport } from '../../components/statistics/useStatisticsReport'
import { useAuth } from '../../context/AuthContext'
import { getOwnerStatistics } from '../../services/statisticsService'
import { formatMoney, formatMonth, formatNumber } from '../../utils/format'

const { Title, Text } = Typography

const REVENUE_SERIES = [{ key: 'total', label: 'Doanh thu', color: INVOICE_PARTS[0].color }]
const revenueTooltipRows = moneyTooltipRows('Doanh thu')
const DEFAULT_RANGE = {}

// Trang tổng quan của chủ trọ: số liệu tháng hiện tại và doanh thu 6 tháng gần nhất (cùng API thống kê UC-09)
export default function OwnerDashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { result, reload } = useStatisticsReport(getOwnerStatistics, DEFAULT_RANGE)

  const renderReport = () => {
    if (!result) return <ReportSkeleton />
    if (result.error) return <ReportError error={result.error} onReset={reload} onRetry={reload} />
    const { range, revenue, debt, occupancy, rentalRequests } = result.data
    const thisMonth = revenue.monthly[revenue.monthly.length - 1]
    return (
      <Flex vertical gap={16}>
        <Row gutter={[16, 16]}>
          <Col xs={24} sm={12} xl={6}>
            <KpiCard
              testId="kpi-revenue-month"
              title={`Doanh thu tháng ${formatMonth(range.to)}`}
              value={formatMoney(thisMonth.total)}
              description={`${formatNumber(thisMonth.invoiceCount)} hóa đơn đã thu`}
            />
          </Col>
          <Col xs={24} sm={12} xl={6}>
            <KpiCard
              testId="kpi-debt"
              title="Công nợ hiện tại"
              value={formatMoney(debt.total)}
              description={`${formatNumber(debt.invoiceCount)} hóa đơn chưa thanh toán`}
              action={debt.invoiceCount > 0 && <Link to="/owner/invoices?tab=list&status=UNPAID">Xem hóa đơn chưa thu</Link>}
            />
          </Col>
          <Col xs={24} sm={12} xl={6}>
            <KpiCard
              testId="kpi-occupancy"
              title="Tỷ lệ lấp đầy"
              value={`${formatNumber(occupancy.rate)}%`}
              description={`${occupancy.rentedRooms}/${occupancy.totalRooms} phòng đang cho thuê`}
            >
              <Progress percent={occupancy.rate} showInfo={false} size="small" aria-label="Tỷ lệ lấp đầy" />
            </KpiCard>
          </Col>
          <Col xs={24} sm={12} xl={6}>
            <KpiCard
              testId="kpi-pending-requests"
              title="Yêu cầu thuê chờ duyệt"
              value={formatNumber(rentalRequests.PENDING)}
              description="Gửi trong 6 tháng gần nhất"
              action={rentalRequests.PENDING > 0 && <Link to="/owner/requests">Xem yêu cầu</Link>}
            />
          </Col>
        </Row>
        <Card title="Doanh thu 6 tháng gần nhất">
          {revenue.total > 0 ? (
            <MonthlyBarChart
              data={revenue.monthly}
              series={REVENUE_SERIES}
              tooltipRows={revenueTooltipRows}
              height={240}
              ariaLabel="Biểu đồ cột doanh thu 6 tháng gần nhất. Số liệu chi tiết ở trang Thống kê."
            />
          ) : (
            <ChartEmpty message="Chưa có hóa đơn đã thanh toán trong 6 tháng gần nhất" height={240} />
          )}
          {/* Liên kết đặt dưới biểu đồ (không để ở góc tiêu đề) để tiêu đề không bị cắt trên điện thoại */}
          <Flex justify="end" style={{ marginTop: 8 }}>
            <Link to="/owner/statistics">Xem thống kê chi tiết →</Link>
          </Flex>
        </Card>
      </Flex>
    )
  }

  return (
    <Flex vertical gap={16}>
      <Flex justify="space-between" align="center" gap={12} wrap>
        <div>
          <Title level={3} style={{ margin: 0 }}>
            Xin chào, {user.fullName}
          </Title>
          <Text type="secondary">Tình hình kinh doanh các nhà trọ của bạn</Text>
        </div>
        <Flex gap={8} wrap>
          <Button type="primary" onClick={() => navigate('/owner/posts/new')}>
            Đăng tin
          </Button>
          <Button onClick={() => navigate('/owner/invoices')}>Điện nước & hóa đơn</Button>
        </Flex>
      </Flex>
      {renderReport()}
    </Flex>
  )
}
