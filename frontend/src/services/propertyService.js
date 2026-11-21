import { request } from './httpClient'

// Nhà trọ của chủ trọ đang đăng nhập, kèm phí dịch vụ và các phòng (ảnh, tiện ích)
export function listMyProperties() {
  return request('/properties')
}

// { name, address, province, ward, district (chỉ địa chỉ cũ, thường null), description, electricPrice, waterPrice, serviceFees }
export function createProperty(data) {
  return request('/properties', { method: 'POST', body: data })
}

// UC-19: sửa nhà trọ (cùng dữ liệu như tạo). Trả về nhà trọ + resubmittedPosts (số tin phải duyệt lại khi đổi địa chỉ)
export function updateProperty(id, data) {
  return request(`/properties/${id}`, { method: 'PUT', body: data })
}
