import { Alert, Avatar, Button, Checkbox, DatePicker, Form, Input, Select, TimePicker, Upload } from 'antd'
import dayjs from 'dayjs'
import { CalendarDays, Camera, Clock, KeyRound, Mail, Phone, UserRound } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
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
import {
  BIO_MAX_LENGTH,
  GENDER_OPTIONS,
  HABIT_OPTIONS,
  MIN_AGE,
  OCCUPATION_OPTIONS,
  ageFromDay,
  formatContactHours,
  habitLabel,
  tenantSummary,
} from '../utils/profile'
import { ROLE_LABELS } from '../utils/roles'

// Giống quy tắc của backend (uploadMiddleware)
const AVATAR_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const AVATAR_MAX_SIZE = 2 * 1024 * 1024
const PROFILE_FIELDS = ['fullName', 'phone', 'gender', 'birthDate', 'bio', 'occupation', 'habits', 'contactHours']

// Chữ theo vai trò: ai nhìn thấy hồ sơ này và ở đâu
const ROLE_COPY = {
  TENANT: {
    description: 'Chủ trọ thấy họ tên, số điện thoại và email này khi bạn gửi yêu cầu thuê.',
    contactHint: 'Chủ trọ gọi số này để hẹn xem phòng, ký hợp đồng.',
    introHint: 'Chủ trọ thấy các mục này trong yêu cầu thuê của bạn. Ngày sinh chỉ hiện thành tuổi.',
    bioLabel: 'Giới thiệu ngắn',
    bioPlaceholder: 'VD: Mình làm văn phòng, đi sớm về đúng giờ, ở gọn gàng',
    previewTitle: 'Chủ trọ thấy bạn thế nào',
    previewHint: 'Trong yêu cầu thuê bạn gửi',
  },
  OWNER: {
    description: 'Người thuê thấy ảnh, họ tên và số điện thoại này trên trang phòng và hợp đồng.',
    contactHint: 'Người thuê gọi số này khi muốn xem phòng.',
    introHint: 'Người thuê thấy lời giới thiệu và giờ nhận liên hệ trên trang phòng. Giới tính, ngày sinh chỉ bạn thấy.',
    bioLabel: 'Giới thiệu chủ nhà',
    bioPlaceholder: 'VD: Tôi ở ngay tầng 1, có việc gì báo là sửa trong ngày',
    previewTitle: 'Người thuê thấy bạn thế nào',
    previewHint: 'Ở mục Liên hệ chủ nhà trên trang phòng',
  },
  ADMIN: {
    description: 'Họ tên của bạn hiện ở mục người duyệt trên các tin đăng.',
    contactHint: 'Dùng cho tài khoản quản trị.',
    introHint: 'Chỉ bạn thấy các mục này.',
    bioLabel: 'Giới thiệu ngắn',
    bioPlaceholder: '',
    previewTitle: 'Quản trị viên khác thấy gì',
    previewHint: 'Trên tin đăng bạn đã duyệt',
  },
}

// Ngày sinh: chỉ chọn được ngày đủ MIN_AGE tuổi và không quá 100 tuổi (backend kiểm tra lại)
const isBirthDateOutOfRange = (current) =>
  Boolean(current) && (current.isAfter(dayjs().subtract(MIN_AGE, 'year'), 'day') || current.isBefore(dayjs().subtract(100, 'year'), 'day'))

// "08:00-21:00" <-> [dayjs, dayjs] cho ô chọn khoảng giờ
const toTime = (time) => {
  const [hour, minute] = time.split(':').map(Number)
  return dayjs().hour(hour).minute(minute).second(0).millisecond(0)
}
const toTimeRange = (value) => (value ? value.split('-').map(toTime) : undefined)
const fromTimeRange = (range) => (range?.[0] && range?.[1] ? `${range[0].format('HH:mm')}-${range[1].format('HH:mm')}` : null)

// Hồ sơ từ server -> giá trị form
function toFormValues(profile) {
  return {
    fullName: profile.fullName,
    phone: profile.phone,
    gender: profile.gender ?? undefined,
    birthDate: profile.birthDate ? dayjs(profile.birthDate) : undefined,
    bio: profile.bio ?? '',
    occupation: profile.occupation ?? undefined,
    habits: profile.habits ?? [],
    contactHours: toTimeRange(profile.contactHours),
  }
}

// UC-10: Cập nhật hồ sơ cá nhân (dùng chung cho người thuê, chủ trọ, quản trị viên).
// Dải nhận diện (ảnh, tên, vai trò) trên cùng; bên trái liên hệ, giới thiệu (cùng một nút lưu) và tài khoản;
// bên phải xem trước người khác thấy gì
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
  // Nút Lưu ở cuối trang, thông báo và ảnh đại diện ở đầu trang: lưu xong thì cuộn tới chỗ có kết quả
  const avatarRef = useRef(null)
  const resultRef = useRef(null)
  const watched = {
    fullName: Form.useWatch('fullName', form),
    phone: Form.useWatch('phone', form),
    gender: Form.useWatch('gender', form),
    birthDate: Form.useWatch('birthDate', form),
    bio: Form.useWatch('bio', form),
    occupation: Form.useWatch('occupation', form),
    habits: Form.useWatch('habits', form),
    contactHours: Form.useWatch('contactHours', form),
  }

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

  useEffect(() => {
    if (avatarError) avatarRef.current?.scrollIntoView({ block: 'center' })
  }, [avatarError])

  useEffect(() => {
    if (result) resultRef.current?.scrollIntoView({ block: 'center' })
  }, [result])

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

  // Bước 6-12: gửi thông tin đã sửa, hiển thị hồ sơ đã cập nhật.
  // Chỉ gửi các mục của đúng vai trò (backend từ chối nghề nghiệp của chủ trọ, giờ liên hệ của người thuê...)
  const onFinish = async (values) => {
    setSaving(true)
    setResult(null)
    // Lỗi của lần chọn ảnh trước (file sai loại không được gửi đi) không còn đúng nữa
    setAvatarError(null)
    try {
      const updated = await updateProfile({
        fullName: values.fullName,
        phone: values.phone,
        avatarFile,
        gender: values.gender ?? null,
        birthDate: values.birthDate ? values.birthDate.format('YYYY-MM-DD') : null,
        bio: values.bio?.trim() || null,
        ...(profile.role === 'TENANT' && { occupation: values.occupation ?? null, habits: values.habits ?? [] }),
        ...(profile.role === 'OWNER' && { contactHours: fromTimeRange(values.contactHours) }),
      })
      setProfile(updated)
      updateUser(updated)
      form.setFieldsValue(toFormValues(updated))
      setAvatarFile(null)
      setPreview(null)
      setResult({ type: 'success', text: 'Cập nhật hồ sơ thành công' })
    } catch (err) {
      const mapped = applyServerErrors(form, err, PROFILE_FIELDS)
      if (err.errors?.avatar) {
        // Bỏ ảnh bị máy chủ từ chối (không gửi lại ở lần lưu sau), ảnh đại diện trở về ảnh đã lưu
        setAvatarError(err.errors.avatar)
        setAvatarFile(null)
        setPreview(null)
      } else if (mapped) {
        form.scrollToField(PROFILE_FIELDS.find((name) => err.errors[name]), { block: 'center' })
      } else {
        setResult({ type: 'error', text: err.message })
      }
    } finally {
      setSaving(false)
    }
  }

  if (loadError) return <PageState status="error" message={loadError} />
  if (!profile) return <PageState status="loading" />

  const copy = ROLE_COPY[profile.role] ?? ROLE_COPY.TENANT
  const isTenant = profile.role === 'TENANT'
  const isOwner = profile.role === 'OWNER'
  const avatarSrc = preview || fileUrl(profile.avatar)
  const initial = profile.fullName.trim().charAt(0).toUpperCase()
  // Phần xem trước đi theo ô đang gõ; ô trống thì dùng giá trị đã lưu (họ tên, SĐT bắt buộc)
  const shownName = watched.fullName?.trim() || profile.fullName
  const shownPhone = watched.phone?.trim() || profile.phone
  const shownBio = watched.bio?.trim()
  const shownSummary = tenantSummary({
    occupation: watched.occupation,
    age: ageFromDay(watched.birthDate ? watched.birthDate.format('YYYY-MM-DD') : null),
    gender: watched.gender,
  })
  const shownHours = formatContactHours(fromTimeRange(watched.contactHours))
  const joined = profile.createdAt ? new Date(profile.createdAt) : null

  return (
    <div className="dh-profile">
      <PageHeader title="Hồ sơ cá nhân" description={copy.description} />
      {result && (
        <div ref={resultRef}>
          <Alert type={result.type} title={result.text} showIcon role={result.type === 'error' ? 'alert' : 'status'} style={{ marginBottom: 16 }} />
        </div>
      )}

      {/* Dải nhận diện: ảnh đại diện (đổi ảnh tại chỗ, lưu cùng nút Lưu thay đổi), họ tên đã lưu, vai trò, ngày tham gia */}
      <section ref={avatarRef} className="dh-profile-id" aria-labelledby="profile-name">
        <Avatar size={96} className="dh-avatar dh-avatar--lg dh-profile-id__avatar" src={avatarSrc} alt={profile.fullName}>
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
          <Form
            form={form}
            layout="vertical"
            className="dh-profile__form"
            onFinish={onFinish}
            scrollToFirstError={{ block: 'center' }}
            initialValues={toFormValues(profile)}
            requiredMark={false}
          >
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
            </SectionCard>

            <SectionCard title="Giới thiệu" description={copy.introHint}>
              <div className={`dh-profile__fields${isTenant ? ' dh-profile__fields--3' : ''}`}>
                <Form.Item name="gender" label="Giới tính">
                  <Select allowClear options={GENDER_OPTIONS} placeholder="Chọn" />
                </Form.Item>
                <Form.Item name="birthDate" label="Ngày sinh">
                  <DatePicker
                    format="DD/MM/YYYY"
                    disabledDate={isBirthDateOutOfRange}
                    defaultPickerValue={dayjs().subtract(22, 'year')}
                    style={{ width: '100%' }}
                    placeholder="Chọn ngày"
                  />
                </Form.Item>
                {isTenant && (
                  <Form.Item name="occupation" label="Nghề nghiệp">
                    <Select allowClear options={OCCUPATION_OPTIONS} placeholder="Chọn" />
                  </Form.Item>
                )}
                {isOwner && (
                  <Form.Item name="contactHours" label="Giờ nhận liên hệ">
                    <TimePicker.RangePicker
                      format="HH:mm"
                      minuteStep={15}
                      needConfirm={false}
                      placeholder={['Từ', 'Đến']}
                      style={{ width: '100%' }}
                      // Enter ở ô giờ chỉ xác nhận giờ vừa gõ (ô tự xử lý trước), không gửi cả form hồ sơ
                      onKeyDown={(event) => event.key === 'Enter' && event.preventDefault()}
                    />
                  </Form.Item>
                )}
              </div>
              {isTenant && (
                <Form.Item name="habits" label="Thói quen sinh hoạt">
                  <Checkbox.Group className="dh-check-grid dh-check-grid--2" options={HABIT_OPTIONS} />
                </Form.Item>
              )}
              <Form.Item name="bio" label={copy.bioLabel}>
                <Input.TextArea rows={3} showCount maxLength={BIO_MAX_LENGTH} placeholder={copy.bioPlaceholder} />
              </Form.Item>
            </SectionCard>

            <div className="dh-form-actions dh-profile-savebar">
              <p className="dh-form-actions__note">
                {avatarFile ? 'Lưu cả thông tin liên hệ, giới thiệu và ảnh đại diện mới.' : 'Lưu cả thông tin liên hệ và giới thiệu.'}
              </p>
              <Button type="primary" htmlType="submit" loading={saving}>
                Lưu thay đổi
              </Button>
            </div>
          </Form>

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
            {isOwner && (
              <>
                <div className="dh-profile-preview__person">
                  <Avatar size={48} className="dh-avatar" src={avatarSrc} alt={shownName}>
                    {initial}
                  </Avatar>
                  <div>
                    <p className="dh-profile-preview__name">{shownName}</p>
                    <p className="dh-profile-preview__role">Chủ nhà</p>
                  </div>
                </div>
                {shownBio && <p className="dh-person-bio">{shownBio}</p>}
                {shownHours && (
                  <p className="dh-person-hours">
                    <Icon as={Clock} size={16} />
                    Nhận gọi {shownHours}
                  </p>
                )}
                <p className="dh-profile-preview__call">
                  <Icon as={Phone} size={18} />
                  Gọi {shownPhone}
                </p>
              </>
            )}
            {isTenant && (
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
                {shownSummary && (
                  <p className="dh-profile-preview__line">
                    <Icon as={UserRound} size={16} />
                    {shownSummary}
                  </p>
                )}
                {watched.habits?.length > 0 && (
                  <ul className="dh-trait-list">
                    {HABIT_OPTIONS.filter((option) => watched.habits.includes(option.value)).map((option) => (
                      <li key={option.value} className="dh-trait">
                        {habitLabel(option.value)}
                      </li>
                    ))}
                  </ul>
                )}
                {shownBio && <p className="dh-person-bio">{shownBio}</p>}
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
      {passwordOpen && <ChangePasswordModal onClose={() => setPasswordOpen(false)} />}
    </div>
  )
}
