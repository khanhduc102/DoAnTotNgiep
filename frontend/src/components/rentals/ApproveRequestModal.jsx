import { App, Col, Descriptions, Form, Input, InputNumber, Modal, Row, Typography } from 'antd'
import { useState } from 'react'
import { approveRentalRequest } from '../../services/rentalRequestService'
import { applyServerErrors } from '../../utils/formErrors'
import { addToDay, formatDay, formatMoney, moneyInputProps, toDayString } from '../../utils/format'

const { Text } = Typography

const REPLY_MAX_LENGTH = 191
const FIELDS = ['startDate', 'endDate', 'deposit', 'ownerReply']

// Giá trị điền sẵn: bắt đầu từ ngày dự kiến vào ở (đã qua thì lấy hôm nay), hợp đồng 12 tháng, tiền cọc của phòng
function initialValues(request) {
  const today = toDayString(new Date())
  const startDate = request.expectedMoveIn > today ? request.expectedMoveIn : today
  return {
    startDate,
    endDate: addToDay(startDate, { months: 12, days: -1 }),
    deposit: request.room.deposit,
    ownerReply: 'Mời bạn liên hệ để ký hợp đồng và nhận phòng',
  }
}

// UC-04: chủ trọ duyệt yêu cầu. Máy chủ tự tạo hợp đồng (giá thuê lấy từ phòng) và chuyển phòng sang đã thuê.
// onDone(): duyệt xong hoặc yêu cầu không còn duyệt được (409) -> trang tải lại danh sách.
export default function ApproveRequestModal({ request, onClose, onDone }) {
  const { message } = App.useApp()
  const [form] = Form.useForm()
  const [submitting, setSubmitting] = useState(false)
  const startDate = Form.useWatch('startDate', form)
  const today = toDayString(new Date())

  const handleFinish = async (values) => {
    setSubmitting(true)
    try {
      const { contract } = await approveRentalRequest(request.id, values)
      message.success(`Đã duyệt yêu cầu và tạo hợp đồng ${contract.code}`)
      onDone()
    } catch (err) {
      if (err.status === 409) {
        message.error(err.message)
        onDone()
      } else if (!applyServerErrors(form, err, FIELDS)) {
        message.error(err.message)
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open
      title="Duyệt yêu cầu thuê và tạo hợp đồng"
      okText="Duyệt và tạo hợp đồng"
      cancelText="Hủy"
      confirmLoading={submitting}
      onOk={() => form.submit()}
      onCancel={onClose}
      destroyOnHidden
    >
      <Descriptions
        size="small"
        column={1}
        style={{ marginBottom: 12 }}
        items={[
          { key: 'room', label: 'Phòng', children: `${request.room.code} — ${request.room.property.name}` },
          { key: 'tenant', label: 'Người thuê', children: `${request.tenant.fullName} (${request.tenant.phone})` },
          { key: 'move', label: 'Ngày dự kiến vào ở', children: formatDay(request.expectedMoveIn) },
          { key: 'price', label: 'Giá thuê', children: `${formatMoney(request.room.price)}/tháng (theo giá phòng)` },
        ]}
      />
      <Form form={form} layout="vertical" initialValues={initialValues(request)} onFinish={handleFinish} requiredMark={false}>
        <Row gutter={12}>
          <Col xs={24} sm={12}>
            <Form.Item name="startDate" label="Ngày bắt đầu" rules={[{ required: true, message: 'Vui lòng chọn ngày bắt đầu' }]}>
              <Input type="date" min={today} />
            </Form.Item>
          </Col>
          <Col xs={24} sm={12}>
            <Form.Item
              name="endDate"
              label="Ngày kết thúc"
              dependencies={['startDate']}
              rules={[
                { required: true, message: 'Vui lòng chọn ngày kết thúc' },
                ({ getFieldValue }) => ({
                  validator(_, value) {
                    const start = getFieldValue('startDate')
                    if (!value || !start || value > start) return Promise.resolve()
                    return Promise.reject(new Error('Ngày kết thúc phải sau ngày bắt đầu'))
                  },
                }),
              ]}
            >
              <Input type="date" min={startDate ? addToDay(startDate, { days: 1 }) : today} />
            </Form.Item>
          </Col>
        </Row>
        <Form.Item name="deposit" label="Tiền cọc (đ)" rules={[{ required: true, message: 'Vui lòng nhập tiền cọc' }]}>
          <InputNumber min={0} step={500000} precision={0} style={{ width: '100%' }} {...moneyInputProps} />
        </Form.Item>
        <Form.Item name="ownerReply" label="Lời nhắn cho người thuê (không bắt buộc)">
          <Input.TextArea rows={2} showCount maxLength={REPLY_MAX_LENGTH} />
        </Form.Item>
      </Form>
      <Text type="secondary">
        Sau khi duyệt, phòng chuyển sang "đã thuê" và các yêu cầu đang chờ khác của phòng này sẽ tự bị từ chối.
      </Text>
    </Modal>
  )
}
