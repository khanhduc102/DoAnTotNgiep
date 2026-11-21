import { request } from './httpClient'

// Danh mục địa giới hành chính sau sáp nhập 01/07/2025 (34 tỉnh/thành -> phường/xã), dữ liệu tĩnh của server.
// Lưu lại kết quả trong phiên làm việc: danh mục không đổi, mở lại form không phải tải lại.
let provincesPromise = null
const wardsPromises = new Map()

// [{ code, name }]
export function listProvinces() {
  if (!provincesPromise) {
    provincesPromise = request('/locations/provinces').catch((err) => {
      provincesPromise = null
      throw err
    })
  }
  return provincesPromise
}

// [{ code, name }] phường/xã của tỉnh có mã provinceCode
export function listWards(provinceCode) {
  if (!wardsPromises.has(provinceCode)) {
    const promise = request(`/locations/provinces/${provinceCode}/wards`).catch((err) => {
      wardsPromises.delete(provinceCode)
      throw err
    })
    wardsPromises.set(provinceCode, promise)
  }
  return wardsPromises.get(provinceCode)
}
