import { Alert, App, Button, Col, Descriptions, Form, InputNumber, Modal, Row, Select, Typography } from 'antd'
import { useState } from 'react'
import { createInvoice, updateInvoice } from '../../services/invoiceService'
import { applyServerErrors } from '../../utils/formErrors'
import { useIsPhone } from '../../hooks/useResponsive'
import { formatMoney } from '../../utils/format'
import { invoiceMonthRange, monthKey } from '../../utils/invoiceMonths'
import MoneyText from '../ui/MoneyText'
import '../ui/form.css'

const { Text } = Typography

const FIELDS = ['month', 'year', 'electricOld', 'electricNew', 'waterOld', 'waterNew']
const number = new Intl.NumberFormat('vi-VN')

// 12 tháng của năm đang chọn; tháng ngoài khoảng được lập thì mờ đi
function monthOptions(range, year) {
  return Array.from({ length: 12 }, (_, i) => {
    const key = monthKey(i + 1, year)
    const disabled = Boolean(range) && (key < monthKey(range.from.month, range.from.year) || key > monthKey(range.to.month, range.to.year))
    return { value: i + 1, label: `Tháng ${i + 1}`, disabled }
  })
}

// Tháng đã chọn phải nằm trong khoảng được lập (máy chủ cũng kiểm tra lại)
function withinRange(range) {
  return ({ getFieldValue }) => ({
    validator(_, month) {
      const year = getFieldValue('year')
      if (!range || !month || !year) return Promise.resolve()
      const key = monthKey(month, year)
      if (key >= monthKey(range.from.month, range.from.year) && key <= monthKey(range.to.month, range.to.year)) return Promise.resolve()
      return Promise.reject(
        new Error(`Chỉ lập được từ tháng ${range.from.month}/${range.from.year} đến tháng ${range.to.month}/${range.to.year}`),
      )
    },
  })
}

// Chỉ số mới phải >= chỉ số cũ (máy chủ cũng kiểm tra lại)
function notBelow(oldField, label) {
  return ({ getFieldValue }) => ({
    validator(_, value) {
      const old = getFieldValue(oldField)
      if (value === null || value === undefined || old === null || old === undefined || value >= old) return Promise.resolve()
      return Promise.reject(new Error(`${label} mới phải lớn hơn hoặc bằng chỉ số cũ (${number.format(old)})`))
    },
  })
}

const readingInput = (disabled) => <InputNumber min={0} precision={0} disabled={disabled} style={{ width: '100%' }} />

// UC-05: lập hóa đơn (invoice = null) hoặc sửa hóa đơn mới nhất chưa thanh toán (invoice = chi tiết hóa đơn).
// Chỉ số cũ tự lấy từ chỉ số mới của tháng trước; tháng đầu của hợp đồng thì nhập tay (chỉ số lúc bàn giao).
// Bảng xem trước tính tiền ngay khi gõ theo đơn giá của nhà trọ và giá trên hợp đồng.
export default function InvoiceFormModal({ contract, invoice, onClose, onSaved }) {
  const { message } = App.useApp()
  const isPhone = useIsPhone()
  const [form] = Form.useForm()
  const [submitting, setSubmitting] = useState(false)
  const editing = Boolean(invoice)
  const firstMonth = editing ? invoice.reading.firstMonth : !contract.latestReading
  // Lập mới: mặc định tháng sớm nhất được lập. Thẻ hợp đồng đã khóa nút khi không còn tháng nào.
  const monthRange = editing ? null : invoiceMonthRange(contract)
  const range = monthRange?.from ? monthRange : null
  const now = new Date()
  const defaultMonth = range ? range.from : { month: now.getMonth() + 1, year: now.getFullYear() }

  const initialValues = editing
    ? {
        month: invoice.month,
        year: invoice.year,
        electricOld: invoice.reading.electricOld,
        electricNew: invoice.reading.electricNew,
        waterOld: invoice.reading.waterOld,
        waterNew: invoice.reading.waterNew,
      }
    : {
        ...defaultMonth,
        electricOld: contract.latestReading?.electricNew,
        waterOld: contract.latestReading?.waterNew,
      }

  const values = Form.useWatch([], form) ?? initialValues
  const used = (oldValue, newValue) =>
    typeof oldValue === 'number' && typeof newValue === 'number' && newValue >= oldValue ? newValue - oldValue : null
  const electricUsed = used(values.electricOld, values.electricNew)
  const waterUsed = used(values.waterOld, values.waterNew)
  const { property } = contract
  const electricAmount = electricUsed === null ? null : electricUsed * property.electricPrice
  const waterAmount = waterUsed === null ? null : waterUsed * property.waterPrice
  const total =
    electricAmount === null || waterAmount === null ? null : contract.price + electricAmount + waterAmount + property.serviceFeeTotal

  const handleFinish = async (formValues) => {
    const readings = {
      electricNew: formValues.electricNew,
      waterNew: formValues.waterNew,
      ...(firstMonth && { electricOld: formValues.electricOld, waterOld: formValues.waterOld }),
    }
    setSubmitting(true)
    try {
      const saved = editing
        ? await updateInvoice(invoice.id, readings)
        : await createInvoice({ contractId: contract.id, month: formValues.month, year: formValues.year, ...readings })
      message.success(editing ? 'Đã cập nhật hóa đơn' : `Đã lập hóa đơn tháng ${saved.month}/${saved.year}`)
      onSaved(saved)
    } catch (err) {
      if (!applyServerErrors(form, err, FIELDS)) message.error(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    // Nút nằm trong form (không dùng footer của Modal) để nhấn Enter ở ô nhập cũng gửi được
    <Modal
      open
      title={editing ? `Sửa hóa đơn tháng ${invoice.month}/${invoice.year}` : 'Lập hóa đơn điện nước'}
      footer={null}
      onCancel={onClose}
      width={620}
    >
      <Text type="secondary">
        {contract.code} — Phòng {contract.room.code} · {property.name} · {contract.tenant.fullName}
      </Text>
      {firstMonth && (
        <Alert
          type="info"
          showIcon
          style={{ margin: '12px 0' }}
          title="Tháng đầu của hợp đồng: nhập chỉ số điện, nước lúc bàn giao phòng làm chỉ số cũ."
        />
      )}
      <Form form={form} layout="vertical" initialValues={initialValues} onFinish={handleFinish} requiredMark={false} style={{ marginTop: 12 }}>
        <Row gutter={12}>
          <Col xs={24} sm={12}>
            <Form.Item
              name="month"
              label="Tháng"
              dependencies={['year']}
              rules={[{ required: true, message: 'Chọn tháng' }, withinRange(range)]}
            >
              <Select options={monthOptions(range, values.year)} disabled={editing} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item name="year" label="Năm" rules={[{ required: true, message: 'Nhập năm' }]}>
              <InputNumber
                min={range ? range.from.year : 2000}
                max={range ? range.to.year : 2100}
                precision={0}
                disabled={editing}
                style={{ width: '100%' }}
              />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item name="electricOld" label="Điện cũ (kWh)" rules={[{ required: true, message: 'Nhập chỉ số điện cũ' }]}>
              {readingInput(!firstMonth)}
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item
              name="electricNew"
              label="Điện mới (kWh)"
              dependencies={['electricOld']}
              rules={[{ required: true, message: 'Nhập chỉ số điện mới' }, notBelow('electricOld', 'Chỉ số điện')]}
            >
              {readingInput(false)}
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item name="waterOld" label="Nước cũ (m³)" rules={[{ required: true, message: 'Nhập chỉ số nước cũ' }]}>
              {readingInput(!firstMonth)}
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item
              name="waterNew"
              label="Nước mới (m³)"
              dependencies={['waterOld']}
              rules={[{ required: true, message: 'Nhập chỉ số nước mới' }, notBelow('waterOld', 'Chỉ số nước')]}
            >
              {readingInput(false)}
            </Form.Item>
          </Col>
        </Row>

        <Descriptions
          title="Xem trước"
          size="small"
          bordered={!isPhone}
          layout={isPhone ? 'vertical' : 'horizontal'}
          column={1}
          items={[
            { key: 'room', label: 'Tiền phòng (theo hợp đồng)', children: formatMoney(contract.price) },
            {
              key: 'electric',
              label: 'Tiền điện',
              children:
                electricAmount === null
                  ? '—'
                  : `${number.format(electricUsed)} kWh × ${formatMoney(property.electricPrice)} = ${formatMoney(electricAmount)}`,
            },
            {
              key: 'water',
              label: 'Tiền nước',
              children:
                waterAmount === null ? '—' : `${number.format(waterUsed)} m³ × ${formatMoney(property.waterPrice)} = ${formatMoney(waterAmount)}`,
            },
            {
              key: 'fees',
              label: 'Phí dịch vụ',
              children: property.serviceFees.length
                ? `${formatMoney(property.serviceFeeTotal)} (${property.serviceFees.map((fee) => fee.name).join(', ')})`
                : formatMoney(0),
            },
            {
              key: 'total',
              label: 'Tổng cộng',
              children: total === null ? '—' : <MoneyText value={total} variant="total" />,
            },
          ]}
        />

        <div className="dh-form-actions" style={{ marginTop: 16 }}>
          <Button onClick={onClose}>Hủy</Button>
          <Button type="primary" htmlType="submit" loading={submitting}>
            {editing ? 'Lưu thay đổi' : 'Lập hóa đơn'}
          </Button>
        </div>
      </Form>
    </Modal>
  )
}
