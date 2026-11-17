import { Card, Col, Flex, Row, Spin, Typography } from 'antd'
import { Link } from 'react-router'
import BreakdownPieChart from '../../components/statistics/BreakdownPieChart'
import { INVOICE_PARTS, ROLE_SERIES } from '../../components/statistics/chartTheme'
import KpiCard from '../../components/statistics/KpiCard'
import MonthlyBarChart from '../../components/statistics/MonthlyBarChart'
import MonthRangePicker from '../../components/statistics/MonthRangePicker'
import { ChartEmpty, ReportError, ReportSkeleton } from '../../components/statistics/ReportStatus'
import StatisticsTable from '../../components/statistics/StatisticsTable'
import { moneyTooltipRows, newUserTooltipRows } from '../../components/statistics/tooltipRows'
import { useMonthRangeParams, useStatisticsReport } from '../../components/statistics/useStatisticsReport'
import { getAdminStatistics } from '../../services/statisticsService'
import { formatMoney, formatMonth, formatNumber } from '../../utils/format'

const { Title, Text } = Typography

const TRANSACTION_SERIES = [{ key: 'total', label: 'Giá trị giao dịch', color: INVOICE_PARTS[0].color }]
const transactionTooltipRows = moneyTooltipRows('Giá trị giao dịch')
const TABLE_COLUMNS = [
  { key: 'total', title: 'Giá trị giao dịch', format: formatMoney },
  { key: 'invoiceCount', title: 'Hóa đơn đã thanh toán', format: formatNumber },
  ...INVOICE_PARTS.map((part) => ({ key: part.key, title: part.label, format: formatMoney })),
  { key: 'newUsers', title: 'Tài khoản mới', format: formatNumber },
  ...ROLE_SERIES.map((role) => ({ key: `new${role.key}`, title: role.label, format: formatNumber })),
]

const rangeText = (range) => (range.from === range.to ? `tháng ${formatMonth(range.from)}` : `${formatMonth(range.from)} – ${formatMonth(range.to)}`)

// UC-09 (ADMIN): số liệu toàn hệ thống. Nền tảng không thu hoa hồng nên tiền hóa đơn là
// "tổng giá trị giao dịch" giữa chủ trọ và người thuê, không phải doanh thu của nền tảng.
export default function AdminStatisticsPage() {
  const [range, setRange] = useMonthRangeParams()
  const { result, loading, reload } = useStatisticsReport(getAdminStatistics, range)
  const report = result?.data

  const renderReport = () => {
    if (!result) return <ReportSkeleton />
    if (result.error) return <ReportError error={result.error} onReset={() => setRange(null)} onRetry={reload} />
    const { users, posts, transactionValue, contracts } = report
    const hasTransactions = transactionValue.total > 0
    const hasNewUsers = users.newByMonth.some((row) => row.total > 0)
    const rows = transactionValue.monthly.map((row, index) => {
      const signups = users.newByMonth[index]
      return { ...row, newUsers: signups.total, ...Object.fromEntries(ROLE_SERIES.map((role) => [`new${role.key}`, signups[role.key]])) }
    })
    return (
      <Spin spinning={loading}>
        <Flex vertical gap={16}>
          <Row gutter={[16, 16]}>
            <Col xs={24} sm={12} xl={6}>
              <KpiCard
                testId="kpi-transactions"
                title="Tổng giá trị giao dịch"
                value={formatMoney(transactionValue.total)}
                description={`${formatNumber(transactionValue.invoiceCount)} hóa đơn đã thanh toán, ${rangeText(report.range)}. Tiền người thuê trả chủ trọ, không phải doanh thu nền tảng.`}
              />
            </Col>
            <Col xs={24} sm={12} xl={6}>
              <KpiCard
                testId="kpi-users"
                title="Người dùng"
                value={formatNumber(users.total)}
                description={`${users.byRole.TENANT} người thuê · ${users.byRole.OWNER} chủ trọ · ${users.byRole.ADMIN} quản trị · ${users.byStatus.LOCKED} bị khóa`}
              />
            </Col>
            <Col xs={24} sm={12} xl={6}>
              <KpiCard
                testId="kpi-posts"
                title="Tin đăng chờ duyệt"
                value={formatNumber(posts.pending)}
                description={`Trên ${posts.total} tin · ${posts.byStatus.APPROVED} đã duyệt · ${posts.byStatus.REJECTED} từ chối`}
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

          <Row gutter={[16, 16]}>
            <Col xs={24} lg={16}>
              <Card title="Giá trị giao dịch theo tháng" style={{ height: '100%' }}>
                {hasTransactions ? (
                  <MonthlyBarChart
                    data={transactionValue.monthly}
                    series={TRANSACTION_SERIES}
                    tooltipRows={transactionTooltipRows}
                    ariaLabel={`Biểu đồ cột tổng giá trị giao dịch theo tháng, ${rangeText(report.range)}. Số liệu chi tiết ở bảng bên dưới.`}
                  />
                ) : (
                  <ChartEmpty message="Chưa có hóa đơn đã thanh toán trong khoảng này" />
                )}
              </Card>
            </Col>
            <Col xs={24} lg={8}>
              <Card title="Cơ cấu giao dịch" style={{ height: '100%' }}>
                {hasTransactions ? (
                  <BreakdownPieChart
                    parts={INVOICE_PARTS.map((part) => ({ ...part, value: transactionValue.breakdown[part.key] }))}
                    ariaLabel="Biểu đồ cơ cấu giá trị giao dịch theo tiền phòng, điện, nước, phí khác"
                  />
                ) : (
                  <ChartEmpty message="Chưa có số liệu" />
                )}
              </Card>
            </Col>
          </Row>

          <Card title="Tài khoản mới theo tháng">
            {hasNewUsers ? (
              <MonthlyBarChart
                data={users.newByMonth}
                series={ROLE_SERIES}
                tooltipRows={newUserTooltipRows}
                axisFormatter={formatNumber}
                height={260}
                ariaLabel={`Biểu đồ cột chồng số tài khoản mới theo vai trò, ${rangeText(report.range)}. Số liệu chi tiết ở bảng bên dưới.`}
              />
            ) : (
              <ChartEmpty message="Không có tài khoản mới trong khoảng này" height={260} />
            )}
          </Card>

          <Card title="Chi tiết theo tháng">
            <StatisticsTable rows={rows} columns={TABLE_COLUMNS} />
            <Text type="secondary" style={{ display: 'block', marginTop: 8, fontSize: 13 }}>
              Giá trị giao dịch tính theo ngày thanh toán hóa đơn; tài khoản mới tính theo ngày đăng ký (giờ Việt Nam).
            </Text>
          </Card>
        </Flex>
      </Spin>
    )
  }

  return (
    <Flex vertical gap={16}>
      <Flex justify="space-between" align="center" gap={12} wrap>
        <div>
          <Title level={3} style={{ margin: 0 }}>
            Thống kê hệ thống
          </Title>
          <Text type="secondary">Người dùng, tin đăng, hợp đồng và tổng giá trị giao dịch trên DUCHOME</Text>
        </div>
        <MonthRangePicker value={range} onChange={setRange} disabled={!result} />
      </Flex>
      {renderReport()}
    </Flex>
  )
}
