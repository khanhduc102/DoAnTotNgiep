import { App, Button, Flex, Modal, Select, Table, Typography } from 'antd'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { INVOICE_STATUSES } from '../../config/statuses'
import { getInvoice, listInvoices } from '../../services/invoiceService'
import { listMyProperties } from '../../services/propertyService'
import { useCompactSize } from '../../hooks/useResponsive'
import { formatDate, formatMoney } from '../../utils/format'
import PageState from '../common/PageState'
import StatusTag from '../common/StatusTag'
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

  const columns = [
    // Cố định cột Tháng khi bảng cuộn ngang trên màn hẹp
    { title: 'Tháng', key: 'month', fixed: 'left', width: 88, render: (_, inv) => `${inv.month}/${inv.year}` },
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
    { title: 'Tổng tiền', key: 'total', align: 'right', render: (_, inv) => <Text strong>{formatMoney(inv.totalAmount)}</Text> },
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
        <Flex gap={8} wrap>
          <Button size={actionSize} loading={loadingDetail === inv.id} onClick={() => openDetail(inv)}>
            Xem
          </Button>
          {inv.status === 'UNPAID' && (
            <Button size={actionSize} type="primary" onClick={() => setDialog({ type: 'pay', invoice: inv })}>
              Ghi nhận thanh toán
            </Button>
          )}
        </Flex>
      ),
    },
  ]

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
      <Flex vertical gap={12}>
        <Flex gap={16} wrap data-testid="invoice-summary">
          <Text>
            {summary.count} hóa đơn · Tổng <Text strong>{formatMoney(summary.totalAmount)}</Text>
          </Text>
          <Text type="success">Đã thu {formatMoney(summary.paidAmount)}</Text>
          <Text type="warning">Chưa thu {formatMoney(summary.unpaidAmount)}</Text>
        </Flex>
        <Table
          rowKey="id"
          columns={columns}
          dataSource={result.items}
          loading={loading}
          scroll={{ x: 760 }}
          locale={{ emptyText: 'Không có hóa đơn phù hợp' }}
          pagination={{
            current: page,
            pageSize: PAGE_SIZE,
            total: result.pagination.total,
            showSizeChanger: false,
            onChange: (next) => goTo({ page: next }),
          }}
        />
      </Flex>
    )
  }

  return (
    <Flex vertical gap={12}>
      <Flex gap={8} wrap>
        <Select
          aria-label="Trạng thái"
          placeholder="Tất cả trạng thái"
          allowClear
          options={STATUS_OPTIONS}
          value={filters.status}
          onChange={(value) => goTo({ status: value })}
          style={{ width: 170 }}
        />
        <Select
          aria-label="Tháng"
          placeholder="Tất cả tháng"
          allowClear
          options={MONTH_OPTIONS}
          value={filters.month}
          onChange={(value) => goTo({ month: value })}
          style={{ width: 140 }}
        />
        <Select
          aria-label="Năm"
          placeholder="Tất cả năm"
          allowClear
          options={YEAR_OPTIONS}
          value={filters.year}
          onChange={(value) => goTo({ year: value })}
          style={{ width: 130 }}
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
          style={{ width: 220 }}
        />
      </Flex>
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
    </Flex>
  )
}
