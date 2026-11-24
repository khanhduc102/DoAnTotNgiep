import { lazy } from 'react'
import { Route, Routes } from 'react-router'
import { ROLE_MENUS } from '../config/menu'
import AuthLayout from '../layouts/AuthLayout'
import MainLayout from '../layouts/MainLayout'
import ReviewPostPage from '../pages/admin/ReviewPostPage'
import ReviewModerationPage from '../pages/admin/ReviewModerationPage'
import ReviewQueuePage from '../pages/admin/ReviewQueuePage'
import UserManagementPage from '../pages/admin/UserManagementPage'
import ForgotPasswordPage from '../pages/ForgotPasswordPage'
import HomePage from '../pages/HomePage'
import LoginPage from '../pages/LoginPage'
import NotFoundPage from '../pages/NotFoundPage'
import CreatePostPage from '../pages/owner/CreatePostPage'
import InvoicesPage from '../pages/owner/InvoicesPage'
import MyPostsPage from '../pages/owner/MyPostsPage'
import MyRoomsPage from '../pages/owner/MyRoomsPage'
import OwnerContractsPage from '../pages/owner/OwnerContractsPage'
import ReceivedRequestsPage from '../pages/owner/ReceivedRequestsPage'
import PlaceholderPage from '../pages/PlaceholderPage'
import ProfilePage from '../pages/ProfilePage'
import RegisterPage from '../pages/RegisterPage'
import ResetPasswordPage from '../pages/ResetPasswordPage'
import RoomDetailPage from '../pages/RoomDetailPage'
import SearchRoomsPage from '../pages/SearchRoomsPage'
import MyContractsPage from '../pages/tenant/MyContractsPage'
import MyRequestsPage from '../pages/tenant/MyRequestsPage'
import TenantDashboard from '../pages/tenant/TenantDashboard'
import { ROLE_HOME } from '../utils/roles'
import GuestRoute from './GuestRoute'
import ProtectedRoute from './ProtectedRoute'

// Các trang có biểu đồ tải riêng khi mở (React.lazy) để thư viện biểu đồ không nằm trong gói chính
// của khách và người thuê; MainLayout bọc Suspense quanh nội dung trang.
const OwnerDashboard = lazy(() => import('../pages/owner/OwnerDashboard'))
const OwnerStatisticsPage = lazy(() => import('../pages/owner/OwnerStatisticsPage'))
const AdminDashboard = lazy(() => import('../pages/admin/AdminDashboard'))
const AdminStatisticsPage = lazy(() => import('../pages/admin/AdminStatisticsPage'))

const DASHBOARDS = { TENANT: TenantDashboard, OWNER: OwnerDashboard, ADMIN: AdminDashboard }

// Trang đã làm xong, theo đường dẫn của mục menu
const PAGES = {
  '/owner/rooms': MyRoomsPage,
  '/owner/posts': MyPostsPage,
  '/owner/posts/new': CreatePostPage,
  '/owner/requests': ReceivedRequestsPage,
  '/owner/invoices': InvoicesPage,
  '/owner/contracts': OwnerContractsPage,
  '/owner/statistics': OwnerStatisticsPage,
  '/tenant/contracts': MyContractsPage,
  '/tenant/requests': MyRequestsPage,
  '/admin/posts': ReviewQueuePage,
  '/admin/users': UserManagementPage,
  '/admin/reviews': ReviewModerationPage,
  '/admin/statistics': AdminStatisticsPage,
}

// Trang không có trong menu (vd trang chi tiết), theo vai trò
const EXTRA_PAGES = {
  ADMIN: { '/admin/posts/:id': ReviewPostPage },
}

// Các mục menu nằm dưới trang chủ vai trò: có trang thật thì dùng, chưa làm thì hiển thị trang tạm
function placeholderRoutes(role) {
  const home = ROLE_HOME[role]
  return ROLE_MENUS[role]
    .filter((item) => item.path.startsWith(`${home}/`))
    .map((item) => {
      const Page = PAGES[item.path]
      return (
        <Route
          key={item.path}
          path={item.path}
          element={Page ? <Page /> : <PlaceholderPage title={item.label} />}
        />
      )
    })
}

export default function AppRoutes() {
  return (
    <Routes>
      {/* Đăng nhập, đăng ký, quên / đặt lại mật khẩu: khung riêng (header, các màn hình, chân trang) */}
      <Route element={<AuthLayout />}>
        <Route element={<GuestRoute />}>
          <Route path="login" element={<LoginPage />} />
          {/* UC-17: quên mật khẩu */}
          <Route path="forgot-password" element={<ForgotPasswordPage />} />
          <Route path="reset-password" element={<ResetPasswordPage />} />
          <Route path="register" element={<RegisterPage />} />
        </Route>
      </Route>

      <Route element={<MainLayout />}>
        <Route index element={<HomePage />} />
        {/* UC-11, UC-12: công khai */}
        <Route path="rooms" element={<SearchRoomsPage />} />
        <Route path="rooms/:id" element={<RoomDetailPage />} />

        <Route element={<ProtectedRoute />}>
          <Route path="profile" element={<ProfilePage />} />
        </Route>

        {Object.entries(DASHBOARDS).map(([role, Dashboard]) => (
          <Route key={role} element={<ProtectedRoute roles={[role]} />}>
            <Route path={ROLE_HOME[role]} element={<Dashboard />} />
            {placeholderRoutes(role)}
            {Object.entries(EXTRA_PAGES[role] ?? {}).map(([path, Page]) => (
              <Route key={path} path={path} element={<Page />} />
            ))}
            <Route path={`${ROLE_HOME[role]}/*`} element={<NotFoundPage />} />
          </Route>
        ))}

        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  )
}
