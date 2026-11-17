import { request } from './httpClient'

// UC-10 bước 2-5: lấy hồ sơ của người đang đăng nhập
export function getMe() {
  return request('/users/me')
}

// UC-10 bước 7-11: cập nhật họ tên, SĐT và (tùy chọn) ảnh đại diện
export function updateProfile({ fullName, phone, avatarFile }) {
  const form = new FormData()
  form.append('fullName', fullName)
  form.append('phone', phone)
  if (avatarFile) form.append('avatar', avatarFile)
  return request('/users/me', { method: 'PUT', body: form })
}
