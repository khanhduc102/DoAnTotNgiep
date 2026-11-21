import { Checkbox, Col, Form, Input, InputNumber, Row } from 'antd'
import { moneyInputProps } from '../../utils/format'
import ImageUploadField from '../common/ImageUploadField'

const MAX_IMAGES = 10

// Kiểm tra số giống backend (RoomService.validateRoom); không đặt min cho InputNumber để vẫn báo lỗi khi nhập sai
const numberRule = (label, { integer = false, min, inclusive = false }) => ({
  validator: (_, value) => {
    if (value === null || value === undefined) return Promise.resolve()
    if (integer && !Number.isInteger(value)) return Promise.reject(new Error(`${label} phải là số nguyên`))
    const ok = inclusive ? value >= min : value > min
    if (ok) return Promise.resolve()
    return Promise.reject(new Error(min === 0 && inclusive ? `${label} không được âm` : `${label} phải là số dương`))
  },
})

const imagesRule = {
  validator: (_, value) => {
    const total = (value?.existing?.length ?? 0) + (value?.files?.length ?? 0)
    return total <= MAX_IMAGES ? Promise.resolve() : Promise.reject(new Error(`Tối đa ${MAX_IMAGES} ảnh mỗi phòng`))
  },
}

// Các ô thông tin phòng, dùng chung cho trang Đăng tin và ngăn kéo Sửa tin.
// Tên ô: code, area, price, deposit, maxOccupants, roomDescription, amenityIds, images
export default function RoomFields({ amenities, disabled = false }) {
  return (
    <>
      <Row gutter={12}>
        <Col xs={24} sm={12}>
          <Form.Item
            name="code"
            label="Mã / tên phòng"
            rules={[
              { required: true, whitespace: true, message: 'Vui lòng nhập mã phòng' },
              { max: 50, message: 'Mã phòng tối đa 50 ký tự' },
            ]}
          >
            <Input placeholder="VD: P101" disabled={disabled} />
          </Form.Item>
        </Col>
        <Col xs={24} sm={12}>
          <Form.Item
            name="area"
            label="Diện tích (m²)"
            rules={[{ required: true, message: 'Vui lòng nhập diện tích' }, numberRule('Diện tích', { min: 0 })]}
          >
            <InputNumber style={{ width: '100%' }} step={0.5} disabled={disabled} />
          </Form.Item>
        </Col>
        <Col xs={24} sm={8}>
          <Form.Item
            name="price"
            label="Giá thuê (đ/tháng)"
            rules={[{ required: true, message: 'Vui lòng nhập giá thuê' }, numberRule('Giá thuê', { integer: true, min: 0 })]}
          >
            <InputNumber style={{ width: '100%' }} {...moneyInputProps} disabled={disabled} />
          </Form.Item>
        </Col>
        <Col xs={24} sm={8}>
          <Form.Item
            name="deposit"
            label="Tiền cọc (đ)"
            rules={[
              { required: true, message: 'Vui lòng nhập tiền cọc' },
              numberRule('Tiền cọc', { integer: true, min: 0, inclusive: true }),
            ]}
          >
            <InputNumber style={{ width: '100%' }} {...moneyInputProps} disabled={disabled} />
          </Form.Item>
        </Col>
        <Col xs={24} sm={8}>
          <Form.Item
            name="maxOccupants"
            label="Số người tối đa"
            rules={[
              { required: true, message: 'Vui lòng nhập số người tối đa' },
              numberRule('Số người tối đa', { integer: true, min: 1, inclusive: true }),
            ]}
          >
            <InputNumber style={{ width: '100%' }} disabled={disabled} />
          </Form.Item>
        </Col>
      </Row>
      <Form.Item name="roomDescription" label="Mô tả phòng (không bắt buộc)" rules={[{ max: 5000, message: 'Mô tả tối đa 5000 ký tự' }]}>
        <Input.TextArea rows={3} disabled={disabled} placeholder="Nội thất, hướng phòng, giờ giấc..." />
      </Form.Item>
      <Form.Item name="amenityIds" label="Tiện ích">
        <Checkbox.Group
          className="dh-check-grid"
          disabled={disabled}
          options={amenities.map((amenity) => ({ label: amenity.name, value: amenity.id }))}
        />
      </Form.Item>
      <Form.Item name="images" label="Ảnh phòng" rules={[imagesRule]} style={{ marginBottom: 0 }}>
        <ImageUploadField maxCount={MAX_IMAGES} disabled={disabled} />
      </Form.Item>
    </>
  )
}
