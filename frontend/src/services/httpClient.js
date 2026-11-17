import { getToken } from '../utils/session'

// VITE_API_URL: địa chỉ tuyệt đối (http://localhost:5000/api) hoặc tương đối (/api, khi frontend và API
// cùng một máy chủ, vd bản Docker có nginx chuyển tiếp /api)
const API_URL = import.meta.env.VITE_API_URL
// Gốc của backend (bỏ "/api"), dùng để hiển thị ảnh đã tải lên
const SERVER_ORIGIN = new URL(API_URL, window.location.origin).origin

export class ApiError extends Error {
  // errors: lỗi theo từng trường do backend trả về, vd { phone: '...' }
  constructor(status, message, errors = null) {
    super(message)
    this.status = status
    this.errors = errors
  }
}

// AuthProvider đăng ký hàm này để tự đăng xuất khi phiên không còn hợp lệ
let onSessionInvalid = null
export function setSessionInvalidHandler(handler) {
  onSessionInvalid = handler
}

// Đường dẫn ảnh lưu trên server ("/uploads/...") -> URL đầy đủ
export function fileUrl(path) {
  return path ? SERVER_ORIGIN + path : null
}

// Gọi API backend, tự gắn token. body là object (gửi JSON) hoặc FormData (gửi multipart).
// Trả về phần "data" của response; lỗi thì ném ApiError kèm message và errors của server.
export async function request(path, { method = 'GET', body } = {}) {
  const token = getToken()
  const headers = {}
  if (token) headers.Authorization = `Bearer ${token}`
  const isForm = body instanceof FormData
  if (body && !isForm) headers['Content-Type'] = 'application/json'

  let res
  try {
    res = await fetch(API_URL + path, { method, headers, body: body && (isForm ? body : JSON.stringify(body)) })
  } catch {
    throw new ApiError(0, 'Không kết nối được máy chủ, vui lòng thử lại')
  }

  const json = await res.json().catch(() => ({}))
  if (!res.ok) {
    const message = json.message || 'Có lỗi xảy ra, vui lòng thử lại'
    // Token hết hạn/không hợp lệ (401) hoặc tài khoản bị khóa giữa chừng (403)
    const sessionInvalid = res.status === 401 || (res.status === 403 && message === 'Tài khoản đã bị khóa')
    if (token && sessionInvalid && onSessionInvalid) onSessionInvalid(message)
    throw new ApiError(res.status, message, json.errors || null)
  }
  return json.data
}
