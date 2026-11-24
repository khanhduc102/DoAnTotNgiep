import { ArrowRight } from 'lucide-react'
import { Link } from 'react-router'
import { useAuth } from '../../context/AuthContext'
import { ROLE_HOME } from '../../utils/roles'
import Icon from '../ui/Icon'
import Logo from '../ui/Logo'
import './site.css'

// Chân trang một màn hình của các trang công khai: hàng 1 lời kết (tiêu đề, một dòng, một nút lớn),
// hàng 2 logo, liên kết và dòng bản quyền, nguồn ảnh.
// cta: { title, text, to, label, accent }; accent: nút màu nhấn (trang chủ, trùng màu nút Tìm phòng ở đầu trang); credits: dòng ghi nguồn ảnh của trang
export default function SiteFooter({ cta, credits }) {
  const { user } = useAuth()

  return (
    <footer className="closing site-closing" aria-labelledby="close-h">
      <div className="wrap site-closing__wrap">
        <div className="site-closing__cta">
          <h2 id="close-h">{cta.title}</h2>
          {cta.text && <p>{cta.text}</p>}
          <Link className={`site-btn site-btn--xl${cta.accent ? ' site-btn--accent' : ''}`} to={cta.to}>
            {cta.label}
            <Icon as={ArrowRight} size={20} />
          </Link>
        </div>
        <div className="site-closing__links">
          <div className="site-closing__brand">
            <Logo />
            <p>Website cho thuê phòng trọ, căn hộ: đăng tin, yêu cầu thuê, hợp đồng và hóa đơn điện nước.</p>
          </div>
          <nav className="site-closing__nav" aria-label="Liên kết chân trang">
            <Link to="/rooms">Tìm phòng</Link>
            {user ? (
              <Link to={ROLE_HOME[user.role]}>Trang của tôi</Link>
            ) : (
              <>
                <Link to="/login">Đăng nhập</Link>
                <Link to="/register">Đăng ký</Link>
                <Link to="/forgot-password">Quên mật khẩu</Link>
              </>
            )}
          </nav>
          <p className="site-closing__legal">
            <span>© 2026 DUCHOME</span>
            <span>{credits}</span>
          </p>
        </div>
      </div>
    </footer>
  )
}
