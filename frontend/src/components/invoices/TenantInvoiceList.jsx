import { Alert, App, Button, Card, Col, Flex, Modal, Pagination, Row, Select, Spin, Typography } from 'antd'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { INVOICE_STATUSES } from '../../config/statuses'
import { getInvoice, listMyInvoices } from '../../services/invoiceService'
import { useCompactSize } from '../../hooks/useResponsive'
import { formatDate, formatMoney } from '../../utils/format'
import PageState from '../common/PageState'
import StatusTag from '../common/StatusTag'
import InvoiceDetail from './InvoiceDetail'

const { Text } = Typography

const PAGE_SIZE = 9
const FILTER_KEYS = ['status', 'year', 'contractId']
const STATUS_OPTIONS = Object.entries(INVOICE_STATUSES).map(([value, { label }]) => ({ value, label }))
const CURRENT_YEAR = new Date().getFullYear()
const YEAR_OPTIONS = Array.from({ length: 5 }, (_, i) => String(CURRENT_YEAR + 1 - i)).map((year) => ({ value: year, label: `Năm ${year}` }))

// UC-14: hóa đơn của người thuê theo tháng, dạng thẻ (dễ đọc trên điện thoại).
// Đầu trang là tổng nợ còn lại; bộ lọc trạng thái / năm / hợp đồng lưu trên URL (?tab=invoices&...).
export default function TenantInvoiceList({ contracts }) {
  const { message } = App.useApp()
  const [searchParams, setSearchParams] = useSearchParams()
  const actionSize = useCompactSize()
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
  const [detail, setDetail] = useState(null)
  const [loadingDetail, setLoadingDetail] = useState(null)

  useEffect(() => {
    let active = true
    listMyInvoices(requestKey.split('|')[0])
      .then((data) => active && setResult({ key: requestKey, ...data }))
      .catch((error) => active && setResult({ key: requestKey, error }))
    return () => {
      active = false
    }
  }, [requestKey])

  const goTo = (changes) => {
    const next = { ...filters, page: 1, ...changes }
    const params = { tab: 'invoices' }
    FILTER_KEYS.forEach((key) => {
      if (next[key]) params[key] = String(next[key])
    })
    if (next.page > 1) params.page = String(next.page)
    setSearchParams(params)
  }

  const openDetail = async (invoice) => {
    setLoadingDetail(invoice.id)
    try {
      setDetail(await getInvoice(invoice.id))
    } catch (err) {
      message.error(err.message)
    } finally {
      setLoadingDetail(null)
    }
  }

  const renderContent = () => {
    if (!result) return <PageState status="loading" />
    if (result.error) {
      return (
        <PageState
          status="error"
          message={result.error.message}
          onRetry={result.error.status === 400 ? () => setSearchParams({ tab: 'invoices' }) : () => setReloadKey((k) => k + 1)}
        />
      )
    }
    const { summary, items, pagination } = result
    return (
      <Flex vertical gap={12}>
        {summary.unpaidAmount > 0 ? (
          <Alert
            type="warning"
            showIcon
            data-testid="debt-summary"
            title={`Tổng nợ còn lại: ${formatMoney(summary.unpaidAmount)} (${summary.unpaidCount} hóa đơn chưa thanh toán)`}
            description={`Đã thanh toán ${formatMoney(summary.paidAmount)} trên tổng ${formatMoney(summary.totalAmount)}`}
          />
        ) : (
          <Alert
            type="success"
            showIcon
            data-testid="debt-summary"
            title="Bạn không còn nợ hóa đơn nào"
            description={summary.count > 0 ? `Đã thanh toán ${formatMoney(summary.paidAmount)}` : undefined}
          />
        )}
        {items.length === 0 ? (
          <PageState status="empty" message="Chưa có hóa đơn" />
        ) : (
          <Spin spinning={loading}>
            <Row gutter={[12, 12]}>
              {items.map((invoice) => (
                <Col key={invoice.id} xs={24} sm={12} xl={8}>
                  <Card size="small" data-invoice-id={invoice.id}>
                    <Flex justify="space-between" align="center" gap={8}>
                      <Text strong style={{ fontSize: 16 }}>
                        Tháng {invoice.month}/{invoice.year}
                      </Text>
                      <StatusTag type="invoice" status={invoice.status} />
                    </Flex>
                    <Text type="secondary">
                      Phòng {invoice.room.code} — {invoice.property.name}
                    </Text>
                    <Flex justify="space-between" align="baseline" style={{ marginTop: 8 }}>
                      <Text strong style={{ color: invoice.status === 'UNPAID' ? '#cf1322' : undefined, fontSize: 18 }}>
                        {formatMoney(invoice.totalAmount)}
                      </Text>
                      <Button size={actionSize} loading={loadingDetail === invoice.id} onClick={() => openDetail(invoice)}>
                        Xem chi tiết
                      </Button>
                    </Flex>
                    {invoice.paidAt && <Text type="secondary">Đã trả ngày {formatDate(invoice.paidAt)}</Text>}
                  </Card>
                </Col>
              ))}
            </Row>
          </Spin>
        )}
        {pagination.total > PAGE_SIZE && (
          <Pagination
            align="center"
            current={page}
            pageSize={PAGE_SIZE}
            total={pagination.total}
            showSizeChanger={false}
            onChange={(next) => goTo({ page: next })}
          />
        )}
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
          aria-label="Năm"
          placeholder="Tất cả năm"
          allowClear
          options={YEAR_OPTIONS}
          value={filters.year}
          onChange={(value) => goTo({ year: value })}
          style={{ width: 130 }}
        />
        <Select
          aria-label="Hợp đồng"
          placeholder="Tất cả hợp đồng"
          allowClear
          options={contracts.map((c) => ({ value: String(c.id), label: `${c.code} · ${c.room.code}` }))}
          value={filters.contractId}
          onChange={(value) => goTo({ contractId: value })}
          style={{ width: 240, maxWidth: '100%' }}
        />
      </Flex>
      {renderContent()}
      {detail && (
        <Modal open title={`Hóa đơn tháng ${detail.month}/${detail.year}`} footer={null} onCancel={() => setDetail(null)} width={620}>
          <InvoiceDetail invoice={detail} />
        </Modal>
      )}
    </Flex>
  )
}
