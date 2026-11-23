import {
  ChartColumn,
  ClipboardCheck,
  DoorOpen,
  FileSignature,
  FileText,
  Inbox,
  LayoutDashboard,
  MessageSquareText,
  Newspaper,
  Receipt,
  Search,
  Send,
  SquarePlus,
  UserRound,
  Users,
} from 'lucide-react'

// Menu của từng vai trò (icon Lucide đi kèm nhãn chữ). Mục nằm dưới trang chủ vai trò (vd /owner/posts)
// mà chưa có trang thật thì AppRoutes tự hiển thị trang "Chức năng đang phát triển".
export const ROLE_MENUS = {
  TENANT: [
    { path: '/tenant', label: 'Tổng quan', icon: LayoutDashboard },
    { path: '/rooms', label: 'Tìm phòng', icon: Search },
    { path: '/tenant/requests', label: 'Yêu cầu thuê của tôi', icon: Send },
    { path: '/tenant/contracts', label: 'Hợp đồng & hóa đơn', icon: FileText },
    { path: '/profile', label: 'Hồ sơ cá nhân', icon: UserRound },
  ],
  OWNER: [
    { path: '/owner', label: 'Tổng quan', icon: LayoutDashboard },
    { path: '/owner/rooms', label: 'Phòng của tôi', icon: DoorOpen },
    { path: '/owner/posts', label: 'Tin đăng của tôi', icon: Newspaper },
    { path: '/owner/posts/new', label: 'Đăng tin cho thuê', icon: SquarePlus },
    { path: '/owner/requests', label: 'Yêu cầu thuê', icon: Inbox },
    { path: '/owner/contracts', label: 'Hợp đồng', icon: FileSignature },
    { path: '/owner/invoices', label: 'Điện nước & hóa đơn', icon: Receipt },
    { path: '/owner/statistics', label: 'Thống kê', icon: ChartColumn },
    { path: '/profile', label: 'Hồ sơ cá nhân', icon: UserRound },
  ],
  ADMIN: [
    { path: '/admin', label: 'Tổng quan', icon: LayoutDashboard },
    { path: '/admin/posts', label: 'Duyệt tin đăng', icon: ClipboardCheck },
    { path: '/admin/users', label: 'Quản lý tài khoản', icon: Users },
    { path: '/admin/reviews', label: 'Bình luận & đánh giá', icon: MessageSquareText },
    { path: '/admin/statistics', label: 'Thống kê', icon: ChartColumn },
    { path: '/profile', label: 'Hồ sơ cá nhân', icon: UserRound },
  ],
}

// Mục menu đang được chọn: đường dẫn dài nhất khớp với trang hiện tại
export function selectedMenuKey(items, pathname) {
  const matches = items
    .map((item) => item.path)
    .filter((path) => (path === '/' ? pathname === '/' : pathname === path || pathname.startsWith(`${path}/`)))
  return matches.sort((a, b) => b.length - a.length)[0]
}
