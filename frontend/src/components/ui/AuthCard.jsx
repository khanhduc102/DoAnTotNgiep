import { Check } from 'lucide-react'
import KeyIllustration from '../illustrations/KeyIllustration'
import Icon from './Icon'
import './form.css'

const BENEFITS = [
  'Phòng còn trống, giá điện nước và phí dịch vụ ghi rõ',
  'Gửi yêu cầu thuê, xem hợp đồng và hóa đơn trực tuyến',
  'Đánh giá, ảnh thực tế từ người đã thuê phòng',
]

// Khung trang đăng nhập, đăng ký, quên / đặt lại mật khẩu.
// Từ 992px: cột trái là ảnh minh họa + lợi ích khi dùng DUCHOME, cột phải là thẻ form.
// Điện thoại: ảnh thu nhỏ thành dải phía trên thẻ (không có danh sách lợi ích) để form vẫn nằm gần đầu trang.
// icon + tone ('default' | 'success' | 'warning'): dùng cho màn kết quả (đã gửi thư, liên kết hết hạn).
export default function AuthCard({ title, description, icon, tone = 'default', footer, wide = false, children }) {
  return (
    <div className={`dh-auth${wide ? ' dh-auth--wide' : ''}`}>
      <aside className="dh-auth__showcase" aria-label="Giới thiệu DUCHOME">
        <div className="dh-auth__art">
          <KeyIllustration />
        </div>
        <div className="dh-auth__pitch">
          <p className="dh-auth__tagline">Thuê phòng dễ dàng, quản lý nhà trọ gọn gàng</p>
          <ul className="dh-auth__benefits">
            {BENEFITS.map((benefit) => (
              <li key={benefit}>
                <Icon as={Check} size={18} />
                {benefit}
              </li>
            ))}
          </ul>
        </div>
      </aside>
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
