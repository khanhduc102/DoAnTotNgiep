import { Alert, Button, Form, Input } from 'antd'
import { MailCheck } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import AuthCard from '../components/ui/AuthCard'
import { forgotPassword } from '../services/authService'
import { applyServerErrors } from '../utils/formErrors'

// UC-17 bước 1: nhập email để nhận liên kết đặt lại mật khẩu.
// Máy chủ luôn trả cùng một thông báo (không cho biết email có tồn tại hay không).
export default function ForgotPasswordPage() {
  const navigate = useNavigate()
  const [form] = Form.useForm()
  const [sentTo, setSentTo] = useState(null)
  const [message, setMessage] = useState('')
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)

  const onFinish = async ({ email }) => {
    setLoading(true)
    setError(null)
    try {
      const data = await forgotPassword(email.trim())
      setMessage(data.message)
      setSentTo(email.trim())
    } catch (err) {
      if (!applyServerErrors(form, err, ['email'])) setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  if (sentTo) {
    return (
      <AuthCard icon={MailCheck} tone="success" title="Đã gửi yêu cầu" description={message}>
        <div className="dh-auth__actions" role="status">
          <Button type="primary" block onClick={() => navigate('/login')}>
            Về trang đăng nhập
          </Button>
          <Button block onClick={() => setSentTo(null)}>
            Gửi lại
          </Button>
        </div>
      </AuthCard>
    )
  }

  return (
    <AuthCard
      title="Lấy lại mật khẩu tài khoản phòng trọ"
      description="Nhập email đã đăng ký, chúng tôi sẽ gửi liên kết để bạn đặt mật khẩu mới."
      footer={
        <>
          Nhớ ra mật khẩu? <Link to="/login">Đăng nhập</Link>
        </>
      }
    >
      {error && <Alert type="error" title={error} showIcon role="alert" />}
      <Form form={form} layout="vertical" onFinish={onFinish} requiredMark={false}>
        <Form.Item
          name="email"
          label="Email"
          rules={[
            { required: true, message: 'Vui lòng nhập email' },
            { type: 'email', message: 'Email không hợp lệ' },
          ]}
        >
          <Input autoComplete="email" inputMode="email" placeholder="ten-ban@gmail.com" />
        </Form.Item>
        <Button type="primary" htmlType="submit" block loading={loading}>
          Gửi liên kết đặt lại mật khẩu
        </Button>
      </Form>
    </AuthCard>
  )
}
