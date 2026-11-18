// Chỉ lưu token trong localStorage; thông tin user luôn lấy lại từ GET /users/me
export const TOKEN_KEY = 'duchome_token'
// Khóa cũ (trước Task #5 có lưu cả user), xóa khi dọn phiên
const LEGACY_USER_KEY = 'duchome_user'

export function getToken() {
  try {
    return localStorage.getItem(TOKEN_KEY)
  } catch {
    return null
  }
}

export function saveToken(token) {
  localStorage.setItem(TOKEN_KEY, token)
}

export function clearToken() {
  try {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(LEGACY_USER_KEY)
  } catch {
    // localStorage bị chặn thì bỏ qua
  }
}

// Đọc hạn "exp" trong phần payload của JWT (không cần kiểm chữ ký, việc đó do backend làm)
export function isTokenExpired(token) {
  try {
    const payload = JSON.parse(atob(token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')))
    return !payload.exp || payload.exp * 1000 <= Date.now()
  } catch {
    return true
  }
}
