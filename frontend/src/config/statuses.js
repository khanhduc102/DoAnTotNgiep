// Nhãn tiếng Việt và tông màu cho các trạng thái. tone là khóa trong statusTones (src/theme/tokens.js):
// pending (vàng, chờ duyệt), success (xanh lá), danger (đỏ), unpaid (cam), neutral (xám), info (màu chủ đạo nhạt)
export const POST_STATUSES = {
  PENDING: { label: 'Chờ duyệt', tone: 'pending' },
  APPROVED: { label: 'Đã duyệt', tone: 'success' },
  REJECTED: { label: 'Bị từ chối', tone: 'danger' },
}

export const ROOM_STATUSES = {
  AVAILABLE: { label: 'Còn trống', tone: 'info' },
  RENTED: { label: 'Đã thuê', tone: 'neutral' },
}

export const USER_STATUSES = {
  ACTIVE: { label: 'Hoạt động', tone: 'success' },
  LOCKED: { label: 'Đã khóa', tone: 'danger' },
}

// Yêu cầu thuê (UC-03, UC-13)
export const REQUEST_STATUSES = {
  PENDING: { label: 'Chờ duyệt', tone: 'pending' },
  APPROVED: { label: 'Đã duyệt', tone: 'success' },
  REJECTED: { label: 'Bị từ chối', tone: 'danger' },
}

// Hóa đơn (UC-05, UC-06)
export const INVOICE_STATUSES = {
  UNPAID: { label: 'Chưa thanh toán', tone: 'unpaid' },
  PAID: { label: 'Đã thanh toán', tone: 'success' },
}

// Hợp đồng (UC-14)
export const CONTRACT_STATUSES = {
  ACTIVE: { label: 'Đang hiệu lực', tone: 'success' },
  TERMINATED: { label: 'Đã kết thúc', tone: 'neutral' },
}

const STATUS_GROUPS = {
  post: POST_STATUSES,
  room: ROOM_STATUSES,
  user: USER_STATUSES,
  request: REQUEST_STATUSES,
  invoice: INVOICE_STATUSES,
  contract: CONTRACT_STATUSES,
}

export function statusInfo(type, status) {
  return STATUS_GROUPS[type]?.[status] ?? { label: status, tone: 'neutral' }
}
