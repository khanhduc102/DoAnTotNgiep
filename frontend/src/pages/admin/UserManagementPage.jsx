import { App, Avatar, Button, Flex, Input, Select, Typography } from 'antd'
import { CalendarDays, Lock, LockOpen, Mail, Phone, Search } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import PageState from '../../components/common/PageState'
import StatusTag from '../../components/common/StatusTag'
import { CLEARABLE } from '../../components/ui/clearable'
import EmptyState from '../../components/ui/EmptyState'
import Icon from '../../components/ui/Icon'
import ItemCard from '../../components/ui/ItemCard'
import PageHeader from '../../components/ui/PageHeader'
import ResponsiveList from '../../components/ui/ResponsiveList'
import { USER_STATUSES } from '../../config/statuses'
import { listUsers, lockUser, unlockUser } from '../../services/adminUserService'
import { useCompactSize } from '../../hooks/useResponsive'
import { fileUrl } from '../../services/httpClient'
import { formatDate } from '../../utils/format'
import { ROLE_LABELS } from '../../utils/roles'
import '../../components/ui/list.css'

const { Text } = Typography

const PAGE_SIZE = 10
const ROLE_OPTIONS = Object.entries(ROLE_LABELS).map(([value, label]) => ({ value, label }))
const STATUS_OPTIONS = Object.entries(USER_STATUSES).map(([value, { label }]) => ({ value, label }))
const FILTER_KEYS = ['role', 'status', 'q']

// UC-08: Admin xem, lọc, tìm tài khoản; khóa / mở khóa có xác nhận.
// Bộ lọc và trang nằm trên URL (?role=&status=&q=&page=) để làm mới trang vẫn giữ nguyên.
export default function UserManagementPage() {
  const { message, modal } = App.useApp()
  const [searchParams, setSearchParams] = useSearchParams()
  const actionSize = useCompactSize()
  const filters = Object.fromEntries(FILTER_KEYS.map((key) => [key, searchParams.get(key) || undefined]))
  const page = Math.max(Number.parseInt(searchParams.get('page'), 10) || 1, 1)

  const query = new URLSearchParams()
  FILTER_KEYS.forEach((key) => filters[key] && query.set(key, filters[key]))
  query.set('page', String(page))
  query.set('limit', String(PAGE_SIZE))

  const [reloadKey, setReloadKey] = useState(0)
  const [result, setResult] = useState(null)
  const requestKey = `${query}|${reloadKey}`
  const loading = result?.key !== requestKey

  useEffect(() => {
    let active = true
    listUsers(requestKey.split('|')[0])
      .then((data) => active && setResult({ key: requestKey, ...data }))
      .catch((error) => active && setResult({ key: requestKey, error }))
    return () => {
      active = false
    }
  }, [requestKey])

  // Đổi bộ lọc thì về trang 1
  const goTo = (changes) => {
    const next = { ...filters, page: 1, ...changes }
    const params = {}
    FILTER_KEYS.forEach((key) => {
      const value = typeof next[key] === 'string' ? next[key].trim() : next[key]
      if (value) params[key] = value
    })
    if (next.page > 1) params.page = String(next.page)
    setSearchParams(params)
  }
  const reload = () => setReloadKey((key) => key + 1)

  const confirmChange = (user, locking) => {
    modal.confirm({
      title: `${locking ? 'Khóa' : 'Mở khóa'} tài khoản ${user.fullName}?`,
      content: locking
        ? `${user.email} sẽ không đăng nhập được và bị đăng xuất khỏi mọi phiên đang dùng.`
        : `${user.email} sẽ đăng nhập và sử dụng hệ thống bình thường trở lại.`,
      okText: locking ? 'Khóa' : 'Mở khóa',
      okButtonProps: { danger: locking },
      cancelText: 'Hủy',
      onOk: async () => {
        try {
          await (locking ? lockUser(user.id) : unlockUser(user.id))
          message.success(locking ? 'Đã khóa tài khoản' : 'Đã mở khóa tài khoản')
        } catch (err) {
          message.error(err.message)
        }
        // Tải lại cả khi lỗi (vd 409: Admin khác vừa đổi trạng thái) để bảng hiện đúng trạng thái mới nhất
        reload()
      },
    })
  }

  // Không khóa được quản trị viên (kể cả chính mình)
  const renderAction = (user) => {
    if (user.role === 'ADMIN') return null
    return user.status === 'ACTIVE' ? (
      <Button danger size={actionSize} icon={<Icon as={Lock} size={16} />} onClick={() => confirmChange(user, true)}>
        Khóa
      </Button>
    ) : (
      <Button size={actionSize} icon={<Icon as={LockOpen} size={16} />} onClick={() => confirmChange(user, false)}>
        Mở khóa
      </Button>
    )
  }

  const avatarOf = (user) => (
    <Avatar className="dh-avatar" src={fileUrl(user.avatar)} alt={user.fullName} style={{ flex: 'none' }}>
      {user.fullName.trim().charAt(0).toUpperCase()}
    </Avatar>
  )

  // Thẻ một tài khoản trên màn hẹp (thay cho dòng bảng)
  const renderCard = (user) => (
    <ItemCard
      data-user-id={user.id}
      title={
        <span className="dh-inline">
          {avatarOf(user)}
          {user.fullName}
        </span>
      }
      badges={
        <>
          <span className="dh-role-chip">{ROLE_LABELS[user.role]}</span>
          <StatusTag type="user" status={user.status} />
        </>
      }
      actions={renderAction(user)}
    >
      <p className="dh-party dh-party--stack">
        <a href={`mailto:${user.email}`} className="dh-party__link">
          <Icon as={Mail} size={16} />
          {user.email}
        </a>
        <a href={`tel:${user.phone}`} className="dh-party__link">
          <Icon as={Phone} size={16} />
          {user.phone}
        </a>
      </p>
      <p className="dh-item__meta">
        <Icon as={CalendarDays} size={16} />
        Tạo ngày {formatDate(user.createdAt)}
      </p>
    </ItemCard>
  )

  const columns = [
    {
      // Số điện thoại gộp vào ô này (bỏ cột riêng) để bảng vừa bề ngang từ 1200px
      title: 'Người dùng',
      key: 'user',
      render: (_, user) => (
        <Flex gap={8} align="center">
          {avatarOf(user)}
          {/* Giới hạn bề ngang để email dài hiện một dòng, cắt bằng "…" (rê chuột để xem đủ), không đẩy bảng tràn */}
          <Flex vertical style={{ minWidth: 0, maxWidth: 220 }}>
            <Text strong>{user.fullName}</Text>
            <Text type="secondary" ellipsis={{ tooltip: user.email }}>
              {user.email}
            </Text>
            <Text type="secondary" className="dh-number">
              {user.phone}
            </Text>
          </Flex>
        </Flex>
      ),
    },
    {
      title: 'Vai trò',
      dataIndex: 'role',
      key: 'role',
      render: (role) => <span className="dh-role-chip">{ROLE_LABELS[role]}</span>,
    },
    {
      title: 'Trạng thái',
      dataIndex: 'status',
      key: 'status',
      render: (status) => <StatusTag type="user" status={status} />,
    },
    { title: 'Ngày tạo', dataIndex: 'createdAt', key: 'createdAt', render: formatDate },
    {
      title: 'Thao tác',
      key: 'action',
      align: 'center',
      render: (_, user) => renderAction(user) ?? <Text type="secondary">—</Text>,
    },
  ]

  const renderContent = () => {
    if (!result) return <PageState status="loading" />
    if (result.error?.status === 400) {
      return (
        <EmptyState
          tone="error"
          title={result.error.message}
          description={Object.values(result.error.errors ?? {}).join('. ')}
          action={
            <Button type="primary" onClick={() => setSearchParams({})}>
              Xóa bộ lọc
            </Button>
          }
        />
      )
    }
    if (result.error) return <PageState status="error" message={result.error.message} onRetry={reload} />
    return (
      <ResponsiveList
        rowKey="id"
        // Bảng 6 cột cần khoảng 900px; dưới 1200px (có menu bên trái) hiện dạng thẻ
        cardsBelow="xl"
        renderCard={renderCard}
        columns={columns}
        dataSource={result.items}
        loading={loading}
        locale={{ emptyText: 'Không có tài khoản phù hợp' }}
        pagination={{
          current: page,
          pageSize: PAGE_SIZE,
          total: result.pagination.total,
          showSizeChanger: false,
          showTotal: (total) => `${total} tài khoản`,
          onChange: (next) => goTo({ page: next }),
        }}
      />
    )
  }

  return (
    <>
      <PageHeader title="Quản lý tài khoản" description="Tìm, lọc tài khoản và khóa / mở khóa khi cần. Không khóa được tài khoản quản trị." />
      <div className="dh-filter-bar">
        <Input.Search
          className="dh-filter-bar__wide"
          key={filters.q ?? ''}
          defaultValue={filters.q}
          placeholder="Tìm theo email hoặc họ tên"
          allowClear={CLEARABLE}
          maxLength={100}
          onSearch={(value) => goTo({ q: value })}
          aria-label="Tìm theo email hoặc họ tên"
          enterButton={<Button aria-label="Tìm" icon={<Icon as={Search} size={18} />} />}
        />
        <Select
          aria-label="Vai trò"
          placeholder="Tất cả vai trò"
          allowClear
          options={ROLE_OPTIONS}
          value={filters.role}
          onChange={(value) => goTo({ role: value })}
        />
        <Select
          aria-label="Trạng thái"
          placeholder="Tất cả trạng thái"
          allowClear
          options={STATUS_OPTIONS}
          value={filters.status}
          onChange={(value) => goTo({ status: value })}
        />
      </div>
      {renderContent()}
    </>
  )
}
