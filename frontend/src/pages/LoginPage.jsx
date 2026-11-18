import { Alert, Button, Card, Form, Input, Typography } from 'antd'
import { useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../context/AuthContext'

const { Title, Text } = Typography

// UC-02: Đăng nhập. Đăng nhập thành công thì GuestRoute tự chuyển trang theo vai trò.
export default function LoginPage() {
  const { login, notice, clearNotice } = useAuth()
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)

  const onFinish = async ({ email, password }) => {
    setLoading(true)
    setError(null)
    try {
      await login(email, password)
    } catch (err) {
      setError(err.message)
      setLoading(false)
    }
  }

  return (
    <Card style={{ maxWidth: 420, margin: '32px auto' }}>
      <Title level={3} style={{ textAlign: 'center' }}>
        Đăng nhập
      </Title>
      {notice && <Alert type="warning" title={notice} showIcon closable onClose={clearNotice} style={{ marginBottom: 16 }} />}
      {error && <Alert type="error" title={error} showIcon style={{ marginBottom: 16 }} />}
      <Form layout="vertical" onFinish={onFinish} requiredMark={false}>
        <Form.Item
          name="email"
          label="Email"
          rules={[
            { required: true, message: 'Vui lòng nhập email' },
            { type: 'email', message: 'Email không hợp lệ' },
          ]}
        >
          <Input autoComplete="email" />
        </Form.Item>
        <Form.Item name="password" label="Mật khẩu" rules={[{ required: true, message: 'Vui lòng nhập mật khẩu' }]} style={{ marginBottom: 8 }}>
          <Input.Password autoComplete="current-password" />
        </Form.Item>
        {/* UC-17 */}
        <div style={{ textAlign: 'right', marginBottom: 16 }}>
          <Link to="/forgot-password">Quên mật khẩu?</Link>
        </div>
        <Button type="primary" htmlType="submit" block loading={loading}>
          Đăng nhập
        </Button>
      </Form>
      <Text style={{ display: 'block', textAlign: 'center', marginTop: 16 }}>
        Chưa có tài khoản? <Link to="/register">Đăng ký</Link>
      </Text>
    </Card>
  )
}
