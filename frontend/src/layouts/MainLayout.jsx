import { Avatar, Button, Drawer, Grid, Layout, Menu } from 'antd'
import { LogOut, Menu as MenuIcon, Search } from 'lucide-react'
import { Suspense, useState } from 'react'
import { Link, Outlet, useLocation, useNavigate } from 'react-router'
import PageState from '../components/common/PageState'
import Icon from '../components/ui/Icon'
import Logo from '../components/ui/Logo'
import { ROLE_MENUS, selectedMenuKey } from '../config/menu'
import { useAuth } from '../context/AuthContext'
import { fileUrl } from '../services/httpClient'
import { layout } from '../theme/tokens'
import { ROLE_LABELS } from '../utils/roles'
import './MainLayout.css'

const { Header, Sider, Content, Footer } = Layout

const footer = <Footer className="dh-footer">DUCHOME © 2026 · Website cho thuê phòng trọ, căn hộ</Footer>

function PageContent() {
  return (
    <Content className="dh-content" id="noi-dung-chinh" tabIndex={-1}>
      <div className="dh-content__inner">
        {/* Trang tải riêng (React.lazy) hiện khung chờ trong lúc tải mã */}
        <Suspense fallback={<PageState status="loading" />}>
          <Outlet />
        </Suspense>
      </div>
    </Content>
  )
}

// Khách chưa đăng nhập: header sáng với Tìm phòng (màn hình rộng), Đăng nhập / Đăng ký
// Liên kết ẩn, hiện khi bấm Tab lần đầu: nhảy qua header và menu tới nội dung chính
const skipLink = (
  <a href="#noi-dung-chinh" className="dh-skip-link">
    Bỏ qua, tới nội dung chính
  </a>
)

function GuestLayout() {
  const navigate = useNavigate()
  const screens = Grid.useBreakpoint()
  return (
    <Layout className="dh-app">
      {skipLink}
      <Header className="dh-header dh-header--guest">
        {/* Điện thoại: giữ chữ DUCHOME (nút Đăng nhập thành nút chữ, nút gọn hơn); chỉ dưới 360px logo mới còn hình */}
        <Logo />
        <div className="dh-header__spacer" />
        <nav className="dh-header__nav" aria-label="Điều hướng chính">
          {screens.sm && (
            <Link to="/rooms" className="dh-header__link">
              <Icon as={Search} size={18} />
              Tìm phòng
            </Link>
          )}
          <Button type={screens.sm ? 'default' : 'text'} onClick={() => navigate('/login')}>
            Đăng nhập
          </Button>
          <Button type="primary" onClick={() => navigate('/register')}>
            Đăng ký
          </Button>
        </nav>
      </Header>
      <PageContent />
      {footer}
    </Layout>
  )
}

// Đã đăng nhập: menu dọc theo vai trò (dưới 992px: mở bằng nút menu), header có avatar, tên, Đăng xuất.
// Màn rất hẹp (< 576px) nút Đăng xuất chuyển xuống cuối ngăn menu để header không bị tràn.
function UserLayout({ user, logout }) {
  const navigate = useNavigate()
  const location = useLocation()
  const screens = Grid.useBreakpoint()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const isDesktop = screens.lg

  const items = ROLE_MENUS[user.role]
  const menu = (
    <nav className="dh-nav" aria-label="Menu chức năng">
      <Menu
        mode="inline"
        inlineIndent={16}
        selectedKeys={[selectedMenuKey(items, location.pathname)]}
        items={items.map((item) => ({ key: item.path, label: item.label, icon: <Icon as={item.icon} /> }))}
        onClick={({ key }) => {
          navigate(key)
          setDrawerOpen(false)
        }}
      />
    </nav>
  )

  const handleLogout = () => {
    logout()
    navigate('/login')
  }

  return (
    <Layout className="dh-app">
      {skipLink}
      <Header className="dh-header">
        {!isDesktop && (
          <Button type="text" aria-label="Mở menu" icon={<Icon as={MenuIcon} size={22} />} onClick={() => setDrawerOpen(true)} />
        )}
        <Logo />
        <div className="dh-header__spacer" />
        <Link to="/profile" className="dh-header__user" aria-label={`Hồ sơ cá nhân của ${user.fullName}`}>
          <Avatar className="dh-avatar" src={fileUrl(user.avatar)} alt={user.fullName}>
            {user.fullName.trim().charAt(0).toUpperCase()}
          </Avatar>
          {screens.md && (
            <span className="dh-header__who">
              <span className="dh-header__name">{user.fullName}</span>
              <span className="dh-header__role">{ROLE_LABELS[user.role]}</span>
            </span>
          )}
        </Link>
        {screens.sm && !screens.md && <span className="dh-header__role">{ROLE_LABELS[user.role]}</span>}
        {screens.sm && (
          <Button type="text" icon={<Icon as={LogOut} size={18} />} onClick={handleLogout}>
            Đăng xuất
          </Button>
        )}
      </Header>
      <Layout>
        {isDesktop && (
          <Sider className="dh-sider" width={layout.siderWidth} theme="light">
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
          title={<Logo />}
          placement="left"
          open={drawerOpen}
          onClose={() => setDrawerOpen(false)}
          size={screens.sm ? 280 : '100%'}
          rootClassName="dh-drawer"
          styles={{ body: { padding: 0 } }}
          footer={
            !screens.sm && (
              <Button block icon={<Icon as={LogOut} size={18} />} onClick={handleLogout}>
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
