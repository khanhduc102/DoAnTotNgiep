import { Alert, App, Button, Form, Input } from 'antd'
import { Link2Off } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import AuthCard from '../components/ui/AuthCard'
import { useAuth } from '../context/AuthContext'
import { resetPassword } from '../services/authService'
import { applyServerErrors } from '../utils/formErrors'

const MIN_LENGTH = 8

// UC-17 bước 2: mở từ liên kết trong thư (/reset-password?token=...), đặt mật khẩu mới.
// Liên kết hết hạn sau 15 phút và chỉ dùng được 1 lần; đổi xong thì mọi phiên đăng nhập cũ bị đăng xuất.
// Trình duyệt có thể đang đăng nhập một tài khoản khác với tài khoản nhận thư: vẫn cho đặt lại (token quyết định
// tài khoản nào được đổi), báo trước cho người dùng và đăng xuất phiên đó sau khi đổi để đăng nhập lại được.
export default function ResetPasswordPage() {
  const { message } = App.useApp()
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const [searchParams] = useSearchParams()
  const token = searchParams.get('token')
  const [form] = Form.useForm()
  const [linkError, setLinkError] = useState(null)
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)

  const onFinish = async ({ password }) => {
    setLoading(true)
    setError(null)
    try {
      const data = await resetPassword(token, password)
      if (user) logout()
      message.success(data.message)
      navigate('/login', { replace: true })
    } catch (err) {
      if (err.errors?.token) setLinkError(err.errors.token)
      else if (!applyServerErrors(form, err, ['password'])) setError(err.message)
      setLoading(false)
    }
  }

  if (!token || linkError) {
    return (
      <AuthCard
        icon={Link2Off}
        tone="warning"
        title="Liên kết không dùng được"
        description={linkError ?? 'Liên kết đặt lại mật khẩu không đầy đủ. Hãy mở đúng liên kết trong thư.'}
      >
        <Button type="primary" block onClick={() => navigate('/forgot-password')}>
          Gửi lại liên kết mới
        </Button>
      </AuthCard>
    )
  }

  return (
    <AuthCard title="Đặt lại mật khẩu tài khoản phòng trọ" description="Sau khi đổi, bạn cần đăng nhập lại trên mọi thiết bị.">
      {user && (
        <Alert
          type="info"
          showIcon
          title={`Bạn đang đăng nhập tài khoản ${user.email}`}
          description="Liên kết này đặt lại mật khẩu cho tài khoản nhận thư. Sau khi đổi, phiên đăng nhập hiện tại sẽ được đăng xuất để bạn đăng nhập bằng mật khẩu mới."
        />
      )}
      {error && <Alert type="error" title={error} showIcon role="alert" />}
      <Form form={form} layout="vertical" onFinish={onFinish} requiredMark={false}>
        <Form.Item
          name="password"
          label="Mật khẩu mới"
          extra={`Ít nhất ${MIN_LENGTH} ký tự.`}
          rules={[
            { required: true, message: 'Vui lòng nhập mật khẩu mới' },
            { min: MIN_LENGTH, message: `Mật khẩu phải có ít nhất ${MIN_LENGTH} ký tự` },
          ]}
        >
          <Input.Password autoComplete="new-password" />
        </Form.Item>
        <Form.Item
          name="confirm"
          label="Nhập lại mật khẩu mới"
          dependencies={['password']}
          rules={[
            { required: true, message: 'Vui lòng nhập lại mật khẩu' },
            ({ getFieldValue }) => ({
              validator: (_, value) =>
                !value || value === getFieldValue('password') ? Promise.resolve() : Promise.reject(new Error('Mật khẩu nhập lại không khớp')),
            }),
          ]}
        >
          <Input.Password autoComplete="new-password" />
        </Form.Item>
        <Button type="primary" htmlType="submit" block loading={loading}>
          Đổi mật khẩu
        </Button>
      </Form>
    </AuthCard>
  )
}
