import { Button, Col, Form, Row, Select } from 'antd'
import { ArrowRight, RefreshCw, Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'
import AreaFields from '../components/rooms/AreaFields'
import RoomCard from '../components/rooms/RoomCard'
import CtaButton from '../components/ui/CtaButton'
import EmptyState from '../components/ui/EmptyState'
import Icon from '../components/ui/Icon'
import { CardGridSkeleton } from '../components/ui/Skeletons'
import { searchRooms } from '../services/roomService'
import { PRICE_PRESETS, buildSearch, formToFilters } from '../utils/searchParams'
import '../components/rooms/rooms.css'

const LATEST_COUNT = 8
const LATEST_COLS = { xs: 24, sm: 12, lg: 6 }
const SEARCH_COLS = { xs: 24, md: 7 }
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

// Trang chủ công khai: ô tìm nhanh (UC-11) theo khu vực (tỉnh -> phường đang có phòng) và mức giá,
// chuyển sang /rooms với bộ lọc trên URL; bên dưới là các phòng mới đăng.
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
        <h1 id="home-title" className="dh-home-search__title">
          Tìm phòng trọ, căn hộ phù hợp với bạn
        </h1>
        <p className="dh-home-search__lead">
          Xem phòng còn trống, giá điện nước rõ ràng và gửi yêu cầu thuê ngay trên DUCHOME. Chủ trọ đăng tin, quản lý
          hợp đồng và hóa đơn hằng tháng ở cùng một nơi.
        </p>

        <Form form={form} layout="vertical" onFinish={handleSearch} aria-label="Tìm phòng nhanh">
          <Row gutter={16} align="bottom">
            <AreaFields form={form} colProps={SEARCH_COLS} />
            <Col xs={24} md={5}>
              <Form.Item name="pricePreset" label="Mức giá (đ/tháng)">
                <Select allowClear placeholder="Mọi mức giá" options={PRICE_OPTIONS} style={{ width: '100%' }} />
              </Form.Item>
            </Col>
            <Col xs={24} md={5}>
              <Form.Item>
                <CtaButton htmlType="submit" block icon={<Icon as={Search} size={18} />}>
                  Tìm phòng
                </CtaButton>
              </Form.Item>
            </Col>
          </Row>
        </Form>
      </section>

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
    </>
  )
}
