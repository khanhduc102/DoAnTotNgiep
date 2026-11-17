import { request } from './httpClient'

// UC-05 (OWNER): ghi chỉ số tháng và lập hóa đơn.
// data: { contractId, month, year, electricNew, waterNew, electricOld?, waterOld? } (tháng đầu cần chỉ số cũ)
export function createInvoice(data) {
  return request('/invoices', { method: 'POST', body: data })
}

// Chi tiết hóa đơn: từng khoản tiền, chỉ số cũ/mới, hợp đồng, phòng, người thuê
export function getInvoice(id) {
  return request(`/invoices/${id}`)
}

// OWNER sửa chỉ số của hóa đơn mới nhất chưa thanh toán: { electricNew, waterNew, electricOld?, waterOld? }
export function updateInvoice(id, data) {
  return request(`/invoices/${id}`, { method: 'PUT', body: data })
}

// UC-06 (OWNER): danh sách hóa đơn. query: URLSearchParams gồm status, month, year, roomId, page, limit
// Trả về { items, pagination, summary: { count, totalAmount, paidAmount, unpaidAmount } }
export function listInvoices(query) {
  return request(`/invoices?${query}`)
}

// UC-06 (OWNER): ghi nhận đã thanh toán. paidAt 'YYYY-MM-DD' (bỏ trống = lúc này)
export function payInvoice(id, paidAt) {
  return request(`/invoices/${id}/pay`, { method: 'PATCH', body: paidAt ? { paidAt } : {} })
}

// UC-14 (TENANT): hóa đơn của tôi. query: URLSearchParams gồm status, year, contractId, page, limit
// summary.unpaidAmount là tổng nợ còn lại (không phụ thuộc bộ lọc trạng thái)
export function listMyInvoices(query) {
  return request(`/invoices/mine?${query}`)
}
