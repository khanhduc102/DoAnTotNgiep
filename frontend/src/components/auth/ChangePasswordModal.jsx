import { Alert, App, Button, Form, Input, Modal } from 'antd'
import '../ui/form.css'
import { useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { applyServerErrors } from '../../utils/formErrors'

// Giống quy tắc của backend (AuthService)
const PASSWORD_MIN_LENGTH = 8

// UC-22: hộp đổi mật khẩu trên trang Hồ sơ. Đổi xong phiên đang dùng nhận token mới (vẫn đăng nhập),
// các thiết bị khác bị đăng xuất. onClose(): đóng hộp (bấm Hủy hoặc đổi xong).
export default function ChangePasswordModal({ onClose }) {
  const { message } = App.useApp()
  const { changePassword } = useAuth()
  const [form] = Form.useForm()
  const [submitting, setSubmitting] = useState(false)
  // Lỗi không gắn được vào ô nào (vượt số lần thử, mất kết nối...)
  const [error, setError] = useState(null)

  const handleFinish = async ({ currentPassword, newPassword }) => {
    setSubmitting(true)
    setError(null)
    try {
      await changePassword(currentPassword, newPassword)
      message.success('Đã đổi mật khẩu. Các thiết bị khác đã được đăng xuất.')
      onClose()
    } catch (err) {
      if (!applyServerErrors(form, err, ['currentPassword', 'newPassword'])) setError(err.message)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    // Nút nằm trong form (không dùng footer của Modal) để nhấn Enter ở ô nhập cũng gửi được
    <Modal open title="Đổi mật khẩu" footer={null} onCancel={onClose} destroyOnHidden>
      <p className="dh-text-muted" style={{ marginBottom: 16 }}>
        Đổi xong, bạn vẫn đăng nhập ở đây; các thiết bị khác sẽ phải đăng nhập lại.
      </p>
      {error && <Alert type="error" showIcon title={error} role="alert" style={{ marginBottom: 16 }} />}
      <Form form={form} layout="vertical" onFinish={handleFinish} requiredMark={false}>
        <Form.Item
          name="currentPassword"
          label="Mật khẩu hiện tại"
          rules={[{ required: true, message: 'Vui lòng nhập mật khẩu hiện tại' }]}
        >
          <Input.Password autoComplete="current-password" autoFocus />
        </Form.Item>
        <Form.Item
          name="newPassword"
          label="Mật khẩu mới"
          extra={`Ít nhất ${PASSWORD_MIN_LENGTH} ký tự, khác mật khẩu hiện tại`}
          dependencies={['currentPassword']}
          rules={[
            { required: true, message: 'Vui lòng nhập mật khẩu mới' },
            { min: PASSWORD_MIN_LENGTH, message: `Mật khẩu mới phải có ít nhất ${PASSWORD_MIN_LENGTH} ký tự` },
            ({ getFieldValue }) => ({
              validator: (_, value) =>
                !value || value !== getFieldValue('currentPassword')
                  ? Promise.resolve()
                  : Promise.reject(new Error('Mật khẩu mới phải khác mật khẩu hiện tại')),
            }),
          ]}
        >
          <Input.Password autoComplete="new-password" />
        </Form.Item>
        <Form.Item
          name="confirmPassword"
          label="Nhập lại mật khẩu mới"
          dependencies={['newPassword']}
          rules={[
            { required: true, message: 'Vui lòng nhập lại mật khẩu mới' },
            ({ getFieldValue }) => ({
              validator: (_, value) =>
                !value || value === getFieldValue('newPassword')
                  ? Promise.resolve()
                  : Promise.reject(new Error('Mật khẩu nhập lại không khớp')),
            }),
          ]}
        >
          <Input.Password autoComplete="new-password" />
        </Form.Item>
        <div className="dh-form-actions">
          <Button onClick={onClose}>Hủy</Button>
          <Button type="primary" htmlType="submit" loading={submitting}>
            Đổi mật khẩu
          </Button>
        </div>
      </Form>
    </Modal>
  )
}
