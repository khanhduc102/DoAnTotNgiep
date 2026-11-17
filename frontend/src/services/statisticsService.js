import { request } from './httpClient'

// ?from=YYYY-MM&to=YYYY-MM; bỏ trống cả hai thì backend lấy 6 tháng gần nhất
function rangeQuery({ from, to } = {}) {
  const params = new URLSearchParams()
  if (from) params.set('from', from)
  if (to) params.set('to', to)
  const query = params.toString()
  return query ? `?${query}` : ''
}

// UC-09 (OWNER): doanh thu, công nợ, tỷ lệ lấp đầy, yêu cầu thuê của nhà trọ mình
export function getOwnerStatistics(range) {
  return request(`/statistics/owner${rangeQuery(range)}`)
}

// UC-09 (ADMIN): người dùng, tin đăng, tổng giá trị giao dịch, hợp đồng toàn hệ thống
export function getAdminStatistics(range) {
  return request(`/statistics/admin${rangeQuery(range)}`)
}
