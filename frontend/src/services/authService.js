import { request } from './httpClient'

// UC-01: { fullName, email, password, phone, role } -> { token, user }
export function register(data) {
  return request('/auth/register', { method: 'POST', body: data })
}

// UC-02: -> { token, user }
export function login(email, password) {
  return request('/auth/login', { method: 'POST', body: { email, password } })
}

// UC-17: gửi thư chứa liên kết đặt lại mật khẩu -> { message } (luôn cùng một thông báo)
export function forgotPassword(email) {
  return request('/auth/forgot-password', { method: 'POST', body: { email } })
}

// UC-22: đổi mật khẩu khi đã đăng nhập -> { token, user } (phiên mới; các phiên cũ bị đăng xuất)
export function changePassword(currentPassword, newPassword) {
  return request('/auth/change-password', { method: 'POST', body: { currentPassword, newPassword } })
}

// UC-17: đặt mật khẩu mới bằng token trong liên kết -> { message }
export function resetPassword(token, password) {
  return request('/auth/reset-password', { method: 'POST', body: { token, password } })
}
