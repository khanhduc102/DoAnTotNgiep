import { Button } from 'antd'
import { ArrowRight, ClipboardCheck, FileSignature, Users, Wallet } from 'lucide-react'
import { Link, useNavigate } from 'react-router'
import { INVOICE_PARTS } from '../../components/statistics/chartTheme'
import KpiCard from '../../components/statistics/KpiCard'
import MonthlyBarChart from '../../components/statistics/MonthlyBarChart'
import { ChartEmpty, ReportError, ReportSkeleton } from '../../components/statistics/ReportStatus'
import { moneyTooltipRows } from '../../components/statistics/tooltipRows'
import { useStatisticsReport } from '../../components/statistics/useStatisticsReport'
import Icon from '../../components/ui/Icon'
import PageHeader from '../../components/ui/PageHeader'
import SectionCard from '../../components/ui/SectionCard'
import { useAuth } from '../../context/AuthContext'
import { getAdminStatistics } from '../../services/statisticsService'
import { formatMoney, formatMonth, formatNumber } from '../../utils/format'
import '../../components/rooms/rooms.css'
import '../../components/statistics/statistics.css'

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
      <div className="dh-stats">
        <div className="dh-kpi-grid">
          <KpiCard
            testId="kpi-transactions-month"
            icon={Wallet}
            title={`Giá trị giao dịch tháng ${formatMonth(range.to)}`}
            value={formatMoney(thisMonth.total)}
            description={`${formatNumber(thisMonth.invoiceCount)} hóa đơn đã thanh toán`}
          />
          <KpiCard
            testId="kpi-users"
            icon={Users}
            title="Người dùng"
            value={formatNumber(users.total)}
            description={`${newThisMonth} tài khoản mới tháng này · ${users.byStatus.LOCKED} bị khóa`}
            action={<Link to="/admin/users">Quản lý tài khoản</Link>}
          />
          <KpiCard
            testId="kpi-posts"
            icon={ClipboardCheck}
            iconTone={posts.pending > 0 ? 'pending' : 'default'}
            title="Tin đăng chờ duyệt"
            value={formatNumber(posts.pending)}
            description={`Trên ${posts.total} tin đăng`}
            action={posts.pending > 0 && <Link to="/admin/posts">Đi tới duyệt tin</Link>}
          />
          <KpiCard
            testId="kpi-contracts"
            icon={FileSignature}
            title="Hợp đồng đang hiệu lực"
            value={formatNumber(contracts.active)}
            description={`${contracts.terminated} hợp đồng đã kết thúc`}
          />
        </div>
        <SectionCard title="Giá trị giao dịch 6 tháng gần nhất">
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
          <div className="dh-chart-footer">
            <p className="dh-footnote">
              Tiền người thuê trả chủ trọ qua hóa đơn; nền tảng không thu hoa hồng nên đây không phải doanh thu của DUCHOME.
            </p>
            <Link to="/admin/statistics" className="dh-text-link">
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
        description="Tổng quan hoạt động của DUCHOME"
        actions={
          <Button type="primary" icon={<Icon as={ClipboardCheck} size={18} />} onClick={() => navigate('/admin/posts')}>
            Duyệt tin đăng
          </Button>
        }
      />
      {renderReport()}
    </>
  )
}
