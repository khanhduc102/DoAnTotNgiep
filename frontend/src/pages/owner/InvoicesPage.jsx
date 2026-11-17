import { App, Button, Card, Descriptions, Flex, Modal, Tabs, Typography } from 'antd'
import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import PageState from '../../components/common/PageState'
import StatusTag from '../../components/common/StatusTag'
import InvoiceDetail from '../../components/invoices/InvoiceDetail'
import InvoiceFormModal from '../../components/invoices/InvoiceFormModal'
import InvoiceList from '../../components/invoices/InvoiceList'
import { listActiveContracts } from '../../services/contractService'
import { getInvoice } from '../../services/invoiceService'
import { useCompactSize } from '../../hooks/useResponsive'
import { formatDay, formatMoney } from '../../utils/format'

const { Title, Text } = Typography

// Thẻ một hợp đồng đang hiệu lực: chỉ số và hóa đơn gần nhất, nút lập / xem / sửa hóa đơn
function ContractCard({ contract, onCreate, onView, onEdit, loadingInvoice }) {
  const { latestReading: reading, latestInvoice: invoice, property } = contract
  const actionSize = useCompactSize()
  return (
    <Card
      size="small"
      data-contract-id={contract.id}
      title={`${contract.code} — Phòng ${contract.room.code} · ${property.name}`}
      extra={
        <Button type="primary" onClick={() => onCreate(contract)}>
          Lập hóa đơn
        </Button>
      }
    >
      <Descriptions
        size="small"
        column={{ xs: 1, md: 2 }}
        items={[
          { key: 'tenant', label: 'Người thuê', children: `${contract.tenant.fullName} (${contract.tenant.phone})` },
          { key: 'term', label: 'Thời hạn', children: `${formatDay(contract.startDate)} → ${formatDay(contract.endDate)}` },
          { key: 'price', label: 'Giá thuê', children: `${formatMoney(contract.price)}/tháng` },
          {
            key: 'unit',
            label: 'Đơn giá',
            children: `Điện ${formatMoney(property.electricPrice)}/kWh · Nước ${formatMoney(property.waterPrice)}/m³ · Phí ${formatMoney(property.serviceFeeTotal)}`,
          },
          {
            key: 'reading',
            label: 'Chỉ số gần nhất',
            children: reading
              ? `Tháng ${reading.month}/${reading.year}: điện ${reading.electricNew}, nước ${reading.waterNew}`
              : 'Chưa có (tháng đầu cần nhập chỉ số lúc bàn giao)',
          },
          {
            key: 'invoice',
            label: 'Hóa đơn gần nhất',
            children: invoice ? (
              <Flex gap={8} align="center" wrap>
                <Text>
                  Tháng {invoice.month}/{invoice.year} · <Text strong>{formatMoney(invoice.totalAmount)}</Text>
                </Text>
                <StatusTag type="invoice" status={invoice.status} />
                <Button size={actionSize} loading={loadingInvoice === `view-${invoice.id}`} onClick={() => onView(invoice)}>
                  Xem
                </Button>
                {invoice.status === 'UNPAID' && (
                  <Button size={actionSize} loading={loadingInvoice === `edit-${invoice.id}`} onClick={() => onEdit(contract, invoice)}>
                    Sửa
                  </Button>
                )}
              </Flex>
            ) : (
              'Chưa có'
            ),
          },
        ]}
      />
    </Card>
  )
}

// UC-05: chủ trọ nhập chỉ số điện nước hằng tháng và lập hóa đơn cho từng hợp đồng đang hiệu lực.
// UC-06: tab "Danh sách hóa đơn" để lọc và ghi nhận thanh toán. Tab đang mở lưu trên URL (?tab=list).
export default function InvoicesPage() {
  const { message } = App.useApp()
  const navigate = useNavigate()
  const [searchParams, setSearchParams] = useSearchParams()
  const tab = searchParams.get('tab') === 'list' ? 'list' : 'create'
  const [reloadKey, setReloadKey] = useState(0)
  const [result, setResult] = useState(null)
  // { type: 'create' | 'edit' | 'detail', contract?, invoice? }
  const [dialog, setDialog] = useState(null)
  const [loadingInvoice, setLoadingInvoice] = useState(null)

  useEffect(() => {
    let active = true
    listActiveContracts()
      .then((contracts) => active && setResult({ key: reloadKey, contracts }))
      .catch((err) => active && setResult({ key: reloadKey, error: err.message }))
    return () => {
      active = false
    }
  }, [reloadKey])

  const reload = () => setReloadKey((key) => key + 1)

  // Tải chi tiết hóa đơn rồi mở hộp thoại xem hoặc sửa
  const openInvoice = async (type, invoiceSummary, contract) => {
    setLoadingInvoice(`${type === 'detail' ? 'view' : 'edit'}-${invoiceSummary.id}`)
    try {
      const invoice = await getInvoice(invoiceSummary.id)
      setDialog({ type, invoice, contract })
    } catch (err) {
      message.error(err.message)
    } finally {
      setLoadingInvoice(null)
    }
  }

  const handleSaved = (invoice) => {
    reload()
    setDialog({ type: 'detail', invoice })
  }

  const renderContent = () => {
    if (!result) return <PageState status="loading" />
    if (result.error) return <PageState status="error" message={result.error} onRetry={reload} />
    if (result.contracts.length === 0) {
      return (
        <PageState
          status="empty"
          message="Chưa có hợp đồng nào đang hiệu lực. Hợp đồng được tạo khi bạn duyệt yêu cầu thuê."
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
            loadingInvoice={loadingInvoice}
            onCreate={(item) => setDialog({ type: 'create', contract: item })}
            onView={(invoice) => openInvoice('detail', invoice)}
            onEdit={(item, invoice) => openInvoice('edit', invoice, item)}
          />
        ))}
      </Flex>
    )
  }

  return (
    <>
      <Title level={3} style={{ margin: 0 }}>
        Điện nước & hóa đơn
      </Title>
      <Text type="secondary">
        Mỗi tháng nhập chỉ số điện nước mới cho từng hợp đồng; hệ thống tính tiền phòng, điện, nước, phí dịch vụ và lập hóa
        đơn.
      </Text>
      <Tabs
        activeKey={tab}
        onChange={(key) => {
          setSearchParams(key === 'list' ? { tab: 'list' } : {})
          // Quay lại tab lập hóa đơn thì tải lại để thấy hóa đơn vừa ghi nhận thanh toán
          if (key === 'create') reload()
        }}
        items={[
          { key: 'create', label: 'Lập hóa đơn', children: renderContent() },
          { key: 'list', label: 'Danh sách hóa đơn', children: <InvoiceList /> },
        ]}
      />

      {(dialog?.type === 'create' || dialog?.type === 'edit') && (
        <InvoiceFormModal
          contract={dialog.contract}
          invoice={dialog.type === 'edit' ? dialog.invoice : null}
          onClose={() => setDialog(null)}
          onSaved={handleSaved}
        />
      )}
      {dialog?.type === 'detail' && (
        <Modal
          open
          title={`Hóa đơn tháng ${dialog.invoice.month}/${dialog.invoice.year}`}
          footer={null}
          onCancel={() => setDialog(null)}
          width={620}
        >
          <InvoiceDetail invoice={dialog.invoice} />
        </Modal>
      )}
    </>
  )
}
