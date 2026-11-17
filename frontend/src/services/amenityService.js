import { request } from './httpClient'

// [{ id, name }] - tiện ích để chọn khi đăng tin và lọc khi tìm phòng (công khai)
export function listAmenities() {
  return request('/amenities')
}
