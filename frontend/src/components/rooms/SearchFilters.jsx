import { Alert, Button, Checkbox, Col, Flex, Form, InputNumber, Row } from 'antd'
import { moneyInputProps } from '../../utils/format'
import { AREA_PRESETS, PRICE_PRESETS, filtersToForm, formToFilters } from '../../utils/searchParams'
import AreaFields from './AreaFields'
import RangePresetFields from './RangePresetFields'

// Form bộ lọc tìm phòng: khu vực (chọn tỉnh -> phường đang có phòng), mức giá, diện tích, số người ở, tiện ích.
// filters: bộ lọc đang áp dụng (từ URL); onApply(filters) khi bấm Áp dụng; onReset() khi Xóa bộ lọc.
// Trang cha đặt key theo URL để form nạp lại khi bấm Quay lại/Tiến tới trên trình duyệt.
export default function SearchFilters({ filters, amenities, amenityError, onApply, onReset }) {
  const [form] = Form.useForm()

  // Không tải được tiện ích thì giữ nguyên tiện ích đang lọc trên URL. Quận/huyện từ liên kết cũ
  // (không còn ô nhập) được giữ lại, xóa bằng thẻ bộ lọc phía trên danh sách.
  const handleFinish = (values) =>
    onApply(formToFilters({ amenityIds: filtersToForm(filters).amenityIds, district: filters.district, ...values }))

  return (
    <Form form={form} layout="vertical" initialValues={filtersToForm(filters)} onFinish={handleFinish} requiredMark={false}>
      <fieldset className="dh-filter-group">
        <legend>Khu vực</legend>
        <AreaFields form={form} />
      </fieldset>

      <fieldset className="dh-filter-group">
        <legend>Giá thuê (đ/tháng)</legend>
        <RangePresetFields
          form={form}
          presets={PRICE_PRESETS}
          presetName="pricePreset"
          minName="minPrice"
          maxName="maxPrice"
          label="Mức giá"
          anyLabel="Mọi mức giá"
          minLabel="Giá từ"
          maxLabel="Giá đến"
          orderMessage="Giá đến phải lớn hơn hoặc bằng giá từ"
          inputProps={{ step: 500000, precision: 0, ...moneyInputProps }}
        />
      </fieldset>

      <fieldset className="dh-filter-group">
        <legend>Diện tích (m²)</legend>
        <RangePresetFields
          form={form}
          presets={AREA_PRESETS}
          presetName="areaPreset"
          minName="minArea"
          maxName="maxArea"
          label="Diện tích"
          anyLabel="Mọi diện tích"
          minLabel="Diện tích từ"
          maxLabel="Diện tích đến"
          orderMessage="Diện tích đến phải lớn hơn hoặc bằng diện tích từ"
          inputProps={{ step: 5 }}
        />
      </fieldset>

      <fieldset className="dh-filter-group">
        <legend>Số người ở</legend>
        <Form.Item name="minOccupants" label="Phòng ở được từ" extra="Bỏ trống nếu không cần lọc">
          <InputNumber min={1} max={20} precision={0} suffix="người" placeholder="Ví dụ: 2" style={{ width: '100%' }} />
        </Form.Item>
      </fieldset>

      <fieldset className="dh-filter-group">
        <legend>Tiện ích (có đủ tất cả mục đã chọn)</legend>
        {amenityError ? (
          <Alert type="warning" showIcon title={amenityError} style={{ marginBottom: 24 }} />
        ) : (
          <Form.Item name="amenityIds">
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
      </fieldset>

      <Flex gap={8}>
        <Button type="primary" htmlType="submit" style={{ flex: 1 }}>
          Áp dụng
        </Button>
        <Button onClick={onReset}>Xóa bộ lọc</Button>
      </Flex>
    </Form>
  )
}
