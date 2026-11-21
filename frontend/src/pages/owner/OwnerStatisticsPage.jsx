import { Progress, Spin } from 'antd'
import { House, Inbox, Receipt, Wallet } from 'lucide-react'
import BreakdownPieChart from '../../components/statistics/BreakdownPieChart'
import { INVOICE_PARTS } from '../../components/statistics/chartTheme'
import KpiCard from '../../components/statistics/KpiCard'
import MonthlyBarChart from '../../components/statistics/MonthlyBarChart'
import MonthRangePicker from '../../components/statistics/MonthRangePicker'
import { ChartEmpty, ReportError, ReportSkeleton } from '../../components/statistics/ReportStatus'
import StatisticsTable from '../../components/statistics/StatisticsTable'
import PageHeader from '../../components/ui/PageHeader'
import SectionCard from '../../components/ui/SectionCard'
import '../../components/statistics/statistics.css'
import { moneyTooltipRows } from '../../components/statistics/tooltipRows'
import { useMonthRangeParams, useStatisticsReport } from '../../components/statistics/useStatisticsReport'
import { getOwnerStatistics } from '../../services/statisticsService'
import { formatMoney, formatMonth, formatNumber } from '../../utils/format'

const REVENUE_SERIES = [{ key: 'total', label: 'Doanh thu', color: INVOICE_PARTS[0].color }]
const TABLE_COLUMNS = [
  { key: 'total', title: 'Doanh thu', format: formatMoney },
  { key: 'invoiceCount', title: 'Hóa đơn đã thu', format: formatNumber },
  ...INVOICE_PARTS.map((part) => ({ key: part.key, title: part.label, format: formatMoney })),
  { key: 'debt', title: 'Còn nợ (theo tháng hóa đơn)', format: formatMoney },
]

const revenueTooltipRows = moneyTooltipRows('Doanh thu')

const rangeText = (range) => (range.from === range.to ? `tháng ${formatMonth(range.from)}` : `${formatMonth(range.from)} – ${formatMonth(range.to)}`)

// UC-09 (OWNER): thống kê kinh doanh theo khoảng tháng — thẻ số, biểu đồ cột doanh thu, cơ cấu, bảng chi tiết
export default function OwnerStatisticsPage() {
  const [range, setRange] = useMonthRangeParams()
  const { result, loading, reload } = useStatisticsReport(getOwnerStatistics, range)
  const report = result?.data

  const renderReport = () => {
    if (!result) return <ReportSkeleton />
    if (result.error) return <ReportError error={result.error} onReset={() => setRange(null)} onRetry={reload} />
    const { revenue, debt, occupancy, rentalRequests } = report
    const hasRevenue = revenue.total > 0
    const rows = revenue.monthly.map((row, index) => ({ ...row, debt: debt.monthly[index].total }))
    return (
      <Spin spinning={loading}>
        <div className="dh-stats">
          <div className="dh-kpi-grid">
            <KpiCard
              testId="kpi-revenue"
              icon={Wallet}
              title="Doanh thu"
              value={formatMoney(revenue.total)}
              description={`${formatNumber(revenue.invoiceCount)} hóa đơn đã thu, ${rangeText(report.range)}`}
            />
            <KpiCard
              testId="kpi-debt"
              icon={Receipt}
              iconTone={debt.total > 0 ? 'unpaid' : 'default'}
              title="Công nợ hiện tại"
              value={formatMoney(debt.total)}
              description={`${formatNumber(debt.invoiceCount)} hóa đơn chưa thanh toán (tính đến hôm nay)`}
            />
            <KpiCard
              testId="kpi-occupancy"
              icon={House}
              title="Tỷ lệ lấp đầy"
              value={`${formatNumber(occupancy.rate)}%`}
              description={`${occupancy.rentedRooms}/${occupancy.totalRooms} phòng đang cho thuê`}
            >
              <Progress percent={occupancy.rate} showInfo={false} size="small" aria-label="Tỷ lệ lấp đầy" />
            </KpiCard>
            <KpiCard
              testId="kpi-requests"
              icon={Inbox}
              title="Yêu cầu thuê"
              value={formatNumber(rentalRequests.total)}
              description={`${rentalRequests.PENDING} chờ duyệt · ${rentalRequests.APPROVED} đã duyệt · ${rentalRequests.REJECTED} từ chối`}
            />
          </div>

          <div className="dh-stats__pair">
            <SectionCard title="Doanh thu theo tháng">
              {hasRevenue ? (
                <MonthlyBarChart
                  data={revenue.monthly}
                  series={REVENUE_SERIES}
                  tooltipRows={revenueTooltipRows}
                  ariaLabel={`Biểu đồ cột doanh thu theo tháng, ${rangeText(report.range)}. Số liệu chi tiết ở bảng bên dưới.`}
                />
              ) : (
                <ChartEmpty message="Chưa có hóa đơn đã thanh toán trong khoảng này" />
              )}
            </SectionCard>
            <SectionCard title="Cơ cấu doanh thu">
              {hasRevenue ? (
                <BreakdownPieChart
                  parts={INVOICE_PARTS.map((part) => ({ ...part, value: revenue.breakdown[part.key] }))}
                  ariaLabel="Biểu đồ cơ cấu doanh thu theo tiền phòng, điện, nước, phí khác"
                />
              ) : (
                <ChartEmpty message="Chưa có số liệu" />
              )}
            </SectionCard>
          </div>

          <SectionCard title="Chi tiết theo tháng">
            <StatisticsTable rows={rows} columns={TABLE_COLUMNS} />
            <p className="dh-footnote">
              Doanh thu tính theo ngày nhận tiền; công nợ tính theo tháng của hóa đơn chưa thanh toán.
            </p>
          </SectionCard>
        </div>
      </Spin>
    )
  }

  return (
    <>
      <PageHeader
        title="Thống kê kinh doanh"
        description="Doanh thu, công nợ và tình trạng phòng của các nhà trọ bạn quản lý"
        actions={<MonthRangePicker value={range} onChange={setRange} disabled={!result} />}
      />
      {renderReport()}
    </>
  )
}
