import { Button, Card, Col, Flex, Row, Typography } from 'antd'
import { Link, useNavigate } from 'react-router'
import { INVOICE_PARTS } from '../../components/statistics/chartTheme'
import KpiCard from '../../components/statistics/KpiCard'
import MonthlyBarChart from '../../components/statistics/MonthlyBarChart'
import { ChartEmpty, ReportError, ReportSkeleton } from '../../components/statistics/ReportStatus'
import { moneyTooltipRows } from '../../components/statistics/tooltipRows'
import { useStatisticsReport } from '../../components/statistics/useStatisticsReport'
import { useAuth } from '../../context/AuthContext'
import { getAdminStatistics } from '../../services/statisticsService'
import { formatMoney, formatMonth, formatNumber } from '../../utils/format'

const { Title, Text } = Typography

const TRANSACTION_SERIES = [{ key: 'total', label: 'Giá trị giao dịch', color: INVOICE_PARTS[0].color }]
const transactionTooltipRows = moneyTooltipRows('Giá trị giao dịch')
const DEFAULT_RANGE = {}

// Trang tổng quan của Admin: số liệu hệ thống hiện tại, tháng này và giá trị giao dịch 6 tháng gần nhất
export default function AdminDashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const { result, reload } = useStatisticsReport(getAdminStatistics, DEFAULT_RANGE)

  const renderReport = () => {
    if (!result) return <ReportSkeleton />
    if (result.error) return <ReportError error={result.error} onReset={reload} onRetry={reload} />
    const { range, users, posts, transactionValue, contracts } = result.data
    const thisMonth = transactionValue.monthly[transactionValue.monthly.length - 1]
    const newThisMonth = users.newByMonth[users.newByMonth.length - 1].total
    return (
      <Flex vertical gap={16}>
        <Row gutter={[16, 16]}>
          <Col xs={24} sm={12} xl={6}>
            <KpiCard
              testId="kpi-transactions-month"
              title={`Giá trị giao dịch tháng ${formatMonth(range.to)}`}
              value={formatMoney(thisMonth.total)}
              description={`${formatNumber(thisMonth.invoiceCount)} hóa đơn đã thanh toán`}
            />
          </Col>
          <Col xs={24} sm={12} xl={6}>
            <KpiCard
              testId="kpi-users"
              title="Người dùng"
              value={formatNumber(users.total)}
              description={`${newThisMonth} tài khoản mới tháng này · ${users.byStatus.LOCKED} bị khóa`}
              action={<Link to="/admin/users">Quản lý tài khoản</Link>}
            />
          </Col>
          <Col xs={24} sm={12} xl={6}>
            <KpiCard
              testId="kpi-posts"
              title="Tin đăng chờ duyệt"
              value={formatNumber(posts.pending)}
              description={`Trên ${posts.total} tin đăng`}
              action={posts.pending > 0 && <Link to="/admin/posts">Đi tới duyệt tin</Link>}
            />
          </Col>
          <Col xs={24} sm={12} xl={6}>
            <KpiCard
              testId="kpi-contracts"
              title="Hợp đồng đang hiệu lực"
              value={formatNumber(contracts.active)}
              description={`${contracts.terminated} hợp đồng đã kết thúc`}
            />
          </Col>
        </Row>
        <Card title="Giá trị giao dịch 6 tháng gần nhất">
          {transactionValue.total > 0 ? (
            <MonthlyBarChart
              data={transactionValue.monthly}
              series={TRANSACTION_SERIES}
              tooltipRows={transactionTooltipRows}
              height={240}
              ariaLabel="Biểu đồ cột tổng giá trị giao dịch 6 tháng gần nhất. Số liệu chi tiết ở trang Thống kê."
            />
          ) : (
            <ChartEmpty message="Chưa có hóa đơn đã thanh toán trong 6 tháng gần nhất" height={240} />
          )}
          {/* Liên kết đặt dưới biểu đồ (không để ở góc tiêu đề) để tiêu đề không bị cắt trên điện thoại */}
          <Flex justify="space-between" align="baseline" gap={8} wrap style={{ marginTop: 8 }}>
            <Text type="secondary" style={{ fontSize: 13, flex: '1 1 260px' }}>
              Tiền người thuê trả chủ trọ qua hóa đơn; nền tảng không thu hoa hồng nên đây không phải doanh thu của DUCHOME.
            </Text>
            <Link to="/admin/statistics">Xem thống kê chi tiết →</Link>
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
          <Text type="secondary">Tổng quan hoạt động của DUCHOME</Text>
        </div>
        <Button type="primary" onClick={() => navigate('/admin/posts')}>
          Duyệt tin đăng
        </Button>
      </Flex>
      {renderReport()}
    </Flex>
  )
}
