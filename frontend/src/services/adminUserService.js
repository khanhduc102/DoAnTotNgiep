import { request } from './httpClient'

// UC-08 (Admin). query: URLSearchParams gồm role, status, q, page, limit
// Trả về { items: [{ id, email, fullName, phone, avatar, role, status, createdAt }], pagination }
export function listUsers(query) {
  return request(`/admin/users?${query}`)
}

export function lockUser(id) {
  return request(`/admin/users/${id}/lock`, { method: 'PATCH' })
}

export function unlockUser(id) {
  return request(`/admin/users/${id}/unlock`, { method: 'PATCH' })
}
