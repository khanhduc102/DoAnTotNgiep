import { LogOut, Search } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router'
import { useAuth } from '../../context/AuthContext'
import { ROLE_HOME } from '../../utils/roles'
import Icon from '../ui/Icon'
import Logo from '../ui/Logo'
import './site.css'

// Header của các trang công khai (trang chủ, đăng nhập, đăng ký, quên / đặt lại mật khẩu): cố định, logo bên
// trái, bên phải: Tìm phòng; khách: Đăng nhập, Đăng ký (không hiện liên kết tới chính trang đang mở);
// đã đăng nhập: Đăng xuất, Trang của tôi (trang chủ theo vai trò). Nút cuối nằm trên lề phải.
export default function SiteHeader() {
  const { user, logout } = useAuth()
  const { pathname } = useLocation()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  let actions
  if (user) {
    actions = (
      <>
        <button type="button" className="site-nav__link site-nav__link--icon" onClick={handleLogout}>
          <Icon as={LogOut} size={18} />
          <span className="site-nav__text">Đăng xuất</span>
        </button>
        <Link className="site-btn site-btn--quiet" to={ROLE_HOME[user.role]}>
          Trang của tôi
        </Link>
      </>
    )
  } else if (pathname === '/register') {
    actions = (
      <Link className="site-btn site-btn--quiet" to="/login">
        Đăng nhập
      </Link>
    )
  } else {
    actions = (
      <>
        {pathname !== '/login' && (
          <Link className="site-nav__link" to="/login">
            Đăng nhập
          </Link>
        )}
        <Link className="site-btn site-btn--quiet" to="/register">
          Đăng ký
        </Link>
      </>
    )
  }

  return (
    <header className="nav site-nav">
      <div className="wrap site-nav__bar">
        <a className="skip-link site-skip" href="#noi-dung-chinh">
          Bỏ qua, tới nội dung chính
        </a>
        <Logo />
        <nav className="site-nav__links" aria-label="Điều hướng chính">
          <Link className="site-nav__link site-nav__link--search" to="/rooms">
            <Icon as={Search} size={18} />
            Tìm phòng
          </Link>
          {actions}
        </nav>
      </div>
    </header>
  )
}
