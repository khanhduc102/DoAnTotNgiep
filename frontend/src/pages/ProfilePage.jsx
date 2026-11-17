import { Alert, Avatar, Button, Card, Form, Input, Space, Spin, Tag, Typography, Upload } from 'antd'
import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { fileUrl } from '../services/httpClient'
import { getMe, updateProfile } from '../services/userService'
import { applyServerErrors } from '../utils/formErrors'
import { ROLE_LABELS } from '../utils/roles'

const { Title, Text } = Typography

// Giống quy tắc của backend (uploadMiddleware)
const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const AVATAR_MAX_SIZE = 2 * 1024 * 1024

// UC-10: Cập nhật hồ sơ cá nhân
export default function ProfilePage() {
  const { updateUser } = useAuth()
  const [form] = Form.useForm()
  const [profile, setProfile] = useState(null)
  const [loadError, setLoadError] = useState(null)
  const [avatarFile, setAvatarFile] = useState(null)
  const [preview, setPreview] = useState(null)
  const [avatarError, setAvatarError] = useState(null)
  const [saving, setSaving] = useState(false)
  const [result, setResult] = useState(null)

  // Bước 2-5: lấy thông tin hồ sơ từ máy chủ
  useEffect(() => {
    let active = true
    getMe()
      .then((me) => active && setProfile(me))
      .catch((err) => active && setLoadError(err.message))
    return () => {
      active = false
    }
  }, [])

  // Giải phóng URL xem trước khi đổi ảnh khác hoặc rời trang
  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview])

  const chooseAvatar = (file) => {
    setResult(null)
    if (!AVATAR_TYPES.includes(file.type)) {
      setAvatarError('Ảnh đại diện chỉ nhận JPG, PNG hoặc WEBP')
    } else if (file.size > AVATAR_MAX_SIZE) {
      setAvatarError('Ảnh đại diện tối đa 2 MB')
    } else {
      setAvatarError(null)
      setAvatarFile(file)
      setPreview(URL.createObjectURL(file))
    }
    // Không tải lên ngay, chỉ gửi khi bấm Lưu
    return Upload.LIST_IGNORE
  }

  // Bước 6-12: gửi thông tin đã sửa, hiển thị hồ sơ đã cập nhật
  const onFinish = async ({ fullName, phone }) => {
    setSaving(true)
    setResult(null)
    // Lỗi của lần chọn ảnh trước (file sai loại không được gửi đi) không còn đúng nữa
    setAvatarError(null)
    try {
      const updated = await updateProfile({ fullName, phone, avatarFile })
      setProfile(updated)
      updateUser(updated)
      form.setFieldsValue({ fullName: updated.fullName, phone: updated.phone })
      setAvatarFile(null)
      setPreview(null)
      setResult({ type: 'success', text: 'Cập nhật hồ sơ thành công' })
    } catch (err) {
      const mapped = applyServerErrors(form, err, ['fullName', 'phone'])
      if (err.errors?.avatar) setAvatarError(err.errors.avatar)
      else if (!mapped) setResult({ type: 'error', text: err.message })
    } finally {
      setSaving(false)
    }
  }

  if (loadError) return <Alert type="error" title={loadError} showIcon />
  if (!profile) return <Spin style={{ display: 'block', margin: '48px auto' }} />

  return (
    <Card style={{ maxWidth: 560, margin: '0 auto' }}>
      <Title level={3}>Hồ sơ cá nhân</Title>
      {result && <Alert type={result.type} title={result.text} showIcon style={{ marginBottom: 16 }} />}

      <Space align="center" size="large" style={{ marginBottom: 8 }}>
        <Avatar size={80} src={preview || fileUrl(profile.avatar)} style={{ backgroundColor: '#1677ff', fontSize: 32 }}>
          {profile.fullName.trim().charAt(0).toUpperCase()}
        </Avatar>
        <div>
          <Upload accept=".jpg,.jpeg,.png,.webp" showUploadList={false} beforeUpload={chooseAvatar}>
            <Button>Chọn ảnh</Button>
          </Upload>
          <div>
            <Text type="secondary">JPG, PNG hoặc WEBP, tối đa 2 MB</Text>
          </div>
          {avatarFile && <Text>Ảnh mới: {avatarFile.name}</Text>}
        </div>
      </Space>
      {avatarError && (
        <div style={{ marginBottom: 16 }}>
          <Text type="danger" data-field-error="avatar">
            {avatarError}
          </Text>
        </div>
      )}

      <Form
        form={form}
        layout="vertical"
        onFinish={onFinish}
        initialValues={{ fullName: profile.fullName, phone: profile.phone }}
        requiredMark={false}
        style={{ marginTop: 16 }}
      >
        <Form.Item label="Email">
          <Input value={profile.email} disabled />
        </Form.Item>
        <Form.Item label="Vai trò">
          <Tag color="blue">{ROLE_LABELS[profile.role]}</Tag>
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
          name="phone"
          label="Số điện thoại"
          rules={[
            { required: true, message: 'Vui lòng nhập số điện thoại' },
            { pattern: /^0\d{9}$/, message: 'Số điện thoại phải gồm 10 chữ số và bắt đầu bằng 0' },
          ]}
        >
          <Input autoComplete="tel" />
        </Form.Item>
        <Button type="primary" htmlType="submit" loading={saving}>
          Lưu thay đổi
        </Button>
      </Form>
    </Card>
  )
}
