import { request } from './httpClient'

// UC-07 (ADMIN): { status: PENDING | APPROVED | REJECTED | ALL, page, limit } -> { items, pagination }
export function listPostsForReview({ status = 'PENDING', page = 1, limit = 10 } = {}) {
  const query = new URLSearchParams({ status, page, limit })
  return request(`/admin/posts?${query}`)
}

// Chi tiết tin: phòng (ảnh, tiện ích), nhà trọ (phí dịch vụ), chủ trọ, người duyệt
export function getPostForReview(id) {
  return request(`/admin/posts/${id}`)
}

export function approvePost(id) {
  return request(`/admin/posts/${id}/approve`, { method: 'PATCH' })
}

export function rejectPost(id, reason) {
  return request(`/admin/posts/${id}/reject`, { method: 'PATCH', body: { reason } })
}
