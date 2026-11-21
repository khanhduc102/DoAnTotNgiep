import { Alert, App, Button, Col, Flex, Form, Input, InputNumber, Modal, Row } from 'antd'
import { Plus, Trash2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { createProperty, updateProperty } from '../../services/propertyService'
import { applyServerErrors } from '../../utils/formErrors'
import { moneyInputProps } from '../../utils/format'
import Icon from '../ui/Icon'
import '../ui/form.css'

const FIELDS = ['name', 'address', 'ward', 'district', 'province', 'electricPrice', 'waterPrice', 'description']
const MAX_FEES = 20

const required = (message) => ({ required: true, whitespace: true, message })
const notNegative = (label) => ({
  validator: (_, value) =>
    value === null || value === undefined || (Number.isInteger(value) && value >= 0)
      ? Promise.resolve()
      : Promise.reject(new Error(`${label} phải là số nguyên không âm`)),
})

// Giá trị form khi sửa: lấy từ nhà trọ đang có (phí dịch vụ chỉ giữ tên, giá, đơn vị)
function toFormValues(property) {
  if (!property) return { serviceFees: [] }
  const { name, address, ward, district, province, description, electricPrice, waterPrice, serviceFees = [] } = property
  return {
    name,
    address,
    ward,
    district,
    province,
    description: description ?? '',
    electricPrice,
    waterPrice,
    serviceFees: serviceFees.map(({ name: feeName, price, unit }) => ({ name: feeName, price, unit })),
  }
}

// Hộp thoại nhà trọ (địa chỉ, giá điện nước, phí dịch vụ).
// Tạo mới: không truyền property, tạo xong gọi onCreated(nhà trọ).
// Sửa (UC-19): truyền property, lưu xong gọi onSaved(nhà trọ đã lưu); đổi địa chỉ thì tin đã duyệt về chờ duyệt.
export default function PropertyFormModal({ open, property, onClose, onCreated, onSaved }) {
  const { message } = App.useApp()
  const [form] = Form.useForm()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const editing = Boolean(property)

  // Mỗi lần mở hộp thoại: đưa form về giá trị ban đầu (trống khi tạo, dữ liệu nhà trọ khi sửa),
  // để lần mở trước (tạo hay sửa nhà trọ khác) không còn sót giá trị
  useEffect(() => {
    if (open) form.resetFields()
  }, [open, property, form])

  // Đóng hộp thoại thì bỏ lỗi của lần lưu trước
  const handleClose = () => {
    setError(null)
    onClose()
  }

  const onFinish = async (values) => {
    setSaving(true)
    setError(null)
    const payload = { ...values, serviceFees: values.serviceFees ?? [] }
    try {
      if (editing) {
        const saved = await updateProperty(property.id, payload)
        if (saved.resubmittedPosts > 0) {
          message.warning(`Đã lưu nhà trọ. Địa chỉ thay đổi nên ${saved.resubmittedPosts} tin đăng đã chuyển về chờ duyệt.`)
        } else {
          message.success(`Đã lưu nhà trọ "${saved.name}"`)
        }
        onSaved(saved)
      } else {
        const created = await createProperty(payload)
        message.success(`Đã tạo nhà trọ "${created.name}"`)
        form.resetFields()
        onCreated(created)
      }
    } catch (err) {
      const mapped = applyServerErrors(form, err, FIELDS)
      // Lỗi phí dịch vụ (vd "Phí dịch vụ thứ 2: ...") hiện ở khung thông báo
      if (err.errors?.serviceFees) setError(err.errors.serviceFees)
      else if (!mapped) setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal
      open={open}
      title={editing ? `Sửa nhà trọ: ${property.name}` : 'Tạo nhà trọ mới'}
      okText={editing ? 'Lưu nhà trọ' : 'Tạo nhà trọ'}
      cancelText="Hủy"
      onOk={() => form.submit()}
      onCancel={handleClose}
      confirmLoading={saving}
      destroyOnHidden
      width={640}
    >
      {editing && (
        <Alert
          type="info"
          showIcon
          style={{ marginBottom: 16 }}
          title="Đổi địa chỉ thì các tin đã duyệt của nhà trọ này sẽ chuyển về chờ duyệt."
          description="Nhà trọ đang có hợp đồng hiệu lực thì không đổi được địa chỉ. Giá điện nước và phí dịch vụ mới áp dụng cho các hóa đơn lập sau."
        />
      )}
      {error && <Alert type="error" title={error} showIcon role="alert" style={{ marginBottom: 16 }} />}
      <Form form={form} layout="vertical" onFinish={onFinish} requiredMark={false} initialValues={toFormValues(property)}>
        <Form.Item name="name" label="Tên nhà trọ" rules={[required('Vui lòng nhập tên nhà trọ'), { max: 191 }]}>
          <Input placeholder="VD: Nhà trọ Hòa Khánh" />
        </Form.Item>
        <Form.Item name="address" label="Số nhà, đường" rules={[required('Vui lòng nhập địa chỉ'), { max: 191 }]}>
          <Input />
        </Form.Item>
        <Row gutter={12}>
          <Col xs={24} sm={8}>
            <Form.Item name="ward" label="Phường/xã" rules={[required('Vui lòng nhập phường/xã')]}>
              <Input />
            </Form.Item>
          </Col>
          <Col xs={24} sm={8}>
            <Form.Item name="district" label="Quận/huyện" rules={[required('Vui lòng nhập quận/huyện')]}>
              <Input />
            </Form.Item>
          </Col>
          <Col xs={24} sm={8}>
            <Form.Item name="province" label="Tỉnh/thành phố" rules={[required('Vui lòng nhập tỉnh/thành phố')]}>
              <Input />
            </Form.Item>
          </Col>
        </Row>
        <Row gutter={12}>
          <Col xs={24} sm={12}>
            <Form.Item
              name="electricPrice"
              label="Giá điện (đ/kWh)"
              rules={[{ required: true, message: 'Vui lòng nhập giá điện' }, notNegative('Giá điện')]}
            >
              <InputNumber style={{ width: '100%' }} precision={0} {...moneyInputProps} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item
              name="waterPrice"
              label="Giá nước (đ/m³)"
              rules={[{ required: true, message: 'Vui lòng nhập giá nước' }, notNegative('Giá nước')]}
            >
              <InputNumber style={{ width: '100%' }} precision={0} {...moneyInputProps} />
            </Form.Item>
          </Col>
        </Row>
        <Form.Item name="description" label="Mô tả (không bắt buộc)" rules={[{ max: 5000, message: 'Mô tả tối đa 5000 ký tự' }]}>
          <Input.TextArea rows={2} />
        </Form.Item>

        <h3 className="dh-form-subheading">Phí dịch vụ hằng tháng</h3>
        <p>Không bắt buộc. VD: Internet 100.000 đ/tháng, gửi xe 100.000 đ/xe.</p>
        <Form.List name="serviceFees">
          {(fields, { add, remove }) => (
            <>
              {fields.map(({ key, name }) => (
                <Flex key={key} gap={8} align="start" wrap>
                  <Form.Item name={[name, 'name']} rules={[required('Nhập tên phí')]} style={{ flex: '2 1 140px' }}>
                    <Input placeholder="Tên phí (Wifi, rác...)" aria-label="Tên phí" />
                  </Form.Item>
                  <Form.Item
                    name={[name, 'price']}
                    rules={[{ required: true, message: 'Nhập giá' }, notNegative('Giá phí')]}
                    style={{ flex: '1 1 110px' }}
                  >
                    <InputNumber style={{ width: '100%' }} placeholder="Giá" aria-label="Giá phí" precision={0} {...moneyInputProps} />
                  </Form.Item>
                  <Form.Item name={[name, 'unit']} rules={[required('Nhập đơn vị')]} style={{ flex: '1 1 90px' }}>
                    <Input placeholder="Đơn vị (tháng, người)" aria-label="Đơn vị tính" />
                  </Form.Item>
                  <Button danger icon={<Icon as={Trash2} size={18} />} onClick={() => remove(name)} aria-label="Xóa phí" />
                </Flex>
              ))}
              {fields.length < MAX_FEES && (
                <Button type="dashed" block icon={<Icon as={Plus} size={18} />} onClick={() => add()}>
                  Thêm phí dịch vụ
                </Button>
              )}
            </>
          )}
        </Form.List>
      </Form>
    </Modal>
  )
}
