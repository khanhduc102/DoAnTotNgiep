import { House } from 'lucide-react'
import { useLocation } from 'react-router'
import { imgProps, photosFor } from '../auth/authPhotos'
import useRoomTotal from '../auth/useRoomTotal'
import { formatNumber } from '../../utils/format'
import Icon from './Icon'
import './form.css'

// Màn hình đầu của các trang đăng nhập, đăng ký, quên / đặt lại mật khẩu (nằm trong AuthLayout):
// từ 1024px form bên trái (tiêu đề trên lề trái nội dung), ảnh của trang bên phải, cao đúng một màn hình;
// điện thoại: chỉ form (ảnh ẩn để nút chính nằm trong màn hình đầu).
// Phần chữ và form hiện ra một lần khi mở trang (data-enter); ảnh không ẩn, chỉ lắng từ 1.05 về 1.
// icon + tone ('default' | 'success' | 'warning'): dùng cho màn kết quả (đã gửi thư, liên kết hết hạn).
export default function AuthCard({ title, description, icon, tone = 'default', footer, wide = false, children }) {
  const { pathname } = useLocation()
  const total = useRoomTotal()
  const { hero } = photosFor(pathname)

  return (
    <section className={`hero hero--split auth-hero${wide ? ' auth-hero--wide' : ''}`} id="top" data-enter aria-labelledby="auth-title">
      <div className="wrap">
        <div className="hero-text auth-hero__grid">
        <div className="hero__text auth-hero__form">
          <p className="dh-auth__fact">
            <Icon as={House} size={18} />
            {total ? `${formatNumber(total)} phòng đang cho thuê trên DUCHOME` : 'Phòng trọ, căn hộ cho thuê'}
          </p>
          {icon && (
            <span className={`dh-auth__icon dh-auth__icon--${tone}`}>
              <Icon as={icon} size={28} />
            </span>
          )}
          <h1 id="auth-title" className="dh-auth__title">
            {title}
          </h1>
          {description && <p className="dh-auth__description">{description}</p>}
          <div className="dh-auth__body">{children}</div>
          {footer && <p className="dh-auth__footer">{footer}</p>}
        </div>
        <div className="hero__media auth-hero__photo">
          <img {...imgProps(hero, '(max-width: 1023px) 100vw, 80vw')} fetchPriority="high" decoding="async" />
        </div>
        </div>
      </div>
    </section>
  )
}
