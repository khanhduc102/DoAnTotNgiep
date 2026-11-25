import { App, Button, Modal, Tabs } from 'antd'
import { Eye, FilePlus2, FileText, Pencil, Phone } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import PageState from '../../components/common/PageState'
import StatusTag from '../../components/common/StatusTag'
import InvoiceDetail from '../../components/invoices/InvoiceDetail'
import InvoiceFormModal from '../../components/invoices/InvoiceFormModal'
import InvoiceList from '../../components/invoices/InvoiceList'
import Icon from '../../components/ui/Icon'
import ItemCard from '../../components/ui/ItemCard'
import MoneyText from '../../components/ui/MoneyText'
import PageHeader from '../../components/ui/PageHeader'
import { listActiveContracts } from '../../services/contractService'
import { getInvoice } from '../../services/invoiceService'
import { useCompactSize } from '../../hooks/useResponsive'
import { formatDay, formatMoney, formatNumber } from '../../utils/format'
import { invoiceMonthRange } from '../../utils/invoiceMonths'
import '../../components/ui/list.css'

// Thẻ một hợp đồng đang hiệu lực: phòng và người thuê; dải ba con số (giá thuê, hóa đơn gần nhất,
// chỉ số điện nước gần nhất: dài nhất nên đứng cuối, điện thoại chiếm cả hàng); đơn giá một dòng nhỏ; nút lập / xem / sửa hóa đơn
// (nút lập bị khóa kèm lý do khi không còn tháng nào lập được)
function ContractCard({ contract, onCreate, onView, onEdit, loadingInvoice }) {
  const { latestReading: reading, latestInvoice: invoice, property } = contract
  const actionSize = useCompactSize()
  // Hợp đồng chưa bắt đầu hoặc tháng này đã lập: khóa nút và nói lý do
  const blockedReason = invoiceMonthRange(contract).reason
  return (
    <ItemCard
      data-contract-id={contract.id}
      title={`Phòng ${contract.room.code} — ${property.name}`}
      actions={
        <>
          {invoice && (
            <Button size={actionSize} icon={<Icon as={Eye} size={16} />} loading={loadingInvoice === `view-${invoice.id}`} onClick={() => onView(invoice)}>
              Xem hóa đơn
            </Button>
          )}
          {invoice?.status === 'UNPAID' && (
            <Button
              size={actionSize}
              icon={<Icon as={Pencil} size={16} />}
              loading={loadingInvoice === `edit-${invoice.id}`}
              onClick={() => onEdit(contract, invoice)}
            >
              Sửa hóa đơn
            </Button>
          )}
          {blockedReason && <span className="dh-item__actions-label">{blockedReason}</span>}
          <Button type="primary" icon={<Icon as={FilePlus2} size={16} />} disabled={Boolean(blockedReason)} onClick={() => onCreate(contract)}>
            Lập hóa đơn
          </Button>
        </>
      }
    >
      <p className="dh-party">
        <span className="dh-party__who">
          Người thuê <strong>{contract.tenant.fullName}</strong>
        </span>
        <a href={`tel:${contract.tenant.phone}`} className="dh-party__link">
          <Icon as={Phone} size={16} />
          {contract.tenant.phone}
        </a>
      </p>
      <p className="dh-item__meta">
        <Icon as={FileText} size={16} />
        <span>
          Hợp đồng {contract.code} · {formatDay(contract.startDate)} → {formatDay(contract.endDate)}
        </span>
      </p>
      <dl className="dh-figures dh-item__figures">
        <div>
          <dt>Giá thuê</dt>
          <dd>
            <MoneyText value={contract.price} variant="strong" />
            <span className="dh-figures__unit">/tháng</span>
          </dd>
        </div>
        <div>
          <dt>Hóa đơn gần nhất{invoice ? ` (tháng ${invoice.month}/${invoice.year})` : ''}</dt>
          <dd>
            {invoice ? (
              <span className="dh-inline">
                <MoneyText value={invoice.totalAmount} variant="strong" />
                <StatusTag type="invoice" status={invoice.status} />
              </span>
            ) : (
              <span className="dh-figures__empty">Chưa lập hóa đơn nào</span>
            )}
          </dd>
        </div>
        <div>
          <dt>Chỉ số gần nhất{reading ? ` (tháng ${reading.month}/${reading.year})` : ''}</dt>
          <dd>
            {reading ? (
              <>
                Điện {formatNumber(reading.electricNew)} · Nước {formatNumber(reading.waterNew)}
              </>
            ) : (
              <span className="dh-figures__empty">Chưa có, tháng đầu nhập chỉ số lúc bàn giao</span>
            )}
          </dd>
        </div>
      </dl>
      <p className="dh-item__meta">
        Đơn giá: điện {formatMoney(property.electricPrice)}/kWh · nước {formatMoney(property.waterPrice)}/m³ · phí dịch vụ{' '}
        {formatMoney(property.serviceFeeTotal)}
      </p>
    </ItemCard>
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
      <div className="dh-list">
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
      </div>
    )
  }

  return (
    <>
      <PageHeader
        title="Điện nước & hóa đơn"
        description="Mỗi tháng nhập chỉ số điện nước mới cho từng hợp đồng; hệ thống tính tiền phòng, điện, nước, phí dịch vụ và lập hóa đơn."
      />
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
