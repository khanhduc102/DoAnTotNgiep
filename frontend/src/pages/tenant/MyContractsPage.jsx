import { Button, Tabs } from 'antd'
import { LogOut, Receipt, Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import PageState from '../../components/common/PageState'
import ContractCard from '../../components/contracts/ContractCard'
import TerminateContractModal from '../../components/contracts/TerminateContractModal'
import TenantInvoiceList from '../../components/invoices/TenantInvoiceList'
import Icon from '../../components/ui/Icon'
import PageHeader from '../../components/ui/PageHeader'
import { listMyContracts } from '../../services/contractService'
import '../../components/ui/list.css'

// UC-14: người thuê xem hợp đồng và hóa đơn theo tháng, biết khoản nào chưa trả.
// Tab đang mở lưu trên URL (?tab=invoices); ?contractId= ở tab Hợp đồng thì tô nổi hợp đồng đó.
export default function MyContractsPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const tab = searchParams.get('tab') === 'invoices' ? 'invoices' : 'contracts'
  const highlightId = Number(searchParams.get('contractId')) || null
  const [reloadKey, setReloadKey] = useState(0)
  const [result, setResult] = useState(null)
  // Hợp đồng đang mở hộp thoại kết thúc (UC-18)
  const [terminating, setTerminating] = useState(null)

  useEffect(() => {
    let active = true
    listMyContracts()
      .then((contracts) => active && setResult({ key: reloadKey, contracts }))
      .catch((err) => active && setResult({ key: reloadKey, error: err.message }))
    return () => {
      active = false
    }
  }, [reloadKey])

  // Mở từ "Xem hợp đồng" (trang yêu cầu thuê): cuộn tới hợp đồng được chọn
  useEffect(() => {
    if (tab === 'contracts' && highlightId && result?.contracts) {
      document.querySelector(`[data-contract-id="${highlightId}"]`)?.scrollIntoView({ block: 'center' })
    }
  }, [tab, highlightId, result])

  const renderContracts = () => {
    if (!result) return <PageState status="loading" />
    if (result.error) return <PageState status="error" message={result.error} onRetry={() => setReloadKey((k) => k + 1)} />
    if (result.contracts.length === 0) {
      return (
        <PageState
          status="empty"
          message="Bạn chưa có hợp đồng nào. Hợp đồng được tạo khi chủ trọ duyệt yêu cầu thuê của bạn."
          action={
            <Button type="primary" icon={<Icon as={Search} size={18} />} onClick={() => navigate('/rooms')}>
              Tìm phòng
            </Button>
          }
        />
      )
    }
    return (
      <div className="dh-list">
        {result.contracts.map((contract) => (
          <ContractCard
            key={contract.id}
            contract={contract}
            perspective="tenant"
            highlighted={contract.id === highlightId}
            actions={
              <>
                {contract.status === 'ACTIVE' && (
                  <Button danger icon={<Icon as={LogOut} size={16} />} onClick={() => setTerminating(contract)}>
                    Trả phòng
                  </Button>
                )}
                <Button
                  type="primary"
                  icon={<Icon as={Receipt} size={16} />}
                  onClick={() => setSearchParams({ tab: 'invoices', contractId: String(contract.id) })}
                >
                  Xem hóa đơn
                </Button>
              </>
            }
          />
        ))}
      </div>
    )
  }

  return (
    <>
      <PageHeader title="Hợp đồng & hóa đơn" description="Hợp đồng thuê phòng và hóa đơn từng tháng, khoản nào chưa trả hiện ngay đầu danh sách." />
      {terminating && (
        <TerminateContractModal
          contract={terminating}
          perspective="tenant"
          onClose={() => setTerminating(null)}
          onDone={() => {
            setTerminating(null)
            setReloadKey((k) => k + 1)
          }}
        />
      )}
      <Tabs
        activeKey={tab}
        onChange={(key) => setSearchParams(key === 'invoices' ? { tab: 'invoices' } : {})}
        items={[
          { key: 'contracts', label: 'Hợp đồng', children: renderContracts() },
          { key: 'invoices', label: 'Hóa đơn', children: <TenantInvoiceList contracts={result?.contracts ?? []} /> },
        ]}
      />
    </>
  )
}
