import { Alert, Button, Card, Form, Input, Radio, Typography } from 'antd'
import { useState } from 'react'
import { Link } from 'react-router'
import { useAuth } from '../context/AuthContext'
import { applyServerErrors } from '../utils/formErrors'

const { Title, Text } = Typography

// UC-01: Đăng ký. Quy tắc kiểm tra giống AuthService.validateRegistration bên backend.
export default function RegisterPage() {
  const { register } = useAuth()
  const [form] = Form.useForm()
  const [error, setError] = useState(null)
  const [loading, setLoading] = useState(false)

  const onFinish = async ({ fullName, email, phone, password, role }) => {
    setLoading(true)
    setError(null)
    try {
      // Không gửi confirmPassword, ô đó chỉ kiểm tra ở client
      await register({ fullName, email, phone, password, role })
    } catch (err) {
      // Lỗi theo từng trường của server (email trùng, SĐT sai...) hiện ngay dưới ô tương ứng
      if (!applyServerErrors(form, err, ['role', 'fullName', 'email', 'phone', 'password'])) setError(err.message)
      setLoading(false)
    }
  }

  return (
    <Card style={{ maxWidth: 480, margin: '32px auto' }}>
      <Title level={3} style={{ textAlign: 'center' }}>
        Đăng ký tài khoản
      </Title>
      {error && <Alert type="error" title={error} showIcon style={{ marginBottom: 16 }} />}
      <Form form={form} layout="vertical" onFinish={onFinish} initialValues={{ role: 'TENANT' }} requiredMark={false}>
        <Form.Item name="role" label="Bạn là">
          <Radio.Group
            optionType="button"
            buttonStyle="solid"
            options={[
              { value: 'TENANT', label: 'Người thuê' },
              { value: 'OWNER', label: 'Người cho thuê' },
            ]}
          />
        </Form.Item>
        <Form.Item
          name="fullName"
          label="Họ tên"
          rules={[
            { required: true, whitespace: true, message: 'Vui lòng nhập họ tên' },
            { max: 100, message: 'Họ tên tối đa 100 ký tự' },
          ]}
        >
          <Input autoComplete="name" />
        </Form.Item>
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
        <Form.Item
          name="phone"
          label="Số điện thoại"
          rules={[
            { required: true, message: 'Vui lòng nhập số điện thoại' },
            { pattern: /^0\d{9}$/, message: 'Số điện thoại phải gồm 10 chữ số và bắt đầu bằng 0' },
          ]}
        >
          <Input autoComplete="tel" />
        </Form.Item>
        <Form.Item
          name="password"
          label="Mật khẩu"
          rules={[
            { required: true, message: 'Vui lòng nhập mật khẩu' },
            { min: 8, message: 'Mật khẩu phải có ít nhất 8 ký tự' },
          ]}
        >
          <Input.Password autoComplete="new-password" />
        </Form.Item>
        <Form.Item
          name="confirmPassword"
          label="Nhập lại mật khẩu"
          dependencies={['password']}
          rules={[
            { required: true, message: 'Vui lòng nhập lại mật khẩu' },
            ({ getFieldValue }) => ({
              validator: (_, value) =>
                !value || value === getFieldValue('password')
                  ? Promise.resolve()
                  : Promise.reject(new Error('Mật khẩu nhập lại không khớp')),
            }),
          ]}
        >
          <Input.Password autoComplete="new-password" />
        </Form.Item>
        <Button type="primary" htmlType="submit" block loading={loading}>
          Đăng ký
        </Button>
      </Form>
      <Text style={{ display: 'block', textAlign: 'center', marginTop: 16 }}>
        Đã có tài khoản? <Link to="/login">Đăng nhập</Link> · <Link to="/forgot-password">Quên mật khẩu?</Link>
      </Text>
    </Card>
  )
}
