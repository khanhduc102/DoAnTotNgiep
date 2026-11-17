import { request } from './httpClient'

// UC-15: { roomId, title, description } -> tin ở trạng thái chờ duyệt
export function createPost(data) {
  return request('/posts', { method: 'POST', body: data })
}

// UC-16: { status, page, limit } -> { items, pagination }
export function listMyPosts({ status, page = 1, limit = 10 } = {}) {
  const query = new URLSearchParams({ page, limit })
  if (status) query.set('status', status)
  return request(`/posts/mine?${query}`)
}

export function updatePost(id, data) {
  return request(`/posts/${id}`, { method: 'PUT', body: data })
}

export function deletePost(id) {
  return request(`/posts/${id}`, { method: 'DELETE' })
}

// Id các phòng đang có tin chờ duyệt hoặc đang hiển thị (đọc hết các trang, mỗi trang 50 tin)
export async function listActiveRoomIds() {
  const roomIds = new Set()
  for (const status of ['PENDING', 'APPROVED']) {
    for (let page = 1, totalPages = 1; page <= totalPages; page += 1) {
      const { items, pagination } = await listMyPosts({ status, page, limit: 50 })
      items.forEach((post) => roomIds.add(post.room.id))
      totalPages = pagination.totalPages
    }
  }
  return roomIds
}
