import { Button, Card, Col, Form, Input, InputNumber, Row, Typography } from 'antd'
import { useNavigate } from 'react-router'
import { moneyInputProps } from '../utils/format'
import { buildSearch, formToFilters } from '../utils/searchParams'

const { Title, Paragraph } = Typography

// Trang chủ công khai: ô tìm nhanh (UC-11) theo khu vực và giá tối đa, chuyển sang /rooms với bộ lọc trên URL
export default function HomePage() {
  const navigate = useNavigate()

  const handleSearch = (values) => {
    const query = buildSearch({ filters: formToFilters(values) }).toString()
    navigate(query ? `/rooms?${query}` : '/rooms')
  }

  return (
    <Card>
      <Title level={2}>Tìm phòng trọ, căn hộ phù hợp với bạn</Title>
      <Paragraph>
        DUCHOME giúp người thuê tìm phòng và gửi yêu cầu thuê trực tuyến, giúp chủ trọ đăng tin, quản lý hợp đồng
        và hóa đơn điện nước hằng tháng.
      </Paragraph>

      <Form layout="vertical" onFinish={handleSearch} aria-label="Tìm phòng nhanh">
        <Row gutter={12} align="bottom">
          <Col xs={24} md={7}>
            <Form.Item name="province" label="Tỉnh/Thành phố" rules={[{ max: 100, message: 'Tối đa 100 ký tự' }]}>
              <Input placeholder="VD: Đà Nẵng" allowClear />
            </Form.Item>
          </Col>
          <Col xs={24} md={7}>
            <Form.Item name="district" label="Quận/Huyện" rules={[{ max: 100, message: 'Tối đa 100 ký tự' }]}>
              <Input placeholder="VD: Hải Châu" allowClear />
            </Form.Item>
          </Col>
          <Col xs={24} md={6}>
            <Form.Item name="maxPrice" label="Giá tối đa (đ/tháng)">
              <InputNumber min={0} step={500000} precision={0} style={{ width: '100%' }} {...moneyInputProps} />
            </Form.Item>
          </Col>
          <Col xs={24} md={4}>
            <Form.Item>
              <Button type="primary" htmlType="submit" block>
                Tìm phòng
              </Button>
            </Form.Item>
          </Col>
        </Row>
      </Form>
    </Card>
  )
}
