import { Alert, Button, Checkbox, Col, Flex, Form, Input, InputNumber, Row, Typography } from 'antd'
import { moneyInputProps } from '../../utils/format'
import { filtersToForm, formToFilters } from '../../utils/searchParams'

const { Text } = Typography

// "Đến" phải >= "Từ" (kiểm tra trước khi gửi; backend cũng báo 400 nếu sai)
function notLessThan(minField, message) {
  return ({ getFieldValue }) => ({
    validator(_, max) {
      const min = getFieldValue(minField)
      if (max === null || max === undefined || min === null || min === undefined || max >= min) return Promise.resolve()
      return Promise.reject(new Error(message))
    },
  })
}

// Form bộ lọc tìm phòng: khu vực, khoảng giá, diện tích, tiện ích.
// filters: bộ lọc đang áp dụng (từ URL); onApply(filters) khi bấm Áp dụng; onReset() khi Xóa bộ lọc.
// Trang cha đặt key theo URL để form nạp lại khi bấm Quay lại/Tiến tới trên trình duyệt.
export default function SearchFilters({ filters, amenities, amenityError, onApply, onReset }) {
  const [form] = Form.useForm()

  return (
    <Form
      form={form}
      layout="vertical"
      initialValues={filtersToForm(filters)}
      // Không tải được tiện ích thì giữ nguyên tiện ích đang lọc trên URL
      onFinish={(values) => onApply(formToFilters({ amenityIds: filtersToForm(filters).amenityIds, ...values }))}
      requiredMark={false}
    >
      <Text strong>Khu vực</Text>
      <Form.Item name="province" label="Tỉnh/Thành phố" rules={[{ max: 100, message: 'Tối đa 100 ký tự' }]}>
        <Input placeholder="VD: Đà Nẵng" allowClear />
      </Form.Item>
      <Form.Item name="district" label="Quận/Huyện" rules={[{ max: 100, message: 'Tối đa 100 ký tự' }]}>
        <Input placeholder="VD: Hải Châu" allowClear />
      </Form.Item>
      <Form.Item name="ward" label="Phường/Xã" rules={[{ max: 100, message: 'Tối đa 100 ký tự' }]}>
        <Input placeholder="VD: Hòa Cường Bắc" allowClear />
      </Form.Item>

      <Text strong>Giá thuê (đ/tháng)</Text>
      <Row gutter={8}>
        <Col span={12}>
          <Form.Item name="minPrice" label="Giá từ">
            <InputNumber min={0} step={500000} precision={0} style={{ width: '100%' }} {...moneyInputProps} />
          </Form.Item>
        </Col>
        <Col span={12}>
          <Form.Item
            name="maxPrice"
            label="Giá đến"
            dependencies={['minPrice']}
            rules={[notLessThan('minPrice', 'Giá đến phải lớn hơn hoặc bằng giá từ')]}
          >
            <InputNumber min={0} step={500000} precision={0} style={{ width: '100%' }} {...moneyInputProps} />
          </Form.Item>
        </Col>
      </Row>

      <Text strong>Diện tích (m²)</Text>
      <Row gutter={8}>
        <Col span={12}>
          <Form.Item name="minArea" label="Diện tích từ">
            <InputNumber min={0} step={5} style={{ width: '100%' }} />
          </Form.Item>
        </Col>
        <Col span={12}>
          <Form.Item
            name="maxArea"
            label="Diện tích đến"
            dependencies={['minArea']}
            rules={[notLessThan('minArea', 'Diện tích đến phải lớn hơn hoặc bằng diện tích từ')]}
          >
            <InputNumber min={0} step={5} style={{ width: '100%' }} />
          </Form.Item>
        </Col>
      </Row>

      <Text strong>Tiện ích (có đủ tất cả mục đã chọn)</Text>
      {amenityError ? (
        <Alert type="warning" showIcon title={amenityError} style={{ margin: '8px 0 24px' }} />
      ) : (
        <Form.Item name="amenityIds" style={{ marginTop: 8 }}>
          <Checkbox.Group style={{ width: '100%' }}>
            <Row gutter={[8, 4]}>
              {amenities.map((amenity) => (
                <Col span={12} key={amenity.id}>
                  <Checkbox value={amenity.id}>{amenity.name}</Checkbox>
                </Col>
              ))}
            </Row>
          </Checkbox.Group>
        </Form.Item>
      )}

      <Flex gap={8}>
        <Button type="primary" htmlType="submit" style={{ flex: 1 }}>
          Áp dụng
        </Button>
        <Button onClick={onReset}>Xóa bộ lọc</Button>
      </Flex>
    </Form>
  )
}
