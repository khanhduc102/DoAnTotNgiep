import { lazy } from 'react'
import { Route, Routes } from 'react-router'
import { ROLE_MENUS } from '../config/menu'
import AuthLayout from '../layouts/AuthLayout'
import MainLayout from '../layouts/MainLayout'
import ForgotPasswordPage from '../pages/ForgotPasswordPage'
import HomePage from '../pages/HomePage'
import LoginPage from '../pages/LoginPage'
import RegisterPage from '../pages/RegisterPage'
import ResetPasswordPage from '../pages/ResetPasswordPage'
import { ROLE_HOME } from '../utils/roles'
import GuestRoute from './GuestRoute'
import ProtectedRoute from './ProtectedRoute'

// Các trang trong app (khung MainLayout) tải riêng khi mở (React.lazy): gói chính chỉ còn trang chủ và các trang
// đăng nhập, đăng ký, nên khách mở trang chủ không phải tải mã của trang chủ trọ, người thuê, quản trị và thư viện
// biểu đồ. MainLayout bọc Suspense quanh nội dung trang (khung chờ trong lúc tải mã).
const OwnerDashboard = lazy(() => import('../pages/owner/OwnerDashboard'))
const OwnerStatisticsPage = lazy(() => import('../pages/owner/OwnerStatisticsPage'))
const AdminDashboard = lazy(() => import('../pages/admin/AdminDashboard'))
const AdminStatisticsPage = lazy(() => import('../pages/admin/AdminStatisticsPage'))
const ReviewPostPage = lazy(() => import('../pages/admin/ReviewPostPage'))
const ReviewModerationPage = lazy(() => import('../pages/admin/ReviewModerationPage'))
const ReviewQueuePage = lazy(() => import('../pages/admin/ReviewQueuePage'))
const UserManagementPage = lazy(() => import('../pages/admin/UserManagementPage'))
const NotFoundPage = lazy(() => import('../pages/NotFoundPage'))
const CreatePostPage = lazy(() => import('../pages/owner/CreatePostPage'))
const InvoicesPage = lazy(() => import('../pages/owner/InvoicesPage'))
const MyPostsPage = lazy(() => import('../pages/owner/MyPostsPage'))
const MyRoomsPage = lazy(() => import('../pages/owner/MyRoomsPage'))
const OwnerContractsPage = lazy(() => import('../pages/owner/OwnerContractsPage'))
const ReceivedRequestsPage = lazy(() => import('../pages/owner/ReceivedRequestsPage'))
const PlaceholderPage = lazy(() => import('../pages/PlaceholderPage'))
const ProfilePage = lazy(() => import('../pages/ProfilePage'))
const RoomDetailPage = lazy(() => import('../pages/RoomDetailPage'))
const SearchRoomsPage = lazy(() => import('../pages/SearchRoomsPage'))
const MyContractsPage = lazy(() => import('../pages/tenant/MyContractsPage'))
const MyRequestsPage = lazy(() => import('../pages/tenant/MyRequestsPage'))
const TenantDashboard = lazy(() => import('../pages/tenant/TenantDashboard'))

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
          <Route path="register" element={<RegisterPage />} />
        </Route>
        {/* UC-17: mở từ liên kết trong thư. Không nằm trong GuestRoute: trình duyệt có thể đang đăng nhập
            tài khoản khác với tài khoản nhận thư, liên kết vẫn phải mở được trang đặt lại */}
        <Route path="reset-password" element={<ResetPasswordPage />} />
      </Route>

      {/* Trang chủ: khung riêng giống các trang trên (header, các màn hình, chân trang), không có menu bên */}
      <Route index element={<HomePage />} />

      <Route element={<MainLayout />}>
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
