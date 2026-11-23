import { Button, Col, Form, Row, Select } from 'antd'
import { ArrowRight, BadgeCheck, MapPin, ReceiptText, RefreshCw, Search, Star } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import CityIllustration from '../components/illustrations/CityIllustration'
import KeyIllustration from '../components/illustrations/KeyIllustration'
import AreaFields from '../components/rooms/AreaFields'
import RoomCard from '../components/rooms/RoomCard'
import CtaButton from '../components/ui/CtaButton'
import EmptyState from '../components/ui/EmptyState'
import Icon from '../components/ui/Icon'
import { CardGridSkeleton } from '../components/ui/Skeletons'
import { useAuth } from '../context/AuthContext'
import { listRoomLocations, searchRooms } from '../services/roomService'
import { PRICE_PRESETS, buildSearch, formToFilters } from '../utils/searchParams'
import '../components/rooms/rooms.css'

const LATEST_COUNT = 8
const LATEST_COLS = { xs: 24, sm: 12, lg: 6 }
const SEARCH_COLS = { xs: 24, sm: 12 }
const POPULAR_AREA_COUNT = 6

// Ba điểm khác biệt của DUCHOME (đều là chức năng có thật của hệ thống)
const REASONS = [
  {
    icon: BadgeCheck,
    title: 'Tin đăng được kiểm duyệt',
    text: 'Mỗi tin được quản trị viên duyệt trước khi hiển thị, phòng đã cho thuê tự ẩn khỏi kết quả tìm kiếm.',
  },
  {
    icon: ReceiptText,
    title: 'Chi phí rõ ràng từ đầu',
    text: 'Giá thuê, tiền cọc, giá điện nước và phí dịch vụ ghi đủ trên tin; hóa đơn hằng tháng tính theo đúng các mức này.',
  },
  {
    icon: Star,
    title: 'Đánh giá từ người đã thuê',
    text: 'Chỉ người từng có hợp đồng với phòng mới chấm sao và gửi ảnh thực tế, nên nhận xét đáng tin hơn.',
  },
]
const PRICE_OPTIONS = PRICE_PRESETS.map(({ value, label }) => ({ value, label }))

// "Phòng mới đăng": 8 phòng mới nhất lấy từ API tìm phòng (UC-11, sắp xếp mặc định mới nhất)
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

  if (result?.key !== reloadKey) return <CardGridSkeleton count={LATEST_COUNT} cols={LATEST_COLS} />
  if (result.error) {
    return (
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
  }
  if (result.items.length === 0) {
    return <EmptyState title="Chưa có phòng nào đang cho thuê" description="Phòng mới sẽ hiện ở đây ngay khi tin đăng được duyệt." />
  }
  return (
    <Row gutter={[16, 16]}>
      {result.items.map((room) => (
        <Col key={room.id} {...LATEST_COLS}>
          <RoomCard room={room} />
        </Col>
      ))}
    </Row>
  )
}

// "Khu vực nhiều phòng": các tỉnh/thành đang có nhiều phòng cho thuê nhất, bấm để tìm ngay.
// Không có dữ liệu hoặc lỗi thì ẩn cả mục (không chặn trang chủ).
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
    <section aria-labelledby="areas-title">
      <div className="dh-section-heading">
        <h2 id="areas-title">Khu vực nhiều phòng</h2>
      </div>
      <ul className="dh-area-list">
        {areas.map((area) => (
          <li key={area.name}>
            <Link to={`/rooms?${new URLSearchParams({ province: area.name })}`} className="dh-area-link">
              <Icon as={MapPin} size={20} />
              <span className="dh-area-link__name">{area.name}</span>
              <span className="dh-area-link__count">{area.roomCount} phòng</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}

// Khối mời chủ trọ đăng tin: khách thì mời đăng ký tài khoản chủ trọ, chủ trọ thì vào thẳng trang đăng tin.
// Người thuê và quản trị viên không thấy khối này.
function OwnerInvite() {
  const { user } = useAuth()
  if (user && user.role !== 'OWNER') return null
  const target = user ? '/owner/posts/new' : '/register?role=OWNER'
  return (
    <section className="dh-owner-invite" aria-labelledby="owner-title">
      <div className="dh-owner-invite__art">
        <KeyIllustration />
      </div>
      <div className="dh-owner-invite__body">
        <h2 id="owner-title">Bạn có phòng trọ cho thuê?</h2>
        <p>
          Đăng tin miễn phí, nhận yêu cầu thuê, lập hợp đồng và hóa đơn điện nước hằng tháng ngay trên DUCHOME. Theo dõi
          phòng nào còn trống, phòng nào đã có người thuê ở một nơi.
        </p>
        <Link to={target} className="dh-owner-invite__link">
          {user ? 'Đăng tin cho thuê' : 'Đăng ký tài khoản chủ trọ'}
          <Icon as={ArrowRight} size={18} />
        </Link>
      </div>
    </section>
  )
}

// Trang chủ công khai: ảnh minh họa + ô tìm nhanh (UC-11) theo khu vực (tỉnh -> phường đang có phòng) và mức giá,
// chuyển sang /rooms với bộ lọc trên URL; tiếp theo là khu vực nhiều phòng, phòng mới đăng, lý do chọn DUCHOME
// và lời mời chủ trọ.
export default function HomePage() {
  const navigate = useNavigate()
  const [form] = Form.useForm()

  const handleSearch = ({ pricePreset, ...values }) => {
    const price = PRICE_PRESETS.find((preset) => preset.value === pricePreset)
    const query = buildSearch({ filters: formToFilters({ ...values, minPrice: price?.min, maxPrice: price?.max }) }).toString()
    navigate(query ? `/rooms?${query}` : '/rooms')
  }

  return (
    <>
      <section className="dh-home-search" aria-labelledby="home-title">
        <div className="dh-home-search__art">
          <CityIllustration />
        </div>
        <div className="dh-home-search__main">
          <p className="dh-home-search__eyebrow">Phòng trọ, căn hộ cho thuê</p>
          <h1 id="home-title" className="dh-home-search__title">
            Tìm phòng trọ ưng ý, thuê nhanh và minh bạch
          </h1>
          <p className="dh-home-search__lead">
            Xem phòng còn trống, giá điện nước rõ ràng, đánh giá thật của người đã thuê và gửi yêu cầu thuê ngay trên
            DUCHOME.
          </p>

          <Form form={form} layout="vertical" onFinish={handleSearch} aria-label="Tìm phòng nhanh">
            <Row gutter={16} align="bottom">
              <AreaFields form={form} colProps={SEARCH_COLS} />
              <Col xs={24} sm={12}>
                <Form.Item name="pricePreset" label="Mức giá (đ/tháng)">
                  <Select allowClear placeholder="Mọi mức giá" options={PRICE_OPTIONS} style={{ width: '100%' }} />
                </Form.Item>
              </Col>
              <Col xs={24} sm={12}>
                <Form.Item>
                  <CtaButton htmlType="submit" block icon={<Icon as={Search} size={18} />}>
                    Tìm phòng
                  </CtaButton>
                </Form.Item>
              </Col>
            </Row>
          </Form>
        </div>
      </section>

      <PopularAreas />

      <section aria-labelledby="latest-title">
        <div className="dh-section-heading">
          <h2 id="latest-title">Phòng mới đăng</h2>
          <Link to="/rooms" className="dh-text-link">
            Xem tất cả phòng
            <Icon as={ArrowRight} size={18} />
          </Link>
        </div>
        <LatestRooms />
      </section>

      <section aria-labelledby="reasons-title">
        <div className="dh-section-heading">
          <h2 id="reasons-title">Vì sao chọn DUCHOME</h2>
        </div>
        <ul className="dh-reasons">
          {REASONS.map((reason) => (
            <li key={reason.title} className="dh-reason">
              <span className="dh-reason__icon">
                <Icon as={reason.icon} size={24} />
              </span>
              <h3>{reason.title}</h3>
              <p>{reason.text}</p>
            </li>
          ))}
        </ul>
      </section>

      <OwnerInvite />
    </>
  )
}
