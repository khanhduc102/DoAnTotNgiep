import { App, DatePicker, Form, Input, Modal } from 'antd'
import { useState } from 'react'
import { createRentalRequest } from '../../services/rentalRequestService'
import { applyServerErrors } from '../../utils/formErrors'
import MoneyText from '../ui/MoneyText'
import '../ui/form.css'

// Lời nhắn lưu ở cột VARCHAR(191), giống backend
const NOTE_MAX_LENGTH = 191
const DAY_MS = 24 * 60 * 60 * 1000

// Không cho chọn ngày trước hôm nay hoặc sau 1 năm (backend cũng kiểm tra lại)
function isOutOfRange(current) {
  if (!current) return false
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const lastDay = new Date(today)
  lastDay.setFullYear(lastDay.getFullYear() + 1)
  const value = current.valueOf()
  return value < today.getTime() || value >= lastDay.getTime() + DAY_MS
}

// UC-03: hộp thoại gửi yêu cầu thuê (ngày dự kiến vào ở, lời nhắn cho chủ trọ).
// onSent(): gửi thành công hoặc máy chủ báo đã có yêu cầu đang chờ -> trang tải lại trạng thái.
export default function RentRequestModal({ open, room, onClose, onSent }) {
  const { message } = App.useApp()
  const [form] = Form.useForm()
  const [submitting, setSubmitting] = useState(false)

  const handleFinish = async ({ expectedMoveIn, note }) => {
    setSubmitting(true)
    try {
      await createRentalRequest({ roomId: room.id, expectedMoveIn: expectedMoveIn.format('YYYY-MM-DD'), note })
      message.success('Đã gửi yêu cầu thuê, vui lòng chờ chủ trọ phản hồi')
      onSent()
    } catch (err) {
      if (err.status === 409) {
        // Đã có yêu cầu đang chờ, hoặc phòng vừa được cho thuê
        message.warning(err.message)
        onSent()
      } else if (!applyServerErrors(form, err, ['expectedMoveIn', 'note'])) {
        message.error(err.message)
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open={open}
      title="Gửi yêu cầu thuê"
      okText="Gửi yêu cầu"
      cancelText="Hủy"
      confirmLoading={submitting}
      onOk={() => form.submit()}
      onCancel={onClose}
      destroyOnHidden
    >
      <div className="dh-modal-summary">
        <p className="dh-modal-summary__title">{room.post.title}</p>
        <span>
          Phòng {room.code} · <MoneyText value={room.price} variant="strong" />/tháng
        </span>
      </div>
      <Form form={form} layout="vertical" onFinish={handleFinish} requiredMark={false}>
        <Form.Item
          name="expectedMoveIn"
          label="Ngày dự kiến vào ở"
          rules={[{ required: true, message: 'Vui lòng chọn ngày dự kiến vào ở' }]}
        >
          <DatePicker format="DD/MM/YYYY" disabledDate={isOutOfRange} style={{ width: '100%' }} placeholder="Chọn ngày" />
        </Form.Item>
        <Form.Item name="note" label="Lời nhắn cho chủ trọ (không bắt buộc)">
          <Input.TextArea
            rows={3}
            showCount
            maxLength={NOTE_MAX_LENGTH}
            placeholder="VD: Tôi đi làm gần đây, muốn xem phòng vào cuối tuần"
          />
        </Form.Item>
      </Form>
    </Modal>
  )
}
