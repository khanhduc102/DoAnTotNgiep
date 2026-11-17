import { request } from './httpClient'

// Nhà trọ của chủ trọ đang đăng nhập, kèm phí dịch vụ và các phòng (ảnh, tiện ích)
export function listMyProperties() {
  return request('/properties')
}

// { name, address, province, district, ward, description, electricPrice, waterPrice, serviceFees }
export function createProperty(data) {
  return request('/properties', { method: 'POST', body: data })
}
