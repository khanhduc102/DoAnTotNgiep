import { Button } from 'antd'
import { ArrowRight, ClipboardCheck, FileSignature, Users, Wallet } from 'lucide-react'
import { useEffect, useState } from 'react'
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
import { listPostsForReview } from '../../services/adminPostService'
import { listReviewsForModeration } from '../../services/reviewService'
import { getAdminStatistics } from '../../services/statisticsService'
import { formatDate, formatMoney, formatMonth, formatNumber } from '../../utils/format'
import '../../components/rooms/rooms.css'
import '../../components/statistics/statistics.css'
import '../../components/ui/list.css'

const TRANSACTION_SERIES = [{ key: 'total', label: 'Giá trị giao dịch', color: INVOICE_PARTS[0].color }]
const transactionTooltipRows = moneyTooltipRows('Giá trị giao dịch')
const DEFAULT_RANGE = {}
// Số dòng mỗi danh sách trong khối "Cần làm"
const PEEK = 3

// Khối "Cần làm" của Admin: tin đang chờ duyệt (gửi sớm nhất trước) và bình luận mới nhất (API danh sách sẵn có,
// lấy vài dòng đầu). Lỗi tải thì ẩn khối, không chặn trang tổng quan.
function AdminTodo() {
  const [data, setData] = useState(null)

  useEffect(() => {
    let active = true
    Promise.all([listPostsForReview({ status: 'PENDING', limit: PEEK }), listReviewsForModeration({ limit: PEEK })])
      .then(([posts, reviews]) => active && setData({ posts, reviews }))
      .catch(() => active && setData({ error: true }))
    return () => {
      active = false
    }
  }, [])

  if (!data || data.error) return null
  const { posts, reviews } = data
  const pendingCount = posts.pagination.total

  return (
    <aside className="dh-todo" aria-labelledby="admin-todo-title">
      <h2 id="admin-todo-title" className="dh-block-title">
        Cần làm
      </h2>
      <section className="dh-todo__group" aria-label="Tin đăng đang chờ duyệt">
        <p className="dh-todo__label">Tin đăng đang chờ duyệt</p>
        {pendingCount > 0 ? (
          <>
            <ul className="dh-todo__list">
              {posts.items.map((post) => (
                <li key={post.id}>
                  <Link to={`/admin/posts/${post.id}`} className="dh-todo__link">
                    {post.title}
                  </Link>
                  <span className="dh-todo__date">
                    {post.owner.fullName} · gửi {formatDate(post.createdAt)}
                  </span>
                </li>
              ))}
            </ul>
            <Link to="/admin/posts" className="dh-arrow-link">
              Duyệt tin{pendingCount > PEEK ? ` (${formatNumber(pendingCount)})` : ''}
              <Icon as={ArrowRight} size={16} />
            </Link>
          </>
        ) : (
          <p className="dh-todo__note">Không có tin nào đang chờ duyệt.</p>
        )}
      </section>
      <section className="dh-todo__group" aria-label="Bình luận mới nhất">
        <p className="dh-todo__label">Bình luận mới nhất</p>
        {reviews.items.length > 0 ? (
          <>
            <ul className="dh-todo__list">
              {reviews.items.map((review) => (
                <li key={review.id}>
                  <span className="dh-todo__quote">“{review.content.length > 80 ? `${review.content.slice(0, 80)}…` : review.content}”</span>
                  <span className="dh-todo__date">
                    {review.author.fullName} · Phòng {review.room.code} · {formatDate(review.createdAt)}
                    {review.status === 'HIDDEN' ? ' · đã ẩn' : ''}
                  </span>
                </li>
              ))}
            </ul>
            <Link to="/admin/reviews" className="dh-arrow-link">
              Xem bình luận
              <Icon as={ArrowRight} size={16} />
            </Link>
          </>
        ) : (
          <p className="dh-todo__note">Chưa có bình luận nào.</p>
        )}
      </section>
    </aside>
  )
}

// Trang tổng quan của Admin: số liệu hệ thống hiện tại, tháng này, giá trị giao dịch 6 tháng gần nhất
// và khối "Cần làm" (tin chờ duyệt, bình luận mới nhất)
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
            action={posts.pending > 0 && <Link to="/admin/posts">Duyệt tin</Link>}
          />
          <KpiCard
            testId="kpi-contracts"
            icon={FileSignature}
            title="Hợp đồng đang hiệu lực"
            value={formatNumber(contracts.active)}
            description={`${contracts.terminated} hợp đồng đã kết thúc`}
          />
        </div>
        <div className="dh-overview">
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
          <AdminTodo />
        </div>
      </div>
    )
  }

  return (
    <>
      <PageHeader
        title={`Xin chào, ${user.fullName}`}
        description="Tin cần duyệt, bình luận mới và số liệu chung của DUCHOME."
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
