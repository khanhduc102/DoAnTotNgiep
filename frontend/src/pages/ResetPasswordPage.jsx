import { Alert, App, Button, Card, Form, Input, Result, Typography } from 'antd'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { resetPassword } from '../services/authService'
import { applyServerErrors } from '../utils/formErrors'

const { Title, Paragraph } = Typography
const MIN_LENGTH = 8

// UC-17 bước 2: mở từ liên kết trong thư (/reset-password?token=...), đặt mật khẩu mới.
// Liên kết hết hạn sau 15 phút và chỉ dùng được 1 lần; đổi xong thì mọi phiên đăng nhập cũ bị đăng xuất.
export default function ResetPasswordPage() {
  const { message } = App.useApp()
  const navigate = useNavigate()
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
      <Card style={{ maxWidth: 480, margin: '32px auto' }}>
        <Result
          status="warning"
          title="Liên kết không dùng được"
          subTitle={linkError ?? 'Liên kết đặt lại mật khẩu không đầy đủ. Hãy mở đúng liên kết trong thư.'}
          extra={
            <Button type="primary" onClick={() => navigate('/forgot-password')}>
              Gửi lại liên kết mới
            </Button>
          }
        />
      </Card>
    )
  }

  return (
    <Card style={{ maxWidth: 420, margin: '32px auto' }}>
      <Title level={3} style={{ textAlign: 'center' }}>
        Đặt mật khẩu mới
      </Title>
      <Paragraph type="secondary" style={{ textAlign: 'center' }}>
        Sau khi đổi, bạn cần đăng nhập lại trên mọi thiết bị.
      </Paragraph>
      {error && <Alert type="error" title={error} showIcon style={{ marginBottom: 16 }} />}
      <Form form={form} layout="vertical" onFinish={onFinish} requiredMark={false}>
        <Form.Item
          name="password"
          label="Mật khẩu mới"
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
    </Card>
  )
}
