import { ArrowRight } from 'lucide-react'
import { useRef } from 'react'
import { Link, Outlet, useLocation } from 'react-router'
import { creditsFor, imgProps, photosFor } from '../components/auth/authPhotos'
import useRoomTotal from '../components/auth/useRoomTotal'
import SiteFooter from '../components/site/SiteFooter'
import SiteHeader from '../components/site/SiteHeader'
import { useMoment } from '../components/site/siteMoments'
import Icon from '../components/ui/Icon'
import { formatNumber } from '../utils/format'
import './AuthLayout.css'

// Mục giới thiệu (màn hình 2): một ảnh gợn như mặt nước khi rê chuột (moment "liquid-hover").
// Điện thoại, chế độ giảm chuyển động, không có WebGL: ảnh đứng yên. Mount bằng tay vì trang do React vẽ sau khi tải.
function AuthMoment({ photo }) {
  const ref = useRef(null)
  useMoment(ref, [photo])

  return (
    <section className="section auth-moment" aria-labelledby="auth-moment-h">
      <div className="wrap auth-moment__grid">
        <div className="auth-moment__text">
          <h2 id="auth-moment-h">Phòng trọ trên DUCHOME: giá ghi rõ, tin đã duyệt</h2>
          <p>
            Mỗi tin được quản trị viên duyệt trước khi hiện. Giá thuê, tiền cọc, giá điện nước và phí dịch vụ ghi ngay
            trên tin; hóa đơn hằng tháng tính đúng các mức đó.
          </p>
          <p>Chỉ người đã thuê phòng mới được chấm sao và gửi ảnh thực tế.</p>
          <Link className="site-link" to="/rooms">
            Xem phòng đang cho thuê
            <Icon as={ArrowRight} size={18} />
          </Link>
        </div>
        <figure className="auth-moment__photo" ref={ref} key={photo} data-moment="liquid-hover" data-moment-opts='{"strength": 0.7}'>
          <img {...imgProps(photo, '(max-width: 1023px) 100vw, 80vw')} loading="lazy" decoding="async" />
        </figure>
      </div>
    </section>
  )
}

// Khung riêng cho các trang đăng nhập, đăng ký, quên / đặt lại mật khẩu, theo cấu trúc trang của skill
// taste-skill: header.nav cố định, main gồm các section cao đúng một màn hình, footer.closing một màn hình.
// Header, chân trang dùng chung với trang chủ (components/site). Các trang khác của ứng dụng vẫn dùng MainLayout.
export default function AuthLayout() {
  const { pathname } = useLocation()
  const total = useRoomTotal()
  const { moment } = photosFor(pathname)

  return (
    <>
      <SiteHeader />
      <main id="noi-dung-chinh" tabIndex={-1} className="site-main">
        <Outlet />
        <AuthMoment photo={moment} />
      </main>
      <SiteFooter
        cta={{
          title: 'Tìm phòng trọ còn trống gần bạn',
          text: `${total ? `${formatNumber(total)} phòng đang cho thuê, ` : ''}lọc theo tỉnh, phường, mức giá và diện tích.`,
          to: '/rooms',
          label: 'Tìm phòng trọ',
        }}
        credits={creditsFor(pathname)}
      />
    </>
  )
}
