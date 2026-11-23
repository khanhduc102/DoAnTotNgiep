import { request } from './httpClient'

// UC-20: { summary: { total, available, rented, unlisted }, items: [phòng kèm nhà trọ, tin mới nhất, hợp đồng hiệu lực] }
export function listMyRooms() {
  return request('/rooms/mine')
}

// [{ name, roomCount, wards: [{ name, roomCount }] }] - tỉnh/thành, phường/xã đang có phòng cho thuê
// (công khai), cho ô chọn khu vực ở bộ lọc tìm phòng và trang chủ
let locationsInFlight = null
export function listRoomLocations() {
  if (!locationsInFlight) {
    locationsInFlight = request('/rooms/locations').finally(() => {
      locationsInFlight = null
    })
  }
  return locationsInFlight
}

// Gửi phòng dạng multipart: các trường + ảnh mới ở "images"
function roomForm({ files = [], amenityIds = [], removeImageIds, ...fields }) {
  const form = new FormData()
  for (const [key, value] of Object.entries(fields)) {
    if (value !== undefined && value !== null) form.append(key, value)
  }
  form.append('amenityIds', JSON.stringify(amenityIds))
  if (removeImageIds) form.append('removeImageIds', JSON.stringify(removeImageIds))
  for (const file of files) form.append('images', file)
  return form
}

// { propertyId, code, area, price, deposit, maxOccupants, description, amenityIds, files }
export function createRoom(data) {
  return request('/rooms', { method: 'POST', body: roomForm(data) })
}

// Như createRoom (không có propertyId) + removeImageIds: id các ảnh cũ cần xóa
export function updateRoom(id, data) {
  return request(`/rooms/${id}`, { method: 'PUT', body: roomForm(data) })
}

// status: AVAILABLE | RENTED
export function updateRoomStatus(id, status) {
  return request(`/rooms/${id}/status`, { method: 'PATCH', body: { status } })
}

// UC-11 (công khai): query là URLSearchParams từ buildSearch.
// Trả về { items: [{ id, code, price, area, coverImage, amenities, property, post }], pagination }
export function searchRooms(query) {
  return request(`/rooms?${query}`)
}

// UC-12 (công khai): chi tiết phòng gồm ảnh, tiện ích, nhà trọ (giá điện nước, phí dịch vụ), tin, liên hệ chủ trọ
export function getRoomDetail(id) {
  return request(`/rooms/${encodeURIComponent(id)}`)
}
