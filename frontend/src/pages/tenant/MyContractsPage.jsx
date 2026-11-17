import { Button, Flex, Tabs, Typography } from 'antd'
import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import PageState from '../../components/common/PageState'
import ContractCard from '../../components/contracts/ContractCard'
import TenantInvoiceList from '../../components/invoices/TenantInvoiceList'
import { listMyContracts } from '../../services/contractService'

const { Title, Text } = Typography

// UC-14: người thuê xem hợp đồng và hóa đơn theo tháng, biết khoản nào chưa trả.
// Tab đang mở lưu trên URL (?tab=invoices); ?contractId= ở tab Hợp đồng thì tô nổi hợp đồng đó.
export default function MyContractsPage() {
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const tab = searchParams.get('tab') === 'invoices' ? 'invoices' : 'contracts'
  const highlightId = Number(searchParams.get('contractId')) || null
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
          action={<Button onClick={() => navigate('/rooms')}>Tìm phòng</Button>}
        />
      )
    }
    return (
      <Flex vertical gap={12}>
        {result.contracts.map((contract) => (
          <ContractCard
            key={contract.id}
            contract={contract}
            perspective="tenant"
            highlighted={contract.id === highlightId}
            actions={
              <Button type="primary" onClick={() => setSearchParams({ tab: 'invoices', contractId: String(contract.id) })}>
                Xem hóa đơn
              </Button>
            }
          />
        ))}
      </Flex>
    )
  }

  return (
    <>
      <Title level={3} style={{ margin: 0 }}>
        Hợp đồng & hóa đơn
      </Title>
      <Text type="secondary">Xem lại hợp đồng thuê phòng và hóa đơn từng tháng, biết khoản nào chưa trả.</Text>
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
