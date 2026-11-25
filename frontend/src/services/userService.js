import { request } from './httpClient'

// UC-10 bước 2-5: lấy hồ sơ của người đang đăng nhập
export function getMe() {
  return request('/users/me')
}

// Các mục cá nhân hóa: undefined = không gửi (giữ nguyên), null/'' = xóa; thói quen gửi dạng chuỗi JSON
const EXTRA_FIELDS = ['gender', 'birthDate', 'bio', 'occupation', 'contactHours']

// UC-10 bước 7-11: cập nhật họ tên, SĐT, các mục cá nhân hóa và (tùy chọn) ảnh đại diện
export function updateProfile({ fullName, phone, avatarFile, habits, ...extra }) {
  const form = new FormData()
  form.append('fullName', fullName)
  form.append('phone', phone)
  for (const field of EXTRA_FIELDS) {
    if (extra[field] !== undefined) form.append(field, extra[field] ?? '')
  }
  if (habits !== undefined) form.append('habits', JSON.stringify(habits ?? []))
  if (avatarFile) form.append('avatar', avatarFile)
  return request('/users/me', { method: 'PUT', body: form })
}
