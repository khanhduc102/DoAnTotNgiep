// Nhãn tiếng Việt và màu (antd Tag) cho các trạng thái
export const POST_STATUSES = {
  PENDING: { label: 'Chờ duyệt', color: 'orange' },
  APPROVED: { label: 'Đã duyệt', color: 'green' },
  REJECTED: { label: 'Bị từ chối', color: 'red' },
}

export const ROOM_STATUSES = {
  AVAILABLE: { label: 'Còn trống', color: 'blue' },
  RENTED: { label: 'Đã thuê', color: 'default' },
}

export const USER_STATUSES = {
  ACTIVE: { label: 'Hoạt động', color: 'green' },
  LOCKED: { label: 'Đã khóa', color: 'red' },
}

// Yêu cầu thuê (UC-03, UC-13)
export const REQUEST_STATUSES = {
  PENDING: { label: 'Chờ duyệt', color: 'orange' },
  APPROVED: { label: 'Đã duyệt', color: 'green' },
  REJECTED: { label: 'Bị từ chối', color: 'red' },
}

// Hóa đơn (UC-05, UC-06)
export const INVOICE_STATUSES = {
  UNPAID: { label: 'Chưa thanh toán', color: 'orange' },
  PAID: { label: 'Đã thanh toán', color: 'green' },
}

// Hợp đồng (UC-14)
export const CONTRACT_STATUSES = {
  ACTIVE: { label: 'Đang hiệu lực', color: 'green' },
  TERMINATED: { label: 'Đã kết thúc', color: 'default' },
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
  return STATUS_GROUPS[type]?.[status] ?? { label: status, color: 'default' }
}
