import { App, Button, Modal, Pagination, Select, Spin } from 'antd'
import { Eye } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import { INVOICE_STATUSES } from '../../config/statuses'
import { getInvoice, listMyInvoices } from '../../services/invoiceService'
import { formatDate, formatMoney } from '../../utils/format'
import PageState from '../common/PageState'
import StatusTag from '../common/StatusTag'
import Icon from '../ui/Icon'
import MoneyText from '../ui/MoneyText'
import InvoiceDetail from './InvoiceDetail'
import '../ui/list.css'

const PAGE_SIZE = 9
const FILTER_KEYS = ['status', 'year', 'contractId']
const STATUS_OPTIONS = Object.entries(INVOICE_STATUSES).map(([value, { label }]) => ({ value, label }))
const CURRENT_YEAR = new Date().getFullYear()
const YEAR_OPTIONS = Array.from({ length: 5 }, (_, i) => String(CURRENT_YEAR + 1 - i)).map((year) => ({ value: year, label: `Năm ${year}` }))

// UC-14: hóa đơn của người thuê theo tháng, mỗi tháng một hàng (máy tính một dòng, điện thoại hai dòng).
// Đầu danh sách là số tiền còn phải trả; bộ lọc trạng thái / năm / hợp đồng lưu trên URL (?tab=invoices&...).
export default function TenantInvoiceList({ contracts }) {
  const { message } = App.useApp()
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
      <div className="dh-list">
        <section
          className={`dh-debt${summary.unpaidAmount > 0 ? ' dh-debt--unpaid' : ''}`}
          data-testid="debt-summary"
          aria-label="Tổng nợ hóa đơn"
        >
          <p className="dh-debt__label">Còn phải trả</p>
          <p className="dh-debt__amount">{formatMoney(summary.unpaidAmount)}</p>
          <p className="dh-debt__note">
            {summary.unpaidAmount > 0
              ? `${summary.unpaidCount} hóa đơn chưa trả · đã trả ${formatMoney(summary.paidAmount)} trên tổng ${formatMoney(summary.totalAmount)}`
              : summary.count > 0
                ? `Bạn không còn nợ hóa đơn nào · đã trả ${formatMoney(summary.paidAmount)}`
                : 'Chưa có hóa đơn nào.'}
          </p>
        </section>
        {items.length === 0 ? (
          <PageState status="empty" message="Chưa có hóa đơn" />
        ) : (
          <Spin spinning={loading}>
            <ul className="dh-rows" aria-label="Hóa đơn theo tháng">
              {items.map((invoice) => (
                <li key={invoice.id} className="dh-row" data-invoice-id={invoice.id}>
                  <div className="dh-row__what">
                    <h3 className="dh-row__title">
                      Tháng {invoice.month}/{invoice.year}
                    </h3>
                    <p className="dh-row__sub">
                      Phòng {invoice.room.code} — {invoice.property.name}
                    </p>
                  </div>
                  <div className="dh-row__amount">
                    <MoneyText value={invoice.totalAmount} variant={invoice.status === 'UNPAID' ? 'debt' : 'strong'} />
                  </div>
                  <div className="dh-row__status">
                    <StatusTag type="invoice" status={invoice.status} />
                    {invoice.paidAt && <span className="dh-row__sub">trả ngày {formatDate(invoice.paidAt)}</span>}
                  </div>
                  <div className="dh-row__action">
                    <Button
                      icon={<Icon as={Eye} size={16} />}
                      loading={loadingDetail === invoice.id}
                      onClick={() => openDetail(invoice)}
                      aria-label={`Xem chi tiết hóa đơn tháng ${invoice.month}/${invoice.year}`}
                    >
                      Xem chi tiết
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          </Spin>
        )}
        {pagination.total > PAGE_SIZE && (
          <Pagination
            align="center"
            className="dh-pagination"
            current={page}
            pageSize={PAGE_SIZE}
            total={pagination.total}
            showSizeChanger={false}
            onChange={(next) => goTo({ page: next })}
          />
        )}
      </div>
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
          aria-label="Năm"
          placeholder="Tất cả năm"
          allowClear
          options={YEAR_OPTIONS}
          value={filters.year}
          onChange={(value) => goTo({ year: value })}
        />
        <Select
          aria-label="Hợp đồng"
          placeholder="Tất cả hợp đồng"
          allowClear
          options={contracts.map((c) => ({ value: String(c.id), label: `${c.code} · ${c.room.code}` }))}
          value={filters.contractId}
          onChange={(value) => goTo({ contractId: value })}
          className="dh-filter-bar__wide"
        />
      </div>
      {renderContent()}
      {detail && (
        <Modal open title={`Hóa đơn tháng ${detail.month}/${detail.year}`} footer={null} onCancel={() => setDetail(null)} width={620}>
          <InvoiceDetail invoice={detail} />
        </Modal>
      )}
    </div>
  )
}
