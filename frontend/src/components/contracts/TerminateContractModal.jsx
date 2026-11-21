import { Alert, App, Form, Input, Modal } from 'antd'
import { useState } from 'react'
import { terminateContract } from '../../services/contractService'
import { applyServerErrors } from '../../utils/formErrors'
import { formatDay, formatMoney } from '../../utils/format'
import '../ui/form.css'

// Cột note của hợp đồng VARCHAR(191): "<Người thuê|Chủ trọ> kết thúc: " + lý do (giống backend)
const REASON_MAX_LENGTH = 160

// UC-18: hộp thoại kết thúc hợp đồng (trả phòng). perspective = 'tenant' | 'owner' để viết câu nhắc cho đúng bên.
// onDone(): kết thúc xong, hoặc hợp đồng đã được bên kia kết thúc trước (409) -> trang tải lại danh sách.
export default function TerminateContractModal({ contract, perspective, onClose, onDone }) {
  const { message } = App.useApp()
  const [form] = Form.useForm()
  const [submitting, setSubmitting] = useState(false)
  const isTenant = perspective === 'tenant'

  const handleFinish = async ({ reason }) => {
    setSubmitting(true)
    try {
      await terminateContract(contract.id, reason)
      message.success(`Đã kết thúc hợp đồng ${contract.code}. Phòng ${contract.room.code} đã chuyển về còn trống.`)
      onDone()
    } catch (err) {
      if (err.status === 409) {
        message.warning(err.message)
        onDone()
      } else if (!applyServerErrors(form, err, ['reason'])) {
        message.error(err.message)
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Modal
      open
      title="Kết thúc hợp đồng"
      okText="Kết thúc hợp đồng"
      okButtonProps={{ danger: true }}
      cancelText="Quay lại"
      confirmLoading={submitting}
      onOk={() => form.submit()}
      onCancel={onClose}
      destroyOnHidden
    >
      <div className="dh-modal-summary">
        <p className="dh-modal-summary__title">
          Hợp đồng {contract.code} · Phòng {contract.room.code} — {contract.property.name}
        </p>
        <span>
          Thời hạn {formatDay(contract.startDate)} → {formatDay(contract.endDate)}
        </span>
      </div>
      <Alert
        type="warning"
        showIcon
        style={{ marginBottom: 16 }}
        title={isTenant ? 'Sau khi kết thúc, bạn trả lại phòng cho chủ trọ.' : 'Sau khi kết thúc, phòng chuyển về còn trống.'}
        description={
          <>
            Phòng sẽ hiện lại trên trang tìm phòng để người khác thuê. Thao tác này không hoàn tác được.
            {contract.unpaidAmount > 0 && (
              <>
                {' '}
                Còn <strong>{formatMoney(contract.unpaidAmount)}</strong> ({contract.unpaidCount} hóa đơn) chưa thanh toán; hóa
                đơn vẫn được giữ để {isTenant ? 'bạn thanh toán' : 'thu tiếp'}.
              </>
            )}
          </>
        }
      />
      <Form form={form} layout="vertical" onFinish={handleFinish} requiredMark={false}>
        <Form.Item
          name="reason"
          label="Lý do kết thúc"
          extra={isTenant ? 'Chủ trọ sẽ thấy lý do này.' : 'Người thuê sẽ thấy lý do này.'}
          rules={[
            { required: true, whitespace: true, message: 'Vui lòng nhập lý do kết thúc' },
            { max: REASON_MAX_LENGTH, message: `Tối đa ${REASON_MAX_LENGTH} ký tự` },
          ]}
        >
          <Input.TextArea
            rows={3}
            showCount
            maxLength={REASON_MAX_LENGTH}
            placeholder={isTenant ? 'VD: Chuyển công tác, đã dọn đồ và bàn giao chìa khóa' : 'VD: Người thuê đã dọn đi, đã bàn giao phòng'}
          />
        </Form.Item>
      </Form>
    </Modal>
  )
}
