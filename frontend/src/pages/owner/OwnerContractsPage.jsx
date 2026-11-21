import { Button } from 'antd'
import { Receipt } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import PageState from '../../components/common/PageState'
import ContractCard from '../../components/contracts/ContractCard'
import Icon from '../../components/ui/Icon'
import PageHeader from '../../components/ui/PageHeader'
import { listMyContracts } from '../../services/contractService'
import '../../components/ui/list.css'

// Chủ trọ xem các hợp đồng của phòng mình (UC-14 phía chủ trọ): người thuê, thời hạn, giá, tiền còn nợ.
// "Xem hóa đơn" mở danh sách hóa đơn (UC-06) lọc theo phòng của hợp đồng.
export default function OwnerContractsPage() {
  const navigate = useNavigate()
  const [reloadKey, setReloadKey] = useState(0)
  const [result, setResult] = useState(null)

  useEffect(() => {
    let active = true
    listMyContracts()
      .then((contracts) => active && setResult({ key: reloadKey, contracts }))
      .catch((err) => active && setResult({ key: reloadKey, error: err.message }))
    return () => {
      active = false
    }
  }, [reloadKey])

  const renderContent = () => {
    if (!result) return <PageState status="loading" />
    if (result.error) return <PageState status="error" message={result.error} onRetry={() => setReloadKey((k) => k + 1)} />
    if (result.contracts.length === 0) {
      return (
        <PageState
          status="empty"
          message="Chưa có hợp đồng nào. Hợp đồng được tạo khi bạn duyệt yêu cầu thuê."
          action={<Button onClick={() => navigate('/owner/requests')}>Xem yêu cầu thuê</Button>}
        />
      )
    }
    return (
      <div className="dh-list">
        {result.contracts.map((contract) => (
          <ContractCard
            key={contract.id}
            contract={contract}
            perspective="owner"
            actions={
              <Button icon={<Icon as={Receipt} size={16} />} onClick={() => navigate(`/owner/invoices?tab=list&roomId=${contract.room.id}`)}>
                Xem hóa đơn
              </Button>
            }
          />
        ))}
      </div>
    )
  }

  return (
    <>
      <PageHeader title="Hợp đồng" description="Các hợp đồng thuê phòng của bạn, kèm số tiền người thuê còn nợ." />
      {renderContent()}
    </>
  )
}
