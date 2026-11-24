import { Alert, Avatar, Button, Form, Input, Upload } from 'antd'
import { Camera } from 'lucide-react'
import { useEffect, useState } from 'react'
import PageState from '../components/common/PageState'
import Icon from '../components/ui/Icon'
import PageHeader from '../components/ui/PageHeader'
import SectionCard from '../components/ui/SectionCard'
import { useAuth } from '../context/AuthContext'
import { fileUrl } from '../services/httpClient'
import { getMe, updateProfile } from '../services/userService'
import { applyServerErrors } from '../utils/formErrors'
import { ROLE_LABELS } from '../utils/roles'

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

  if (loadError) return <PageState status="error" message={loadError} />
  if (!profile) return <PageState status="loading" />

  return (
    <div className="dh-form-page dh-profile">
      <PageHeader title="Hồ sơ cá nhân" description="Chủ trọ và người thuê thấy họ tên, số điện thoại này để liên hệ với bạn." />
      {result && <Alert type={result.type} title={result.text} showIcon role={result.type === 'error' ? 'alert' : 'status'} style={{ marginBottom: 16 }} />}

      <Form
        form={form}
        layout="vertical"
        onFinish={onFinish}
        initialValues={{ fullName: profile.fullName, phone: profile.phone }}
        requiredMark={false}
      >
        <div className="dh-profile__grid">
          <SectionCard title="Ảnh đại diện">
            <div className="dh-avatar-field">
              <Avatar size={80} className="dh-avatar dh-avatar--lg" src={preview || fileUrl(profile.avatar)}>
                {profile.fullName.trim().charAt(0).toUpperCase()}
              </Avatar>
              <div className="dh-avatar-field__meta">
                <Upload accept=".jpg,.jpeg,.png,.webp" showUploadList={false} beforeUpload={chooseAvatar}>
                  <Button icon={<Icon as={Camera} size={18} />}>Chọn ảnh</Button>
                </Upload>
                <span>JPG, PNG hoặc WEBP, tối đa 2 MB</span>
                {avatarFile && <span>Ảnh mới: {avatarFile.name} (lưu khi bấm Lưu thay đổi)</span>}
              </div>
            </div>
            {avatarError && (
              <p className="dh-field-error" role="alert" data-field-error="avatar">
                {avatarError}
              </p>
            )}
          </SectionCard>

          <SectionCard title="Thông tin tài khoản">
            <dl className="dh-readonly-list">
              <div>
                <dt>Email đăng nhập</dt>
                <dd>{profile.email}</dd>
              </div>
              <div>
                <dt>Vai trò</dt>
                <dd>
                  <span className="dh-role-chip">{ROLE_LABELS[profile.role]}</span>
                </dd>
              </div>
            </dl>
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
              style={{ marginBottom: 0 }}
            >
              <Input autoComplete="tel" inputMode="tel" />
            </Form.Item>
          </SectionCard>

          <div className="dh-form-actions dh-profile__actions">
            <Button type="primary" htmlType="submit" loading={saving}>
              Lưu thay đổi
            </Button>
          </div>
        </div>
      </Form>
    </div>
  )
}
