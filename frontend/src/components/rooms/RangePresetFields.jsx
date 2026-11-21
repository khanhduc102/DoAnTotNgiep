import { Col, Form, InputNumber, Row, Select } from 'antd'
import { CUSTOM_RANGE } from '../../utils/searchParams'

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

// Chọn khoảng giá / diện tích theo mốc có sẵn, hoặc "Tùy chọn" để tự nhập từ - đến.
// Mốc lưu ở trường presetName (không gửi lên API); giá trị thật nằm ở minName, maxName.
export default function RangePresetFields({
  form,
  presets,
  presetName,
  minName,
  maxName,
  label,
  anyLabel,
  minLabel,
  maxLabel,
  orderMessage,
  inputProps,
}) {
  const preset = Form.useWatch(presetName, form)

  const handlePreset = (value) => {
    if (value === CUSTOM_RANGE) return
    const chosen = presets.find((item) => item.value === value)
    form.setFieldsValue({ [minName]: chosen?.min, [maxName]: chosen?.max })
  }

  const options = [
    ...presets.map(({ value, label: text }) => ({ value, label: text })),
    { value: CUSTOM_RANGE, label: 'Tùy chọn (tự nhập)' },
  ]

  return (
    <>
      <Form.Item name={presetName} label={label}>
        <Select allowClear placeholder={anyLabel} options={options} onChange={handlePreset} style={{ width: '100%' }} />
      </Form.Item>
      {/* Hai ô luôn nằm trong form để gửi giá trị của mốc đã chọn; chỉ hiện khi chọn "Tùy chọn".
          Ẩn bằng div bọc ngoài: thuộc tính hidden đặt thẳng lên Row bị display:flex của Row đè mất */}
      <div hidden={preset !== CUSTOM_RANGE}>
        <Row gutter={8}>
          <Col span={12}>
            <Form.Item name={minName} label={minLabel}>
              <InputNumber min={0} style={{ width: '100%' }} {...inputProps} />
            </Form.Item>
          </Col>
          <Col span={12}>
            <Form.Item name={maxName} label={maxLabel} dependencies={[minName]} rules={[notLessThan(minName, orderMessage)]}>
              <InputNumber min={0} style={{ width: '100%' }} {...inputProps} />
            </Form.Item>
          </Col>
        </Row>
      </div>
    </>
  )
}
