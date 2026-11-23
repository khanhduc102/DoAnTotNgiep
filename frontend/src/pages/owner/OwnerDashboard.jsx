import { Button, Progress } from 'antd'
import { ArrowRight, House, Inbox, Plus, Receipt, Wallet } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { INVOICE_PARTS } from '../../components/statistics/chartTheme'
import KpiCard from '../../components/statistics/KpiCard'
import MonthlyBarChart from '../../components/statistics/MonthlyBarChart'
import { ChartEmpty, ReportError, ReportSkeleton } from '../../components/statistics/ReportStatus'
import { moneyTooltipRows } from '../../components/statistics/tooltipRows'
import { useStatisticsReport } from '../../components/statistics/useStatisticsReport'
import CtaButton from '../../components/ui/CtaButton'
import Icon from '../../components/ui/Icon'
import PageHeader from '../../components/ui/PageHeader'
import SectionCard from '../../components/ui/SectionCard'
import { useAuth } from '../../context/AuthContext'
import { getOwnerStatistics } from '../../services/statisticsService'
import { formatMoney, formatMonth, formatNumber } from '../../utils/format'
import '../../components/rooms/rooms.css'
import '../../components/statistics/statistics.css'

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
      <div className="dh-stats">
        <div className="dh-kpi-grid">
          <KpiCard
            testId="kpi-revenue-month"
            icon={Wallet}
            title={`Doanh thu tháng ${formatMonth(range.to)}`}
            value={formatMoney(thisMonth.total)}
            description={`${formatNumber(thisMonth.invoiceCount)} hóa đơn đã thu`}
          />
          <KpiCard
            testId="kpi-debt"
            icon={Receipt}
            iconTone={debt.total > 0 ? 'unpaid' : 'default'}
            title="Công nợ hiện tại"
            value={formatMoney(debt.total)}
            description={`${formatNumber(debt.invoiceCount)} hóa đơn chưa thanh toán`}
            action={debt.invoiceCount > 0 && <Link to="/owner/invoices?tab=list&status=UNPAID">Xem hóa đơn chưa thu</Link>}
          />
          <KpiCard
            testId="kpi-occupancy"
            icon={House}
            title="Tỷ lệ lấp đầy"
            value={`${formatNumber(occupancy.rate)}%`}
            description={`${occupancy.rentedRooms}/${occupancy.totalRooms} phòng đang cho thuê`}
            action={occupancy.totalRooms > 0 && <Link to="/owner/rooms">Xem phòng trống, phòng đã thuê</Link>}
          >
            <Progress percent={occupancy.rate} showInfo={false} size="small" aria-label="Tỷ lệ lấp đầy" />
          </KpiCard>
          <KpiCard
            testId="kpi-pending-requests"
            icon={Inbox}
            iconTone={rentalRequests.PENDING > 0 ? 'pending' : 'default'}
            title="Yêu cầu thuê chờ duyệt"
            value={formatNumber(rentalRequests.PENDING)}
            description="Gửi trong 6 tháng gần nhất"
            action={rentalRequests.PENDING > 0 && <Link to="/owner/requests">Xem yêu cầu</Link>}
          />
        </div>
        <SectionCard title="Doanh thu 6 tháng gần nhất">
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
          <div className="dh-chart-footer" style={{ justifyContent: 'flex-end' }}>
            <Link to="/owner/statistics" className="dh-text-link">
              Xem thống kê chi tiết
              <Icon as={ArrowRight} size={18} />
            </Link>
          </div>
        </SectionCard>
      </div>
    )
  }

  return (
    <>
      <PageHeader
        title={`Xin chào, ${user.fullName}`}
        description="Tình hình kinh doanh các nhà trọ của bạn"
        actions={
          <>
            <Button icon={<Icon as={Receipt} size={18} />} onClick={() => navigate('/owner/invoices')}>
              Điện nước & hóa đơn
            </Button>
            <CtaButton icon={<Icon as={Plus} size={18} />} onClick={() => navigate('/owner/posts/new')}>
              Đăng tin cho thuê
            </CtaButton>
          </>
        }
      />
      {renderReport()}
    </>
  )
}
