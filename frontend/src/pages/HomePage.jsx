import { Button, Col, Form, Row, Select } from 'antd'
import { ArrowRight, BadgeCheck, ReceiptText, RefreshCw, Search, Star } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { creditsFor, imgProps, photosFor } from '../components/auth/authPhotos'
import useRoomTotal from '../components/auth/useRoomTotal'
import AreaFields from '../components/rooms/AreaFields'
import RoomCard from '../components/rooms/RoomCard'
import SiteFooter from '../components/site/SiteFooter'
import SiteHeader from '../components/site/SiteHeader'
import { useMoment } from '../components/site/siteMoments'
import CtaButton from '../components/ui/CtaButton'
import EmptyState from '../components/ui/EmptyState'
import Icon from '../components/ui/Icon'
import { CardGridSkeleton } from '../components/ui/Skeletons'
import { useAuth } from '../context/AuthContext'
import { listRoomLocations, searchRooms } from '../services/roomService'
import { formatNumber } from '../utils/format'
import { PRICE_PRESETS, buildSearch, formToFilters } from '../utils/searchParams'
import '../components/rooms/rooms.css'
import './HomePage.css'

const LATEST_COUNT = 8
// Một hàng 4 phòng mỗi màn hình (máy tính); từ phòng thứ 5 mục dài thành hai màn hình
const ROW_SIZE = 4
const SKELETON_COLS = { xs: 24, sm: 12, lg: 6 }
const SEARCH_COLS = { xs: 24, sm: 12 }
// Mức giá và nút Tìm phòng chung một hàng cả trên điện thoại để nút nằm trong màn hình đầu
const SEARCH_HALF_COLS = { xs: 12, sm: 12 }
const POPULAR_AREA_COUNT = 6

// Ba điểm khác biệt của DUCHOME (đều là chức năng có thật của hệ thống)
const REASONS = [
  {
    icon: BadgeCheck,
    title: 'Tin đăng phòng trọ được kiểm duyệt',
    text: 'Mỗi tin được quản trị viên duyệt trước khi hiển thị, phòng đã cho thuê tự ẩn khỏi kết quả tìm kiếm.',
  },
  {
    icon: ReceiptText,
    title: 'Chi phí thuê phòng rõ ràng từ đầu',
    text: 'Giá thuê, tiền cọc, giá điện nước và phí dịch vụ ghi đủ trên tin; hóa đơn hằng tháng tính theo đúng các mức này.',
  },
  {
    icon: Star,
    title: 'Đánh giá từ người đã thuê',
    text: 'Chỉ người từng có hợp đồng với phòng mới chấm sao và gửi ảnh thực tế, nên nhận xét đáng tin hơn.',
  },
]

// Hàng chữ chạy ngang ở mục "Vì sao chọn DUCHOME": những gì người dùng làm được trên DUCHOME
const FEATURE_WORDS = [
  'Phòng trọ',
  'Căn hộ',
  'Tin đăng được duyệt',
  'Giá điện nước ghi rõ',
  'Yêu cầu thuê trực tuyến',
  'Hợp đồng thuê',
  'Hóa đơn hằng tháng',
  'Đánh giá từ người đã thuê',
  'Ảnh thực tế',
]

// Ảnh GIF 1x1 trong suốt (nguồn thay ảnh đầu trang trên điện thoại)
const BLANK_PIXEL = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'

const PAUSE_LABELS = { Play: 'Chạy', Pause: 'Tạm dừng' }

const PRICE_OPTIONS =PRICE_PRESETS.map(({ value, label }) => ({ value, label }))

// "Khu vực nhiều phòng": các tỉnh/thành đang có nhiều phòng cho thuê nhất, bấm để tìm ngay.
// Một hàng nằm dưới khung ảnh đầu trang. Không có dữ liệu hoặc lỗi thì ẩn cả mục (không chặn trang chủ).
function PopularAreas() {
  const [areas, setAreas] = useState([])

  useEffect(() => {
    let active = true
    listRoomLocations()
      .then((items) => {
        if (!active) return
        const top = [...items].sort((a, b) => b.roomCount - a.roomCount).slice(0, POPULAR_AREA_COUNT)
        setAreas(top)
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [])

  if (areas.length === 0) return null
  return (
    <div className="home-areas">
      <p id="areas-title" className="home-areas__title">
        Khu vực nhiều phòng
      </p>
      <ul className="home-areas__list" aria-labelledby="areas-title">
        {areas.map((area) => (
          <li key={area.name}>
            <Link to={`/rooms?${new URLSearchParams({ province: area.name })}`} className="home-area">
              <span className="home-area__name">{area.name}</span>
              <span className="home-area__count">{area.roomCount} phòng</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  )
}

// Màn hình đầu (hero "film" của skill): khung ảnh lớn, khối nền xanh đậm ở góc dưới trái chứa tiêu đề và
// ô tìm nhanh (UC-11) theo khu vực (tỉnh -> phường đang có phòng) và mức giá, chuyển sang /rooms với bộ lọc
// trên URL; dưới khung là hàng "Khu vực nhiều phòng".
function HomeHero() {
  const navigate = useNavigate()
  const [form] = Form.useForm()
  const total = useRoomTotal()

  const handleSearch = ({ pricePreset, ...values }) => {
    const price = PRICE_PRESETS.find((preset) => preset.value === pricePreset)
    const query = buildSearch({ filters: formToFilters({ ...values, minPrice: price?.min, maxPrice: price?.max }) }).toString()
    navigate(query ? `/rooms?${query}` : '/rooms')
  }

  return (
    <section className="hero hero--film home-hero" id="top" data-enter aria-labelledby="home-title">
      <div className="wrap home-hero__wrap">
        <div className="hero-text home-hero__frame">
          {/* điện thoại (< 640px) ẩn ảnh này (CSS): nguồn 1x1 trong suốt để trình duyệt không tải ảnh 1280px */}
          <picture>
            <source media="(max-width: 639px)" srcSet={BLANK_PIXEL} />
            <img className="home-hero__img" {...imgProps(photosFor('/').hero, '1280px')} fetchPriority="high" decoding="async" />
          </picture>
          <div className="hero__over home-hero__over">
            <div className="home-hero__box">
              <p className="home-hero__fact">
                Phòng trọ, căn hộ cho thuê
                {total ? <span> · {formatNumber(total)} phòng đang cho thuê</span> : null}
              </p>
              <h1 id="home-title" className="home-hero__title">
                Tìm phòng trọ ưng ý, thuê nhanh và minh bạch
              </h1>
              <p className="hero__lead home-hero__lead">
                Xem phòng còn trống, giá điện nước rõ ràng, đánh giá thật của người đã thuê và gửi yêu cầu thuê ngay
                trên DUCHOME.
              </p>
              <Form
                form={form}
                layout="vertical"
                onFinish={handleSearch}
                aria-label="Tìm phòng nhanh"
                className="home-search"
              >
                <Row gutter={16} align="bottom">
                  <AreaFields form={form} colProps={SEARCH_COLS} />
                  <Col {...SEARCH_HALF_COLS}>
                    <Form.Item name="pricePreset" label="Mức giá (đ/tháng)">
                      <Select allowClear placeholder="Mọi mức giá" options={PRICE_OPTIONS} style={{ width: '100%' }} />
                    </Form.Item>
                  </Col>
                  <Col {...SEARCH_HALF_COLS}>
                    <Form.Item>
                      <CtaButton htmlType="submit" block icon={<Icon as={Search} size={18} />}>
                        Tìm phòng
                      </CtaButton>
                    </Form.Item>
                  </Col>
                </Row>
              </Form>
            </div>
          </div>
        </div>
        <PopularAreas />
      </div>
    </section>
  )
}

// "Phòng mới đăng": 8 phòng mới nhất lấy từ API tìm phòng (UC-11, sắp xếp mặc định mới nhất).
// Máy tính: 4 phòng một hàng, mỗi hàng một màn hình (mục cao 1 hoặc 2 màn hình theo số phòng).
function LatestRooms() {
  const [reloadKey, setReloadKey] = useState(0)
  const [result, setResult] = useState(null)

  useEffect(() => {
    let active = true
    searchRooms(new URLSearchParams({ limit: String(LATEST_COUNT) }).toString())
      .then((data) => active && setResult({ key: reloadKey, items: data.items }))
      .catch((error) => active && setResult({ key: reloadKey, error }))
    return () => {
      active = false
    }
  }, [reloadKey])

  const loading = result?.key !== reloadKey
  const items = loading || result.error ? [] : result.items
  const twoScreens = items.length > ROW_SIZE

  let firstRow
  if (loading) {
    firstRow = <CardGridSkeleton count={ROW_SIZE} cols={SKELETON_COLS} />
  } else if (result.error) {
    firstRow = (
      <EmptyState
        tone="error"
        title="Không tải được danh sách phòng"
        description={result.error.message}
        action={
          <Button icon={<Icon as={RefreshCw} size={18} />} onClick={() => setReloadKey((key) => key + 1)}>
            Thử lại
          </Button>
        }
      />
    )
  } else if (items.length === 0) {
    firstRow = (
      <EmptyState title="Chưa có phòng nào đang cho thuê" description="Phòng mới sẽ hiện ở đây ngay khi tin đăng được duyệt." />
    )
  } else {
    firstRow = <RoomGrid rooms={items.slice(0, ROW_SIZE)} />
  }

  return (
    <section
      className={`home-latest${twoScreens ? ' home-latest--2' : ''}`}
      style={{ '--h': twoScreens ? 2 : 1 }}
      aria-labelledby="latest-title"
    >
      <div className="wrap home-latest__wrap">
        <div className="home-latest__group">
          <div className="home-head">
            <h2 id="latest-title">Phòng mới đăng</h2>
            <Link to="/rooms" className="site-link">
              Xem tất cả phòng
              <Icon as={ArrowRight} size={18} />
            </Link>
          </div>
          {firstRow}
        </div>
        {twoScreens && (
          <div className="home-latest__group g2">
            <RoomGrid rooms={items.slice(ROW_SIZE)} />
          </div>
        )}
      </div>
    </section>
  )
}

function RoomGrid({ rooms }) {
  return (
    <ul className="home-latest__grid">
      {rooms.map((room) => (
        <li key={room.id}>
          <RoomCard room={room} />
        </li>
      ))}
    </ul>
  )
}

// "Vì sao chọn DUCHOME": ba lý do bên trái, ảnh bên phải; dưới cùng một hàng chữ chạy ngang chậm
// (moment "marquee-row" của skill: dừng khi rê chuột, có nút tạm dừng; giảm chuyển động: hàng chữ đứng yên).
function Reasons() {
  const marqueeRef = useRef(null)
  useMoment(marqueeRef)

  // Nút tạm dừng do moment tạo có nhãn tiếng Anh (file của kit giữ nguyên): đổi sang tiếng Việt mỗi khi nhãn đổi
  useEffect(() => {
    const root = marqueeRef.current
    const fixLabel = () => {
      const button = root.querySelector('.mo-mq__pause')
      const label = PAUSE_LABELS[button?.getAttribute('aria-label')]
      if (label) button.setAttribute('aria-label', label)
    }
    const observer = new MutationObserver(fixLabel)
    observer.observe(root, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-label'] })
    return () => observer.disconnect()
  }, [])

  return (
    <section className="home-why" aria-labelledby="reasons-title">
      <div className="wrap home-why__grid">
        <div className="home-why__text">
          <h2 id="reasons-title">Vì sao chọn DUCHOME</h2>
          <ul className="home-why__list">
            {REASONS.map((reason) => (
              <li key={reason.title} className="home-reason">
                <span className="home-reason__icon">
                  <Icon as={reason.icon} size={22} />
                </span>
                <h3>{reason.title}</h3>
                <p>{reason.text}</p>
              </li>
            ))}
          </ul>
        </div>
        <figure className="home-why__photo">
          <img {...imgProps(photosFor('/').moment, '(max-width: 639px) 720px, (max-width: 1023px) 100vw, 66vw')} loading="lazy" decoding="async" />
        </figure>
        <div className="home-why__marquee" ref={marqueeRef} data-edge-free data-moment="marquee-row" data-moment-opts='{"speed": 36}'>
          <ul className="mo-mq__track">
            {FEATURE_WORDS.map((word) => (
              <li key={word}>{word}</li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  )
}

// Lời kết ở chân trang theo người xem: khách được mời đăng ký tài khoản chủ trọ, chủ trọ vào thẳng trang đăng tin,
// người thuê và quản trị viên được mời tìm phòng. Nút màu nhấn giống nút Tìm phòng ở đầu trang (một kiểu nút chính).
function closingFor(user, total) {
  const ownerText =
    'Đăng tin miễn phí, nhận yêu cầu thuê, lập hợp đồng và hóa đơn điện nước hằng tháng ngay trên DUCHOME.'
  if (!user) {
    return { title: 'Bạn có phòng trọ cho thuê?', text: ownerText, to: '/register?role=OWNER', label: 'Đăng ký tài khoản chủ trọ', accent: true }
  }
  if (user.role === 'OWNER') {
    return { title: 'Bạn có phòng trọ cho thuê?', text: ownerText, to: '/owner/posts/new', label: 'Đăng tin cho thuê', accent: true }
  }
  return {
    title: 'Tìm phòng trọ còn trống gần bạn',
    text: `${total ? `${formatNumber(total)} phòng đang cho thuê, ` : ''}lọc theo tỉnh, phường, mức giá và diện tích.`,
    to: '/rooms',
    label: 'Tìm phòng trọ',
    accent: true,
  }
}

// Trang chủ công khai, khung trang của skill taste-skill (header cố định, mỗi mục một hoặc hai màn hình, chân
// trang một màn hình), dùng chung header / chân trang với các trang đăng nhập, đăng ký: ô tìm phòng và khu vực
// nhiều phòng, phòng mới đăng, lý do chọn DUCHOME, lời kết theo vai trò.
export default function HomePage() {
  const { user } = useAuth()
  const total = useRoomTotal()

  return (
    <>
      <SiteHeader />
      <main id="noi-dung-chinh" tabIndex={-1} className="site-main home-main">
        <HomeHero />
        <LatestRooms />
        <Reasons />
      </main>
      <SiteFooter cta={closingFor(user, total)} credits={creditsFor('/')} />
    </>
  )
}
