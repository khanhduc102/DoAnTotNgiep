import Icon from './Icon'
import './form.css'

// Khung thẻ giữa trang cho đăng nhập, đăng ký, quên / đặt lại mật khẩu.
// icon + tone ('default' | 'success' | 'warning'): dùng cho màn kết quả (đã gửi thư, liên kết hết hạn).
export default function AuthCard({ title, description, icon, tone = 'default', footer, wide = false, children }) {
  return (
    <div className={`dh-auth${wide ? ' dh-auth--wide' : ''}`}>
      <section className="dh-auth__card" aria-labelledby="auth-title">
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
      </section>
    </div>
  )
}
