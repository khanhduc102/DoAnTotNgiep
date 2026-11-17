import { useEffect } from 'react'
import { Navigate, Outlet, useLocation } from 'react-router'
import { useAuth } from '../context/AuthContext'
import ForbiddenPage from '../pages/ForbiddenPage'
import { isTokenExpired } from '../utils/session'

// Chặn trang cần đăng nhập; roles: danh sách vai trò được vào (bỏ trống = mọi vai trò)
export default function ProtectedRoute({ roles }) {
  const { user, token, loggedOut, logout } = useAuth()
  const location = useLocation()
  const expired = Boolean(token) && isTokenExpired(token)

  useEffect(() => {
    if (expired) logout('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại')
  }, [expired, logout])

  if (!user || expired) {
    // Ghi nhớ trang định vào để đăng nhập xong quay lại (trừ khi người dùng vừa tự đăng xuất)
    return <Navigate to="/login" replace state={loggedOut ? null : { from: location.pathname }} />
  }
  if (roles && !roles.includes(user.role)) return <ForbiddenPage />
  return <Outlet />
}
