// Địa chỉ nhà trọ để hiển thị: "số nhà, phường/xã, [quận/huyện], tỉnh/thành".
// Địa chỉ theo địa giới mới (sau 01/07/2025) không có quận/huyện nên bỏ qua phần trống.
export function formatAddress(property) {
  if (!property) return ''
  return [property.address, property.ward, property.district, property.province].filter(Boolean).join(', ')
}

// Liên kết mở Google Maps tìm theo địa chỉ (không cần khóa API, mở ở tab mới)
export function mapSearchUrl(property) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(formatAddress(property))}`
}

// Chuỗi để so khớp khi gõ tìm: bỏ dấu, đ -> d, chữ thường ("Hòa Khánh" ~ "hoa khanh")
export function searchKey(text) {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'd')
    .toLowerCase()
}
