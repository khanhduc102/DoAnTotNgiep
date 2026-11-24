import { Alert, Button, Form, Input, Radio } from 'antd'
import { Building2, Search } from 'lucide-react'
import { useState } from 'react'
import { Link, useSearchParams } from 'react-router'
import AuthCard from '../components/ui/AuthCard'
import Icon from '../components/ui/Icon'
import { useAuth } from '../context/AuthContext'
import { applyServerErrors } from '../utils/formErrors'

const ROLE_OPTIONS = [
  { value: 'TENANT', icon: Search, title: 'Người thuê', hint: 'Tìm phòng, gửi yêu cầu thuê' },
  { value: 'OWNER', icon: Building2, title: 'Người cho thuê', hint: 'Đăng tin, quản lý hợp đồng' },
]

// UC-01: Đăng ký. Quy tắc kiểm tra giống AuthService.validateRegistration bên backend.
export default function RegisterPage() {
  const { register } = useAuth()
  // ?role=OWNER (từ khối "Bạn có phòng trọ cho thuê?" ở trang chủ) chọn sẵn vai trò chủ trọ
  const [searchParams] = useSearchParams()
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
    <AuthCard
      wide
      title="Tạo tài khoản phòng trọ miễn phí"
      description="Miễn phí, chỉ mất khoảng một phút."
      footer={
        <>
          Đã có tài khoản? <Link to="/login">Đăng nhập</Link> · <Link to="/forgot-password">Quên mật khẩu?</Link>
        </>
      }
    >
      {error && <Alert type="error" title={error} showIcon role="alert" />}
      <Form form={form} layout="vertical" className="dh-register-form" onFinish={onFinish} initialValues={{ role: searchParams.get('role') === 'OWNER' ? 'OWNER' : 'TENANT' }} requiredMark={false}>
        <Form.Item name="role" label="Bạn là">
          <Radio.Group optionType="button" className="dh-role-choice">
            {ROLE_OPTIONS.map((option) => (
              <Radio.Button key={option.value} value={option.value}>
                <span className="dh-role-choice__option">
                  <span className="dh-role-choice__title">
                    <Icon as={option.icon} size={18} />
                    {option.title}
                  </span>
                  <span className="dh-role-choice__hint">{option.hint}</span>
                </span>
              </Radio.Button>
            ))}
          </Radio.Group>
        </Form.Item>
        <Form.Item
          className="dh-register-form__name"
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
          <Input autoComplete="email" inputMode="email" placeholder="ten-ban@gmail.com" />
        </Form.Item>
        <Form.Item
          className="dh-register-form__phone"
          name="phone"
          label="Số điện thoại"
          rules={[
            { required: true, message: 'Vui lòng nhập số điện thoại' },
            { pattern: /^0\d{9}$/, message: 'Số điện thoại phải gồm 10 chữ số và bắt đầu bằng 0' },
          ]}
        >
          <Input autoComplete="tel" inputMode="tel" placeholder="0905123456" />
        </Form.Item>
        <Form.Item
          className="dh-register-form__half"
          name="password"
          label="Mật khẩu"
          extra="Ít nhất 8 ký tự."
          rules={[
            { required: true, message: 'Vui lòng nhập mật khẩu' },
            { min: 8, message: 'Mật khẩu phải có ít nhất 8 ký tự' },
          ]}
        >
          <Input.Password autoComplete="new-password" />
        </Form.Item>
        <Form.Item
          className="dh-register-form__half"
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
          Tạo tài khoản
        </Button>
      </Form>
    </AuthCard>
  )
}
