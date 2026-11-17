// Menu của từng vai trò. Mục nằm dưới trang chủ vai trò (vd /owner/posts) mà chưa có trang thật
// thì AppRoutes tự hiển thị trang "Chức năng đang phát triển".
export const ROLE_MENUS = {
  TENANT: [
    { path: '/tenant', label: 'Tổng quan' },
    { path: '/rooms', label: 'Tìm phòng' },
    { path: '/tenant/requests', label: 'Yêu cầu thuê của tôi' },
    { path: '/tenant/contracts', label: 'Hợp đồng & hóa đơn' },
    { path: '/profile', label: 'Hồ sơ cá nhân' },
  ],
  OWNER: [
    { path: '/owner', label: 'Tổng quan' },
    { path: '/owner/posts', label: 'Tin đăng của tôi' },
    { path: '/owner/posts/new', label: 'Đăng tin' },
    { path: '/owner/requests', label: 'Yêu cầu thuê' },
    { path: '/owner/contracts', label: 'Hợp đồng' },
    { path: '/owner/invoices', label: 'Điện nước & hóa đơn' },
    { path: '/owner/statistics', label: 'Thống kê' },
    { path: '/profile', label: 'Hồ sơ cá nhân' },
  ],
  ADMIN: [
    { path: '/admin', label: 'Tổng quan' },
    { path: '/admin/posts', label: 'Duyệt tin đăng' },
    { path: '/admin/users', label: 'Quản lý tài khoản' },
    { path: '/admin/statistics', label: 'Thống kê' },
    { path: '/profile', label: 'Hồ sơ cá nhân' },
  ],
}

// Mục menu đang được chọn: đường dẫn dài nhất khớp với trang hiện tại
export function selectedMenuKey(items, pathname) {
  const matches = items
    .map((item) => item.path)
    .filter((path) => (path === '/' ? pathname === '/' : pathname === path || pathname.startsWith(`${path}/`)))
  return matches.sort((a, b) => b.length - a.length)[0]
}
