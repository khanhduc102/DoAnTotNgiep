import { Avatar, Button, Drawer, Grid, Layout, Menu, Space, Tag, Typography } from 'antd'
import { Suspense, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router'
import PageState from '../components/common/PageState'
import { ROLE_MENUS, selectedMenuKey } from '../config/menu'
import { useAuth } from '../context/AuthContext'
import { fileUrl } from '../services/httpClient'
import { ROLE_LABELS } from '../utils/roles'

const { Header, Sider, Content, Footer } = Layout
const { Text } = Typography

const logoStyle = { color: '#fff', fontWeight: 700, fontSize: 20, whiteSpace: 'nowrap' }
const footer = <Footer style={{ textAlign: 'center' }}>DUCHOME © 2026 - Website cho thuê phòng trọ, căn hộ</Footer>

function PageContent() {
  return (
    <Content style={{ padding: 16 }}>
      <div style={{ maxWidth: 1200, margin: '0 auto' }}>
        {/* Trang tải riêng (React.lazy) hiện vòng chờ trong lúc tải mã */}
        <Suspense fallback={<PageState status="loading" />}>
          <Outlet />
        </Suspense>
      </div>
    </Content>
  )
}

// Khách chưa đăng nhập: header ngang với Tìm phòng (màn hình rộng), Đăng nhập / Đăng ký
function GuestLayout() {
  const navigate = useNavigate()
  const screens = Grid.useBreakpoint()
  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Header style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 16px' }}>
        <Link to="/" style={logoStyle}>
          DUCHOME
        </Link>
        <Space>
          {screens.sm && (
            <Button type="text" style={{ color: '#fff' }} onClick={() => navigate('/rooms')}>
              Tìm phòng
            </Button>
          )}
          <Button onClick={() => navigate('/login')}>Đăng nhập</Button>
          <Button type="primary" onClick={() => navigate('/register')}>
            Đăng ký
          </Button>
        </Space>
      </Header>
      <PageContent />
      {footer}
    </Layout>
  )
}

// Đã đăng nhập: menu dọc theo vai trò (điện thoại: mở bằng nút ☰), header có avatar, tên, Đăng xuất.
// Màn rất hẹp (< 576px) nút Đăng xuất chuyển xuống cuối menu ☰ để header không bị tràn.
function UserLayout({ user, logout }) {
  const navigate = useNavigate()
  const location = useLocation()
  const screens = Grid.useBreakpoint()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const isDesktop = screens.lg

  const items = ROLE_MENUS[user.role]
  const menu = (
    <Menu
      mode="inline"
      selectedKeys={[selectedMenuKey(items, location.pathname)]}
      items={items.map((item) => ({ key: item.path, label: item.label }))}
      onClick={({ key }) => {
        navigate(key)
        setDrawerOpen(false)
      }}
      style={{ borderInlineEnd: 'none' }}
    />
  )

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <Layout style={{ minHeight: '100vh' }}>
      <Header style={{ display: 'flex', alignItems: 'center', gap: 12, padding: '0 16px' }}>
        {!isDesktop && (
          <Button aria-label="Mở menu" onClick={() => setDrawerOpen(true)}>
            ☰
          </Button>
        )}
        <Link to="/" style={logoStyle}>
          DUCHOME
        </Link>
        <div style={{ flex: 1 }} />
        <Link to="/profile" aria-label="Hồ sơ cá nhân" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <Avatar src={fileUrl(user.avatar)} style={{ backgroundColor: '#1677ff' }}>
            {user.fullName.trim().charAt(0).toUpperCase()}
          </Avatar>
          {screens.md && <Text style={{ color: '#fff' }}>{user.fullName}</Text>}
        </Link>
        {screens.sm && <Tag color="blue">{ROLE_LABELS[user.role]}</Tag>}
        {screens.sm && <Button onClick={handleLogout}>Đăng xuất</Button>}
      </Header>
      <Layout>
        {isDesktop && (
          <Sider width={220} theme="light">
            {menu}
          </Sider>
        )}
        <Layout>
          <PageContent />
          {footer}
        </Layout>
      </Layout>
      {!isDesktop && (
        <Drawer
          title={ROLE_LABELS[user.role]}
          placement="left"
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          size={260}
          styles={{ body: { padding: 0 } }}
          footer={
            !screens.sm && (
              <Button block onClick={handleLogout}>
                Đăng xuất
              </Button>
            )
          }
        >
          {menu}
        </Drawer>
      )}
    </Layout>
  )
}

export default function MainLayout() {
  const { user, logout } = useAuth()
  return user ? <UserLayout user={user} logout={logout} /> : <GuestLayout />
}
