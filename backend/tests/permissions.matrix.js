// Ma trận phân quyền: mọi endpoint của API và vai trò được phép.
// access: 'PUBLIC' (không cần đăng nhập), 'AUTH' (mọi vai trò đã đăng nhập) hoặc danh sách vai trò.
// Dùng chung cho tests/permissions.test.js và bảng ma trận trong docs/testing/bao-cao-kiem-thu.md.
// ":id" được thay bằng một id không tồn tại: vai trò được phép nhận 400/404, không bao giờ 401/403.
const ROLES = ['TENANT', 'OWNER', 'ADMIN'];

const ENDPOINTS = [
  // Hệ thống
  { uc: '—', method: 'GET', path: '/health', access: 'PUBLIC' },
  // UC-01, UC-02: đăng ký, đăng nhập
  { uc: 'UC-01', method: 'POST', path: '/auth/register', access: 'PUBLIC' },
  { uc: 'UC-02', method: 'POST', path: '/auth/login', access: 'PUBLIC' },
  { uc: 'UC-02', method: 'GET', path: '/auth/me', access: 'AUTH' },
  { uc: 'UC-02', method: 'GET', path: '/auth/admin-ping', access: ['ADMIN'] },
  // UC-17: quên mật khẩu (công khai)
  { uc: 'UC-17', method: 'POST', path: '/auth/forgot-password', access: 'PUBLIC' },
  { uc: 'UC-17', method: 'POST', path: '/auth/reset-password', access: 'PUBLIC' },
  { uc: 'UC-22', method: 'POST', path: '/auth/change-password', access: 'AUTH' },
  // UC-10: hồ sơ cá nhân
  { uc: 'UC-10', method: 'GET', path: '/users/me', access: 'AUTH' },
  { uc: 'UC-10', method: 'PUT', path: '/users/me', access: 'AUTH' },
  { uc: 'UC-10', method: 'GET', path: '/users/me/preferences', access: ['TENANT'] },
  { uc: 'UC-10', method: 'PUT', path: '/users/me/preferences', access: ['TENANT'] },
  // UC-11, UC-12: tìm phòng, xem chi tiết (công khai)
  { uc: 'UC-11', method: 'GET', path: '/rooms', access: 'PUBLIC' },
  { uc: 'UC-11', method: 'GET', path: '/amenities', access: 'PUBLIC' },
  { uc: 'UC-11', method: 'GET', path: '/rooms/locations', access: 'PUBLIC' },
  // UC-20: phòng của tôi
  { uc: 'UC-20', method: 'GET', path: '/rooms/mine', access: ['OWNER'] },
  // UC-21: bình luận, đánh giá phòng
  { uc: 'UC-21', method: 'GET', path: '/rooms/:id/reviews', access: 'PUBLIC' },
  { uc: 'UC-21', method: 'POST', path: '/rooms/:id/reviews', access: ['TENANT', 'OWNER'] },
  { uc: 'UC-21', method: 'PUT', path: '/reviews/:id', access: ['TENANT', 'OWNER'] },
  { uc: 'UC-21', method: 'DELETE', path: '/reviews/:id', access: ['TENANT', 'OWNER'] },
  { uc: 'UC-21', method: 'GET', path: '/admin/reviews', access: ['ADMIN'] },
  { uc: 'UC-21', method: 'PATCH', path: '/admin/reviews/:id/status', access: ['ADMIN'] },
  // UC-15, UC-19: danh mục địa giới (sau sáp nhập 07/2025) cho ô chọn địa chỉ nhà trọ
  { uc: 'UC-15', method: 'GET', path: '/locations/provinces', access: 'PUBLIC' },
  { uc: 'UC-15', method: 'GET', path: '/locations/provinces/:id/wards', access: 'PUBLIC' },
  { uc: 'UC-12', method: 'GET', path: '/rooms/:id', access: 'PUBLIC' },
  // UC-23: trợ lý tìm phòng (công khai, giới hạn số lần theo IP)
  { uc: 'UC-23', method: 'POST', path: '/assistant/room-search', access: 'PUBLIC' },
  // UC-15, UC-16: đăng tin, quản lý tin (nhà trọ, phòng, tin)
  { uc: 'UC-15', method: 'POST', path: '/properties', access: ['OWNER'] },
  { uc: 'UC-15', method: 'GET', path: '/properties', access: ['OWNER'] },
  // UC-19: sửa thông tin nhà trọ
  { uc: 'UC-19', method: 'PUT', path: '/properties/:id', access: ['OWNER'] },
  { uc: 'UC-15', method: 'POST', path: '/rooms', access: ['OWNER'] },
  { uc: 'UC-16', method: 'PUT', path: '/rooms/:id', access: ['OWNER'] },
  { uc: 'UC-16', method: 'PATCH', path: '/rooms/:id/status', access: ['OWNER'] },
  { uc: 'UC-16', method: 'DELETE', path: '/rooms/:id', access: ['OWNER'] },
  { uc: 'UC-15', method: 'POST', path: '/posts', access: ['OWNER'] },
  { uc: 'UC-16', method: 'GET', path: '/posts/mine', access: ['OWNER'] },
  { uc: 'UC-16', method: 'PUT', path: '/posts/:id', access: ['OWNER'] },
  { uc: 'UC-16', method: 'DELETE', path: '/posts/:id', access: ['OWNER'] },
  // UC-07: kiểm duyệt tin
  { uc: 'UC-07', method: 'GET', path: '/admin/posts', access: ['ADMIN'] },
  { uc: 'UC-07', method: 'GET', path: '/admin/posts/:id', access: ['ADMIN'] },
  { uc: 'UC-07', method: 'PATCH', path: '/admin/posts/:id/approve', access: ['ADMIN'] },
  { uc: 'UC-07', method: 'PATCH', path: '/admin/posts/:id/reject', access: ['ADMIN'] },
  // UC-08: quản lý tài khoản
  { uc: 'UC-08', method: 'GET', path: '/admin/users', access: ['ADMIN'] },
  { uc: 'UC-08', method: 'PATCH', path: '/admin/users/:id/lock', access: ['ADMIN'] },
  { uc: 'UC-08', method: 'PATCH', path: '/admin/users/:id/unlock', access: ['ADMIN'] },
  // UC-03, UC-13: gửi, theo dõi, hủy yêu cầu thuê
  { uc: 'UC-03', method: 'POST', path: '/rental-requests', access: ['TENANT'] },
  { uc: 'UC-13', method: 'GET', path: '/rental-requests/mine', access: ['TENANT'] },
  { uc: 'UC-13', method: 'DELETE', path: '/rental-requests/:id', access: ['TENANT'] },
  // UC-04: duyệt yêu cầu thuê
  { uc: 'UC-04', method: 'GET', path: '/rental-requests/received', access: ['OWNER'] },
  { uc: 'UC-04', method: 'PATCH', path: '/rental-requests/:id/approve', access: ['OWNER'] },
  { uc: 'UC-04', method: 'PATCH', path: '/rental-requests/:id/reject', access: ['OWNER'] },
  // UC-05, UC-06: hóa đơn, thanh toán
  { uc: 'UC-05', method: 'GET', path: '/contracts/active', access: ['OWNER'] },
  { uc: 'UC-05', method: 'POST', path: '/invoices', access: ['OWNER'] },
  { uc: 'UC-05', method: 'PUT', path: '/invoices/:id', access: ['OWNER'] },
  { uc: 'UC-06', method: 'GET', path: '/invoices', access: ['OWNER'] },
  { uc: 'UC-06', method: 'PATCH', path: '/invoices/:id/pay', access: ['OWNER'] },
  // UC-14: xem hợp đồng, hóa đơn (chi tiết: chỉ người trong hợp đồng, người ngoài nhận 404)
  { uc: 'UC-14', method: 'GET', path: '/contracts/mine', access: ['TENANT', 'OWNER'] },
  { uc: 'UC-14', method: 'GET', path: '/contracts/:id', access: 'AUTH' },
  // UC-18: kết thúc hợp đồng (trả phòng)
  { uc: 'UC-18', method: 'PATCH', path: '/contracts/:id/terminate', access: ['TENANT', 'OWNER'] },
  { uc: 'UC-14', method: 'GET', path: '/invoices/mine', access: ['TENANT'] },
  { uc: 'UC-14', method: 'GET', path: '/invoices/:id', access: 'AUTH' },
  // UC-09: thống kê
  { uc: 'UC-09', method: 'GET', path: '/statistics/owner', access: ['OWNER'] },
  { uc: 'UC-09', method: 'GET', path: '/statistics/admin', access: ['ADMIN'] },
];

// Vai trò được phép gọi endpoint
function allowedRoles(endpoint) {
  if (endpoint.access === 'PUBLIC' || endpoint.access === 'AUTH') return ROLES;
  return endpoint.access;
}

module.exports = { ROLES, ENDPOINTS, allowedRoles };
