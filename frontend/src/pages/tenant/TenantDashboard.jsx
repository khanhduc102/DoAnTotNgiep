import { FileText, Receipt, Search, Send } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import PageState from '../../components/common/PageState'
import KpiCard from '../../components/statistics/KpiCard'
import { ReportSkeleton } from '../../components/statistics/ReportStatus'
import CtaButton from '../../components/ui/CtaButton'
import Icon from '../../components/ui/Icon'
import PageHeader from '../../components/ui/PageHeader'
import { useAuth } from '../../context/AuthContext'
import { listMyContracts } from '../../services/contractService'
import { listMyInvoices } from '../../services/invoiceService'
import { listMyRequests } from '../../services/rentalRequestService'
import { formatMoney, formatNumber } from '../../utils/format'
import '../../components/statistics/statistics.css'

// Trang tổng quan của người thuê: yêu cầu đang chờ, hợp đồng hiệu lực, tổng nợ (dùng các API UC-13, UC-14 sẵn có)
export default function TenantDashboard() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [reloadKey, setReloadKey] = useState(0)
  const [result, setResult] = useState(null)

  useEffect(() => {
    let active = true
    Promise.all([
      listMyRequests(new URLSearchParams({ status: 'PENDING', limit: '1' })),
      listMyContracts(),
      listMyInvoices(new URLSearchParams({ status: 'UNPAID', limit: '1' })),
    ])
      .then(([requests, contracts, invoices]) => {
        if (!active) return
        setResult({
          key: reloadKey,
          pendingRequests: requests.pagination.total,
          activeContracts: contracts.filter((contract) => contract.status === 'ACTIVE').length,
          unpaidAmount: invoices.summary.unpaidAmount,
          unpaidCount: invoices.summary.unpaidCount,
        })
      })
      .catch((error) => active && setResult({ key: reloadKey, error }))
    return () => {
      active = false
    }
  }, [reloadKey])

  const renderSummary = () => {
    if (!result || result.key !== reloadKey) return <ReportSkeleton cards={3} />
    if (result.error) return <PageState status="error" message={result.error.message} onRetry={() => setReloadKey((key) => key + 1)} />
    return (
      <div className="dh-kpi-grid" data-count={3}>
        <KpiCard
          testId="kpi-pending-requests"
          icon={Send}
          iconTone={result.pendingRequests > 0 ? 'pending' : 'default'}
          title="Yêu cầu thuê đang chờ"
          value={formatNumber(result.pendingRequests)}
          description="Chờ chủ trọ phản hồi"
          action={<Link to="/tenant/requests">Xem yêu cầu của tôi</Link>}
        />
        <KpiCard
          testId="kpi-active-contracts"
          icon={FileText}
          title="Hợp đồng đang hiệu lực"
          value={formatNumber(result.activeContracts)}
          action={<Link to="/tenant/contracts">Xem hợp đồng</Link>}
        />
        <KpiCard
          testId="kpi-unpaid"
          icon={Receipt}
          iconTone={result.unpaidCount > 0 ? 'unpaid' : 'default'}
          title="Tổng tiền còn nợ"
          value={formatMoney(result.unpaidAmount)}
          description={`${formatNumber(result.unpaidCount)} hóa đơn chưa thanh toán`}
          action={result.unpaidCount > 0 && <Link to="/tenant/contracts?tab=invoices">Xem hóa đơn</Link>}
        />
      </div>
    )
  }

  return (
    <>
      <PageHeader
        title={`Xin chào, ${user.fullName}`}
        description="Theo dõi yêu cầu thuê, hợp đồng và hóa đơn của bạn"
        actions={
          <CtaButton icon={<Icon as={Search} size={18} />} onClick={() => navigate('/rooms')}>
            Tìm phòng
          </CtaButton>
        }
      />
      {renderSummary()}
    </>
  )
}
