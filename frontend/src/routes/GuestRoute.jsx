import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from '../context/AuthContext'
import { ROLE_HOME } from '../utils/roles'

// Trang chỉ dành cho khách (đăng nhập, đăng ký).
// Đã đăng nhập thì chuyển về trang định vào trước đó (nếu đúng vai trò, là /profile hoặc trang phòng công khai)
// hoặc trang của vai trò.
export default function GuestRoute() {
  const { user } = useAuth()
  const location = useLocation()

  if (user) {
    const home = ROLE_HOME[user.role]
    const from = location.state?.from
    const allowed = from && (from.startsWith(home) || from === '/profile' || from.startsWith('/rooms/'))
    return <Navigate to={allowed ? from : home} replace />
  }
  return <Outlet />
}
