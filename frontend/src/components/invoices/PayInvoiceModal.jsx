import { Alert, App, Descriptions, Form, Input, Modal } from 'antd'
import { useState } from 'react'
import { payInvoice } from '../../services/invoiceService'
import { applyServerErrors } from '../../utils/formErrors'
import { formatMoney, toDayString } from '../../utils/format'

// UC-06: hộp xác nhận ghi nhận đã nhận tiền. Ngày nhận tiền mặc định hôm nay, không chọn được ngày tương lai
// hoặc trước tháng của hóa đơn. onDone(): ghi nhận xong hoặc hóa đơn đã được ghi nhận trước đó (409).
export default function PayInvoiceModal({ invoice, onClose, onDone }) {
  const { message } = App.useApp()
  const [form] = Form.useForm()
  const [submitting, setSubmitting] = useState(false)
  const today = toDayString(new Date())
  const monthStart = `${invoice.year}-${String(invoice.month).padStart(2, '0')}-01`

  const handleFinish = async ({ paidAt }) => {
    setSubmitting(true)
    try {
      // Nhận tiền hôm nay thì để máy chủ ghi đúng thời điểm hiện tại
      await payInvoice(invoice.id, paidAt === today ? null : paidAt)
      message.success(`Đã ghi nhận thanh toán hóa đơn tháng ${invoice.month}/${invoice.year}`)
      onDone()
    } catch (err) {
      if (err.status === 409) {
        message.error(err.message)
        onDone()
      } else if (!applyServerErrors(form, err, ['paidAt'])) {
        message.error(err.message)
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open
      title="Ghi nhận thanh toán"
      okText="Xác nhận đã nhận tiền"
      cancelText="Hủy"
      confirmLoading={submitting}
      onOk={() => form.submit()}
      onCancel={onClose}
    >
      <Descriptions
        size="small"
        column={1}
        items={[
          { key: 'month', label: 'Hóa đơn', children: `Tháng ${invoice.month}/${invoice.year}` },
          { key: 'room', label: 'Phòng', children: `${invoice.room.code} — ${invoice.property.name}` },
          { key: 'tenant', label: 'Người thuê', children: `${invoice.tenant.fullName} (${invoice.tenant.phone})` },
          { key: 'total', label: 'Số tiền', children: <strong>{formatMoney(invoice.totalAmount)}</strong> },
        ]}
      />
      <Form form={form} layout="vertical" initialValues={{ paidAt: today }} onFinish={handleFinish} requiredMark={false}>
        <Form.Item name="paidAt" label="Ngày nhận tiền" rules={[{ required: true, message: 'Vui lòng chọn ngày nhận tiền' }]}>
          <Input type="date" min={monthStart} max={today} />
        </Form.Item>
      </Form>
      <Alert type="warning" showIcon title="Sau khi ghi nhận, hóa đơn chuyển sang đã thanh toán và không hoàn tác hay sửa được." />
    </Modal>
  )
}
