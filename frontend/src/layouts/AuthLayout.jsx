import { ArrowRight, Search } from 'lucide-react'
import { useEffect, useRef } from 'react'
import { Link, Outlet, useLocation } from 'react-router'
import { creditsFor, imgProps, photosFor } from '../components/auth/authPhotos'
import useRoomTotal from '../components/auth/useRoomTotal'
import Icon from '../components/ui/Icon'
import Logo from '../components/ui/Logo'
import { formatNumber } from '../utils/format'
import './AuthLayout.css'

// Bộ chạy moment của skill taste-skill, chép nguyên trong public/assets/moments. Vite không cho mã nguồn
// import file trong public, nên nạp bằng một thẻ <script type="module"> (cách Vite cho phép), một lần mỗi phiên.
let momentsPromise = null
function loadMoments() {
  if (!momentsPromise) {
    window.__momentsManual = true
    momentsPromise = new Promise((resolve, reject) => {
      const script = document.createElement('script')
      script.type = 'module'
      script.textContent =
        "import m from '/assets/moments/moments.js'; window.__dhMoments = m; window.dispatchEvent(new Event('dh-moments'))"
      window.addEventListener('dh-moments', () => resolve(window.__dhMoments), { once: true })
      script.onerror = reject
      document.head.appendChild(script)
    })
  }
  return momentsPromise
}

// Mục giới thiệu (màn hình 2): một ảnh gợn như mặt nước khi rê chuột (moment "liquid-hover").
// Điện thoại, chế độ giảm chuyển động, không có WebGL: ảnh đứng yên. Mount bằng tay vì trang do React vẽ sau khi tải.
function AuthMoment({ photo }) {
  const ref = useRef(null)

  useEffect(() => {
    const el = ref.current
    let active = true
    loadMoments()
      .then((moments) => active && moments.mount(el))
      .then(() => {
        if (active) document.documentElement.dataset.momentsReady = '1'
      })
      .catch(() => {
        // không tải được thì ảnh vẫn hiện như ảnh thường
        el.classList.add('mo-safe')
      })
    return () => {
      active = false
      try {
        el.__moment?.destroy?.()
      } catch {
        // đã gỡ
      }
      delete el.__moment
      delete el.__momentP
      el.removeAttribute('data-moment-mounted')
      el.querySelectorAll('canvas').forEach((canvas) => canvas.remove())
    }
  }, [photo])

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
          <Link className="auth-link" to="/rooms">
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
// Các trang khác của ứng dụng vẫn dùng MainLayout.
export default function AuthLayout() {
  const { pathname } = useLocation()
  const total = useRoomTotal()
  const { moment } = photosFor(pathname)
  const onRegister = pathname === '/register'

  return (
    <>
      <header className="nav auth-nav">
        <div className="wrap auth-nav__bar">
          <a className="skip-link auth-skip" href="#noi-dung-chinh">
            Bỏ qua, tới nội dung chính
          </a>
          <Logo />
          <nav className="auth-nav__links" aria-label="Điều hướng chính">
            <Link className="auth-nav__link" to="/rooms">
              <Icon as={Search} size={18} />
              Tìm phòng
            </Link>
            {onRegister ? (
              <Link className="auth-btn auth-btn--quiet" to="/login">
                Đăng nhập
              </Link>
            ) : (
              <Link className="auth-btn auth-btn--quiet" to="/register">
                Đăng ký
              </Link>
            )}
          </nav>
        </div>
      </header>

      <main id="noi-dung-chinh" tabIndex={-1} className="auth-main">
        <Outlet />
        <AuthMoment photo={moment} />
      </main>

      <footer className="closing auth-closing" aria-labelledby="close-h">
        <div className="wrap auth-closing__wrap">
          <div className="auth-closing__cta">
            <h2 id="close-h">Tìm phòng trọ còn trống gần bạn</h2>
            <p>
              {total ? `${formatNumber(total)} phòng đang cho thuê, ` : ''}lọc theo tỉnh, phường, mức giá và diện tích.
            </p>
            <Link className="auth-btn auth-btn--xl" to="/rooms">
              Tìm phòng trọ
              <Icon as={ArrowRight} size={20} />
            </Link>
          </div>
          <div className="auth-closing__links">
            <div className="auth-closing__brand">
              <Logo />
              <p>Website cho thuê phòng trọ, căn hộ: đăng tin, yêu cầu thuê, hợp đồng và hóa đơn điện nước.</p>
            </div>
            <nav className="auth-closing__nav" aria-label="Liên kết chân trang">
              <Link to="/rooms">Tìm phòng</Link>
              <Link to="/login">Đăng nhập</Link>
              <Link to="/register">Đăng ký</Link>
              <Link to="/forgot-password">Quên mật khẩu</Link>
            </nav>
            <p className="auth-closing__legal">
              <span>© 2026 DUCHOME</span>
              <span>{creditsFor(pathname)}</span>
            </p>
          </div>
        </div>
      </footer>
    </>
  )
}
