import { Alert, Button, Form, Input } from 'antd'
import { useState } from 'react'
import { Link } from 'react-router'
import AuthCard from '../components/ui/AuthCard'
import { useAuth } from '../context/AuthContext'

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
    <AuthCard
      title="Đăng nhập tài khoản phòng trọ"
      description="Chào mừng bạn quay lại DUCHOME."
      footer={
        <>
          Chưa có tài khoản? <Link to="/register">Đăng ký</Link>
        </>
      }
    >
      {notice && <Alert type="warning" title={notice} showIcon closable onClose={clearNotice} />}
      {error && <Alert type="error" title={error} showIcon role="alert" />}
      <Form layout="vertical" onFinish={onFinish} requiredMark={false}>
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
        <Form.Item name="password" label="Mật khẩu" rules={[{ required: true, message: 'Vui lòng nhập mật khẩu' }]}>
          <Input.Password autoComplete="current-password" />
        </Form.Item>
        {/* UC-17 */}
        <div className="dh-auth__aside">
          <Link to="/forgot-password">Quên mật khẩu?</Link>
        </div>
        <Button type="primary" htmlType="submit" block loading={loading}>
          Đăng nhập
        </Button>
      </Form>
    </AuthCard>
  )
}
