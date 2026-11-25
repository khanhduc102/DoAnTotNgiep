import { App, Button, Flex, Modal, Select, Typography } from 'antd'
import { Banknote, Eye } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { INVOICE_STATUSES } from '../../config/statuses'
import { getInvoice, listInvoices } from '../../services/invoiceService'
import { listMyProperties } from '../../services/propertyService'
import { useCompactSize } from '../../hooks/useResponsive'
import { formatDate, formatMoney } from '../../utils/format'
import PageState from '../common/PageState'
import StatusTag from '../common/StatusTag'
import Icon from '../ui/Icon'
import ItemCard from '../ui/ItemCard'
import MoneyText from '../ui/MoneyText'
import ResponsiveList from '../ui/ResponsiveList'
import '../ui/list.css'
import InvoiceDetail from './InvoiceDetail'
import PayInvoiceModal from './PayInvoiceModal'

const { Text } = Typography

const PAGE_SIZE = 10
const FILTER_KEYS = ['status', 'month', 'year', 'roomId']
const STATUS_OPTIONS = Object.entries(INVOICE_STATUSES).map(([value, { label }]) => ({ value, label }))
const MONTH_OPTIONS = Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: `Tháng ${i + 1}` }))
// Năm để lọc: 4 năm gần nhất và năm sau
const CURRENT_YEAR = new Date().getFullYear()
const YEAR_OPTIONS = Array.from({ length: 5 }, (_, i) => String(CURRENT_YEAR + 1 - i)).map((year) => ({ value: year, label: `Năm ${year}` }))

// UC-06: danh sách hóa đơn của chủ trọ, lọc theo trạng thái / tháng / năm / phòng (lưu trên URL),
// dòng tổng đã thu - chưa thu, ghi nhận thanh toán ngay trên bảng
export default function InvoiceList() {
  const { message } = App.useApp()
  const actionSize = useCompactSize()
  const [searchParams, setSearchParams] = useSearchParams()
  const filters = Object.fromEntries(FILTER_KEYS.map((key) => [key, searchParams.get(key) || undefined]))
  const page = Math.max(Number.parseInt(searchParams.get('page'), 10) || 1, 1)

  const query = new URLSearchParams()
  FILTER_KEYS.forEach((key) => filters[key] && query.set(key, filters[key]))
  query.set('page', String(page))
  query.set('limit', String(PAGE_SIZE))

  const [reloadKey, setReloadKey] = useState(0)
  const [result, setResult] = useState(null)
  const requestKey = `${query}|${reloadKey}`
  const loading = result?.key !== requestKey
  const [rooms, setRooms] = useState([])
  // { type: 'pay' | 'detail', invoice }
  const [dialog, setDialog] = useState(null)
  const [loadingDetail, setLoadingDetail] = useState(null)

  useEffect(() => {
    let active = true
    listInvoices(requestKey.split('|')[0])
      .then((data) => active && setResult({ key: requestKey, ...data }))
      .catch((error) => active && setResult({ key: requestKey, error }))
    return () => {
      active = false
    }
  }, [requestKey])

  // Phòng của chủ trọ cho bộ lọc (không tải được thì bỏ qua bộ lọc phòng)
  useEffect(() => {
    listMyProperties()
      .then((properties) =>
        setRooms(
          properties.flatMap((property) =>
            property.rooms.map((room) => ({ value: String(room.id), label: `${room.code} — ${property.name}` })),
          ),
        ),
      )
      .catch(() => setRooms([]))
  }, [])

  const reload = () => setReloadKey((key) => key + 1)
  // Đổi bộ lọc thì về trang 1; giữ tab danh sách trên URL
  const goTo = (changes) => {
    const next = { ...filters, page: 1, ...changes }
    const params = { tab: 'list' }
    FILTER_KEYS.forEach((key) => {
      if (next[key] !== undefined && next[key] !== null && next[key] !== '') params[key] = String(next[key])
    })
    if (next.page > 1) params.page = String(next.page)
    setSearchParams(params)
  }

  const openDetail = async (invoice) => {
    setLoadingDetail(invoice.id)
    try {
      setDialog({ type: 'detail', invoice: await getInvoice(invoice.id) })
    } catch (err) {
      message.error(err.message)
    } finally {
      setLoadingDetail(null)
    }
  }

  const renderActions = (inv) => (
    <>
      <Button size={actionSize} icon={<Icon as={Eye} size={16} />} loading={loadingDetail === inv.id} onClick={() => openDetail(inv)}>
        Xem
      </Button>
      {inv.status === 'UNPAID' && (
        <Button size={actionSize} type="primary" icon={<Icon as={Banknote} size={16} />} onClick={() => setDialog({ type: 'pay', invoice: inv })}>
          Ghi nhận đã thu
        </Button>
      )}
    </>
  )

  const columns = [
    // Bảng chỉ dùng từ 1200px trở lên (màn hẹp hơn hiện dạng thẻ) nên không cần cuộn ngang
    { title: 'Tháng', key: 'month', width: 104, render: (_, inv) => <span className="dh-number" style={{ whiteSpace: 'nowrap' }}>{`${inv.month}/${inv.year}`}</span> },
    {
      title: 'Phòng',
      key: 'room',
      render: (_, inv) => (
        <Flex vertical>
          <Text strong>{inv.room.code}</Text>
          <Text type="secondary">{inv.property.name}</Text>
        </Flex>
      ),
    },
    {
      title: 'Người thuê',
      key: 'tenant',
      render: (_, inv) => (
        <Flex vertical>
          <Text>{inv.tenant.fullName}</Text>
          <Text type="secondary">{inv.tenant.phone}</Text>
        </Flex>
      ),
    },
    { title: 'Tổng tiền', key: 'total', align: 'right', render: (_, inv) => <MoneyText value={inv.totalAmount} variant="strong" /> },
    {
      title: 'Trạng thái',
      key: 'status',
      render: (_, inv) => (
        <Flex vertical gap={2}>
          <StatusTag type="invoice" status={inv.status} />
          {inv.paidAt && <Text type="secondary">Ngày {formatDate(inv.paidAt)}</Text>}
        </Flex>
      ),
    },
    {
      title: 'Thao tác',
      key: 'action',
      render: (_, inv) => (
        <Flex vertical gap={8} align="start">{renderActions(inv)}</Flex>
      ),
    },
  ]

  // Thẻ một hóa đơn trên điện thoại (thay cho dòng bảng)
  const renderCard = (inv) => (
    <ItemCard
      data-invoice-id={inv.id}
      title={`Tháng ${inv.month}/${inv.year} · Phòng ${inv.room.code}`}
      badges={<StatusTag type="invoice" status={inv.status} />}
      actions={renderActions(inv)}
    >
      <p className="dh-item__amount">
        <MoneyText value={inv.totalAmount} variant={inv.status === 'UNPAID' ? 'debt' : 'total'} />
      </p>
      <p className="dh-item__meta">{inv.property.name}</p>
      <p className="dh-item__meta">
        Người thuê <strong>{inv.tenant.fullName}</strong> · {inv.tenant.phone}
      </p>
      {inv.paidAt && <p className="dh-item__meta">Đã thu ngày {formatDate(inv.paidAt)}</p>}
    </ItemCard>
  )

  const renderContent = () => {
    if (!result) return <PageState status="loading" />
    if (result.error) {
      return (
        <PageState
          status="error"
          message={result.error.message}
          onRetry={result.error.status === 400 ? () => setSearchParams({ tab: 'list' }) : reload}
        />
      )
    }
    const { summary } = result
    return (
      <>
        <div className="dh-summary" data-testid="invoice-summary" aria-label="Tổng hóa đơn theo bộ lọc" role="group">
          <div className="dh-summary__tile">
            <span className="dh-summary__label">Tổng {summary.count} hóa đơn</span>
            <span className="dh-summary__value">{formatMoney(summary.totalAmount)}</span>
          </div>
          <div className="dh-summary__tile dh-summary__tile--success">
            <span className="dh-summary__label">Đã thu</span>
            <span className="dh-summary__value">{formatMoney(summary.paidAmount)}</span>
          </div>
          <div className={`dh-summary__tile${summary.unpaidAmount > 0 ? ' dh-summary__tile--unpaid' : ''}`}>
            <span className="dh-summary__label">Chưa thu</span>
            <span className="dh-summary__value">{formatMoney(summary.unpaidAmount)}</span>
          </div>
        </div>
        <ResponsiveList
          rowKey="id"
          renderCard={renderCard}
          // Bảng 6 cột cần khoảng 900px; dưới 1200px (có menu bên trái) hiện dạng thẻ
          cardsBelow="xl"
          columns={columns}
          dataSource={result.items}
          loading={loading}
          locale={{ emptyText: 'Không có hóa đơn phù hợp' }}
          pagination={{
            current: page,
            pageSize: PAGE_SIZE,
            total: result.pagination.total,
            showSizeChanger: false,
            onChange: (next) => goTo({ page: next }),
          }}
        />
      </>
    )
  }

  return (
    <div>
      <div className="dh-filter-bar">
        <Select
          aria-label="Trạng thái"
          placeholder="Tất cả trạng thái"
          allowClear
          options={STATUS_OPTIONS}
          value={filters.status}
          onChange={(value) => goTo({ status: value })}
        />
        <Select
          aria-label="Tháng"
          placeholder="Tất cả tháng"
          allowClear
          options={MONTH_OPTIONS}
          value={filters.month}
          onChange={(value) => goTo({ month: value })}
        />
        <Select
          aria-label="Năm"
          placeholder="Tất cả năm"
          allowClear
          options={YEAR_OPTIONS}
          value={filters.year}
          onChange={(value) => goTo({ year: value })}
        />
        <Select
          aria-label="Phòng"
          placeholder="Tất cả phòng"
          allowClear
          showSearch
          optionFilterProp="label"
          options={rooms}
          value={filters.roomId}
          onChange={(value) => goTo({ roomId: value })}
          className="dh-filter-bar__wide"
        />
      </div>
      {renderContent()}

      {dialog?.type === 'pay' && (
        <PayInvoiceModal
          invoice={dialog.invoice}
          onClose={() => setDialog(null)}
          onDone={() => {
            setDialog(null)
            reload()
          }}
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
    </div>
  )
}
