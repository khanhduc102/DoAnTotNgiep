import { Button, Flex, Typography } from 'antd'
import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router'
import PageState from '../../components/common/PageState'
import ContractCard from '../../components/contracts/ContractCard'
import { listMyContracts } from '../../services/contractService'

const { Title, Text } = Typography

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
      <Flex vertical gap={12}>
        {result.contracts.map((contract) => (
          <ContractCard
            key={contract.id}
            contract={contract}
            perspective="owner"
            actions={
              <Button onClick={() => navigate(`/owner/invoices?tab=list&roomId=${contract.room.id}`)}>Xem hóa đơn</Button>
            }
          />
        ))}
      </Flex>
    )
  }

  return (
    <Flex vertical gap={12}>
      <div>
        <Title level={3} style={{ margin: 0 }}>
          Hợp đồng
        </Title>
        <Text type="secondary">Các hợp đồng thuê phòng của bạn, kèm số tiền người thuê còn nợ.</Text>
      </div>
      {renderContent()}
    </Flex>
  )
}
