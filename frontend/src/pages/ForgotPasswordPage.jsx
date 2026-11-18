import { Alert, Button, Card, Form, Input, Result, Typography } from 'antd'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { forgotPassword } from '../services/authService'
import { applyServerErrors } from '../utils/formErrors'

const { Title, Text, Paragraph } = Typography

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
      <Card style={{ maxWidth: 480, margin: '32px auto' }}>
        <Result
          status="success"
          title="Đã gửi yêu cầu"
          subTitle={message}
          extra={[
            <Button key="login" type="primary" onClick={() => navigate('/login')}>
              Về trang đăng nhập
            </Button>,
            <Button key="again" onClick={() => setSentTo(null)}>
              Gửi lại
            </Button>,
          ]}
        />
      </Card>
    )
  }

  return (
    <Card style={{ maxWidth: 420, margin: '32px auto' }}>
      <Title level={3} style={{ textAlign: 'center' }}>
        Quên mật khẩu
      </Title>
      <Paragraph type="secondary" style={{ textAlign: 'center' }}>
        Nhập email đã đăng ký, chúng tôi sẽ gửi liên kết để bạn đặt mật khẩu mới.
      </Paragraph>
      {error && <Alert type="error" title={error} showIcon style={{ marginBottom: 16 }} />}
      <Form form={form} layout="vertical" onFinish={onFinish} requiredMark={false}>
        <Form.Item
          name="email"
          label="Email"
          rules={[
            { required: true, message: 'Vui lòng nhập email' },
            { type: 'email', message: 'Email không hợp lệ' },
          ]}
        >
          <Input autoComplete="email" placeholder="vd: ten-ban@gmail.com" />
        </Form.Item>
        <Button type="primary" htmlType="submit" block loading={loading}>
          Gửi liên kết đặt lại mật khẩu
        </Button>
      </Form>
      <Text style={{ display: 'block', textAlign: 'center', marginTop: 16 }}>
        Nhớ ra mật khẩu? <Link to="/login">Đăng nhập</Link>
      </Text>
    </Card>
  )
}
