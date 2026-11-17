import { App, Avatar, Button, Flex, Input, Result, Select, Table, Tag, Typography } from 'antd'
import { useEffect, useState } from 'react'
import { useSearchParams } from 'react-router'
import PageState from '../../components/common/PageState'
import StatusTag from '../../components/common/StatusTag'
import { USER_STATUSES } from '../../config/statuses'
import { listUsers, lockUser, unlockUser } from '../../services/adminUserService'
import { useCompactSize } from '../../hooks/useResponsive'
import { fileUrl } from '../../services/httpClient'
import { formatDate } from '../../utils/format'
import { ROLE_LABELS } from '../../utils/roles'

const { Title, Text } = Typography

const PAGE_SIZE = 10
const ROLE_COLORS = { TENANT: 'blue', OWNER: 'purple', ADMIN: 'gold' }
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

  const columns = [
    {
      title: 'Người dùng',
      key: 'user',
      // Cố định cột Người dùng khi bảng cuộn ngang trên màn hẹp
      fixed: 'left',
      width: 240,
      render: (_, user) => (
        <Flex gap={8} align="center">
          <Avatar src={fileUrl(user.avatar)} style={{ backgroundColor: '#1677ff', flex: 'none' }}>
            {user.fullName.trim().charAt(0).toUpperCase()}
          </Avatar>
          <Flex vertical style={{ minWidth: 0 }}>
            <Text strong>{user.fullName}</Text>
            <Text type="secondary">{user.email}</Text>
          </Flex>
        </Flex>
      ),
    },
    { title: 'Số điện thoại', dataIndex: 'phone', key: 'phone' },
    {
      title: 'Vai trò',
      dataIndex: 'role',
      key: 'role',
      render: (role) => <Tag color={ROLE_COLORS[role]}>{ROLE_LABELS[role]}</Tag>,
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
      render: (_, user) => {
        // Không khóa được quản trị viên (kể cả chính mình)
        if (user.role === 'ADMIN') return <Text type="secondary">—</Text>
        return user.status === 'ACTIVE' ? (
          <Button danger size={actionSize} onClick={() => confirmChange(user, true)}>
            Khóa
          </Button>
        ) : (
          <Button size={actionSize} onClick={() => confirmChange(user, false)}>
            Mở khóa
          </Button>
        )
      },
    },
  ]

  const renderContent = () => {
    if (!result) return <PageState status="loading" />
    if (result.error?.status === 400) {
      return (
        <Result
          status="warning"
          title={result.error.message}
          subTitle={Object.values(result.error.errors ?? {}).join('. ')}
          extra={
            <Button type="primary" onClick={() => setSearchParams({})}>
              Xóa bộ lọc
            </Button>
          }
        />
      )
    }
    if (result.error) return <PageState status="error" message={result.error.message} onRetry={reload} />
    return (
      <Table
        rowKey="id"
        columns={columns}
        dataSource={result.items}
        loading={loading}
        scroll={{ x: 820 }}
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
    <Flex vertical gap={12}>
      <Title level={3} style={{ margin: 0 }}>
        Quản lý tài khoản
      </Title>
      <Flex gap={8} wrap>
        <Input.Search
          key={filters.q ?? ''}
          defaultValue={filters.q}
          placeholder="Tìm theo email hoặc họ tên"
          allowClear
          maxLength={100}
          onSearch={(value) => goTo({ q: value })}
          style={{ width: 280, maxWidth: '100%' }}
        />
        <Select
          aria-label="Vai trò"
          placeholder="Tất cả vai trò"
          allowClear
          options={ROLE_OPTIONS}
          value={filters.role}
          onChange={(value) => goTo({ role: value })}
          style={{ width: 170 }}
        />
        <Select
          aria-label="Trạng thái"
          placeholder="Tất cả trạng thái"
          allowClear
          options={STATUS_OPTIONS}
          value={filters.status}
          onChange={(value) => goTo({ status: value })}
          style={{ width: 170 }}
        />
      </Flex>
      {renderContent()}
    </Flex>
  )
}
