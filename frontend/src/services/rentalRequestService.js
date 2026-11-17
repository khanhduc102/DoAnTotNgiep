import { request } from './httpClient'

// UC-03 (TENANT): { roomId, expectedMoveIn: 'YYYY-MM-DD', note }
export function createRentalRequest(data) {
  return request('/rental-requests', { method: 'POST', body: data })
}

// UC-13 (TENANT). query: URLSearchParams gồm status, roomId, page, limit
// Trả về { items: [{ id, status, expectedMoveIn, note, ownerReply, respondedAt, room, contractId }], pagination }
export function listMyRequests(query) {
  return request(`/rental-requests/mine?${query}`)
}

// OWNER: yêu cầu gửi đến phòng của mình; mỗi item có thêm tenant { fullName, phone, email }
export function listReceivedRequests(query) {
  return request(`/rental-requests/received?${query}`)
}

// TENANT hủy yêu cầu đang chờ
export function cancelRentalRequest(id) {
  return request(`/rental-requests/${id}`, { method: 'DELETE' })
}

// UC-04 (OWNER): duyệt, tự tạo hợp đồng. data: { startDate, endDate: 'YYYY-MM-DD', deposit, ownerReply? }
// Trả về { request, contract }
export function approveRentalRequest(id, data) {
  return request(`/rental-requests/${id}/approve`, { method: 'PATCH', body: data })
}

// UC-04 (OWNER): từ chối, bắt buộc có lời phản hồi
export function rejectRentalRequest(id, ownerReply) {
  return request(`/rental-requests/${id}/reject`, { method: 'PATCH', body: { ownerReply } })
}
