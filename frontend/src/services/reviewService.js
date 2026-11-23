import { request } from './httpClient'

// Form multipart cho bình luận: content, rating ('' = không chấm sao), parentId, removeImageIds, ảnh ở "photos"
function reviewForm({ content, rating, parentId, removeImageIds, files = [] }) {
  const form = new FormData()
  form.append('content', content ?? '')
  form.append('rating', rating ?? '')
  if (parentId) form.append('parentId', String(parentId))
  if (removeImageIds?.length) form.append('removeImageIds', JSON.stringify(removeImageIds))
  for (const file of files) form.append('photos', file)
  return form
}

// UC-21 (công khai): { summary: { average, ratingCount, distribution, commentCount }, items, pagination }
export function listRoomReviews(roomId, { page = 1, limit = 10 } = {}) {
  return request(`/rooms/${roomId}/reviews?page=${page}&limit=${limit}`)
}

// Người thuê bình luận / đánh giá (kèm ảnh nếu đã thuê phòng); chủ của phòng trả lời (parentId)
export function createReview(roomId, data) {
  return request(`/rooms/${roomId}/reviews`, { method: 'POST', body: reviewForm(data) })
}

export function updateReview(id, data) {
  return request(`/reviews/${id}`, { method: 'PUT', body: reviewForm(data) })
}

export function deleteReview(id) {
  return request(`/reviews/${id}`, { method: 'DELETE' })
}

// Admin: danh sách bình luận để kiểm duyệt (status: '' | VISIBLE | HIDDEN)
export function listReviewsForModeration({ status, page = 1, limit = 10 } = {}) {
  const params = new URLSearchParams({ page: String(page), limit: String(limit) })
  if (status) params.set('status', status)
  return request(`/admin/reviews?${params}`)
}

export function setReviewStatus(id, status) {
  return request(`/admin/reviews/${id}/status`, { method: 'PATCH', body: { status } })
}
