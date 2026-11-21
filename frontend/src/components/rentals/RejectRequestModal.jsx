import { App, Form, Input, Modal } from 'antd'
import { useState } from 'react'
import { rejectRentalRequest } from '../../services/rentalRequestService'
import { applyServerErrors } from '../../utils/formErrors'
import '../ui/form.css'

const REPLY_MAX_LENGTH = 191

// UC-04: chủ trọ từ chối yêu cầu, bắt buộc có lời phản hồi (người thuê thấy trong "Yêu cầu của tôi")
export default function RejectRequestModal({ request, onClose, onDone }) {
  const { message } = App.useApp()
  const [form] = Form.useForm()
  const [submitting, setSubmitting] = useState(false)

  const handleFinish = async ({ ownerReply }) => {
    setSubmitting(true)
    try {
      await rejectRentalRequest(request.id, ownerReply)
      message.success('Đã từ chối yêu cầu thuê')
      onDone()
    } catch (err) {
      if (err.status === 409) {
        message.error(err.message)
        onDone()
      } else if (!applyServerErrors(form, err, ['ownerReply'])) {
        message.error(err.message)
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open
      title="Từ chối yêu cầu thuê"
      okText="Từ chối"
      okButtonProps={{ danger: true }}
      cancelText="Hủy"
      confirmLoading={submitting}
      onOk={() => form.submit()}
      onCancel={onClose}
      destroyOnHidden
    >
      <div className="dh-modal-summary">
        <p className="dh-modal-summary__title">
          Phòng {request.room.code} — {request.room.property.name}
        </p>
        <span>Người thuê: {request.tenant.fullName}</span>
      </div>
      <Form form={form} layout="vertical" onFinish={handleFinish} requiredMark={false}>
        <Form.Item
          name="ownerReply"
          label="Lời phản hồi cho người thuê"
          rules={[
            { required: true, whitespace: true, message: 'Vui lòng nhập lời phản hồi' },
            { max: REPLY_MAX_LENGTH, message: `Tối đa ${REPLY_MAX_LENGTH} ký tự` },
          ]}
        >
          <Input.TextArea rows={3} showCount maxLength={REPLY_MAX_LENGTH} placeholder="VD: Phòng đã có người hẹn trước" />
        </Form.Item>
      </Form>
    </Modal>
  )
}
