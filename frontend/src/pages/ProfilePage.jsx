import { Alert, Avatar, Button, Form, Input, Upload } from 'antd'
import { CalendarDays, Camera, KeyRound, Mail, Phone } from 'lucide-react'
import { useEffect, useState } from 'react'
import ChangePasswordModal from '../components/auth/ChangePasswordModal'
import PageState from '../components/common/PageState'
import StatusTag from '../components/common/StatusTag'
import Icon from '../components/ui/Icon'
import PageHeader from '../components/ui/PageHeader'
import SectionCard from '../components/ui/SectionCard'
import '../components/ui/list.css'
import { useAuth } from '../context/AuthContext'
import { fileUrl } from '../services/httpClient'
import { getMe, updateProfile } from '../services/userService'
import { formatDate } from '../utils/format'
import { applyServerErrors } from '../utils/formErrors'
import { ROLE_LABELS } from '../utils/roles'

// Giống quy tắc của backend (uploadMiddleware)
const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const AVATAR_MAX_SIZE = 2 * 1024 * 1024

// Chữ theo vai trò: ai nhìn thấy hồ sơ này và ở đâu
const ROLE_COPY = {
  TENANT: {
    description: 'Chủ trọ thấy họ tên, số điện thoại và email này khi bạn gửi yêu cầu thuê.',
    contactHint: 'Chủ trọ gọi số này để hẹn xem phòng, ký hợp đồng.',
    previewTitle: 'Chủ trọ thấy bạn thế nào',
    previewHint: 'Trong yêu cầu thuê bạn gửi',
  },
  OWNER: {
    description: 'Người thuê thấy ảnh, họ tên và số điện thoại này trên trang phòng và hợp đồng.',
    contactHint: 'Người thuê gọi số này khi muốn xem phòng.',
    previewTitle: 'Người thuê thấy bạn thế nào',
    previewHint: 'Ở mục Liên hệ chủ nhà trên trang phòng',
  },
  ADMIN: {
    description: 'Họ tên của bạn hiện ở mục người duyệt trên các tin đăng.',
    contactHint: 'Dùng cho tài khoản quản trị.',
    previewTitle: 'Quản trị viên khác thấy gì',
    previewHint: 'Trên tin đăng bạn đã duyệt',
  },
}

// UC-10: Cập nhật hồ sơ cá nhân (dùng chung cho người thuê, chủ trọ, quản trị viên).
// Dải nhận diện (ảnh, tên, vai trò) trên cùng; form liên hệ bên trái; bên phải xem trước người khác thấy gì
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
  const [passwordOpen, setPasswordOpen] = useState(false)
  const watchedName = Form.useWatch('fullName', form)
  const watchedPhone = Form.useWatch('phone', form)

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

  const copy = ROLE_COPY[profile.role] ?? ROLE_COPY.TENANT
  const avatarSrc = preview || fileUrl(profile.avatar)
  const initial = profile.fullName.trim().charAt(0).toUpperCase()
  // Phần xem trước đi theo ô đang gõ; ô trống thì dùng giá trị đã lưu
  const shownName = watchedName?.trim() || profile.fullName
  const shownPhone = watchedPhone?.trim() || profile.phone
  const joined = profile.createdAt ? new Date(profile.createdAt) : null

  return (
    <div className="dh-profile">
      <PageHeader title="Hồ sơ cá nhân" description={copy.description} />
      {result && <Alert type={result.type} title={result.text} showIcon role={result.type === 'error' ? 'alert' : 'status'} style={{ marginBottom: 16 }} />}

      <Form
        form={form}
        layout="vertical"
        onFinish={onFinish}
        initialValues={{ fullName: profile.fullName, phone: profile.phone }}
        requiredMark={false}
      >
        {/* Dải nhận diện: ảnh đại diện (đổi ảnh tại chỗ), họ tên đã lưu, vai trò, ngày tham gia */}
        <section className="dh-profile-id" aria-labelledby="profile-name">
          <Avatar size={96} className="dh-avatar dh-avatar--lg dh-profile-id__avatar" src={avatarSrc}>
            {initial}
          </Avatar>
          <div className="dh-profile-id__body">
            <h2 id="profile-name" className="dh-profile-id__name">
              {profile.fullName}
            </h2>
            <p className="dh-profile-id__meta">
              <span className="dh-role-chip">{ROLE_LABELS[profile.role]}</span>
              {joined && (
                <span className="dh-profile-id__since">
                  <Icon as={CalendarDays} size={16} />
                  Tham gia từ tháng {joined.getMonth() + 1}/{joined.getFullYear()}
                </span>
              )}
            </p>
          </div>
          <div className="dh-profile-id__photo">
            <Upload accept=".jpg,.jpeg,.png,.webp" showUploadList={false} beforeUpload={chooseAvatar}>
              <Button icon={<Icon as={Camera} size={18} />}>{profile.avatar || avatarFile ? 'Đổi ảnh' : 'Thêm ảnh'}</Button>
            </Upload>
            <span className="dh-profile-id__hint">
              {avatarFile ? `Ảnh mới: ${avatarFile.name}` : 'JPG, PNG hoặc WEBP, tối đa 2 MB'}
            </span>
            {avatarError && (
              <p className="dh-field-error" role="alert" data-field-error="avatar">
                {avatarError}
              </p>
            )}
          </div>
        </section>

        <div className="dh-profile__grid">
          <div className="dh-profile__main">
            <SectionCard title="Thông tin liên hệ" description={copy.contactHint}>
              <div className="dh-profile__fields">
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
                  <Input autoComplete="tel" inputMode="tel" />
                </Form.Item>
              </div>
              <div className="dh-form-actions dh-profile__actions">
                {avatarFile && <p className="dh-form-actions__note">Ảnh đại diện mới được lưu cùng lúc.</p>}
                <Button type="primary" htmlType="submit" loading={saving}>
                  Lưu thay đổi
                </Button>
              </div>
            </SectionCard>

            <SectionCard title="Tài khoản">
              <dl className="dh-profile-account">
                <div>
                  <dt>Email đăng nhập</dt>
                  <dd>{profile.email}</dd>
                  <dd className="dh-profile-account__note">Không đổi được</dd>
                </div>
                <div>
                  <dt>Trạng thái</dt>
                  <dd>
                    <StatusTag type="user" status={profile.status} />
                  </dd>
                </div>
                {joined && (
                  <div>
                    <dt>Ngày tham gia</dt>
                    <dd>{formatDate(profile.createdAt)}</dd>
                  </div>
                )}
              </dl>
              <div className="dh-profile-security">
                <div>
                  <h3 className="dh-profile-security__title">Mật khẩu</h3>
                  <p className="dh-profile-security__note">Đổi xong, các thiết bị khác sẽ phải đăng nhập lại.</p>
                </div>
                <Button icon={<Icon as={KeyRound} size={18} />} onClick={() => setPasswordOpen(true)}>
                  Đổi mật khẩu
                </Button>
              </div>
            </SectionCard>
          </div>

          <SectionCard title={copy.previewTitle} description={copy.previewHint}>
            {/* Chỉ để xem: vẽ lại dòng liên hệ ở trang thật, không bấm được */}
            <div className={`dh-profile-preview dh-profile-preview--${profile.role.toLowerCase()}`}>
              {profile.role === 'OWNER' && (
                <>
                  <div className="dh-profile-preview__person">
                    <Avatar size={48} className="dh-avatar" src={avatarSrc}>
                      {initial}
                    </Avatar>
                    <div>
                      <p className="dh-profile-preview__name">{shownName}</p>
                      <p className="dh-profile-preview__role">Chủ nhà</p>
                    </div>
                  </div>
                  <p className="dh-profile-preview__call">
                    <Icon as={Phone} size={18} />
                    Gọi {shownPhone}
                  </p>
                </>
              )}
              {profile.role === 'TENANT' && (
                <>
                  <p className="dh-profile-preview__line">
                    <span className="dh-text-muted">Người thuê</span>
                    <strong>{shownName}</strong>
                  </p>
                  <p className="dh-profile-preview__line">
                    <Icon as={Phone} size={16} />
                    {shownPhone}
                  </p>
                  <p className="dh-profile-preview__line">
                    <Icon as={Mail} size={16} />
                    <span className="dh-profile-preview__email">{profile.email}</span>
                  </p>
                </>
              )}
              {profile.role === 'ADMIN' && (
                <div className="dh-reply dh-reply--success">
                  <span className="dh-reply__label">Đã duyệt</span>
                  Bởi {shownName}
                </div>
              )}
            </div>
          </SectionCard>
        </div>
      </Form>
      {passwordOpen && <ChangePasswordModal onClose={() => setPasswordOpen(false)} />}
    </div>
  )
}
