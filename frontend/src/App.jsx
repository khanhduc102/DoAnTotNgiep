import { App as AntdApp, ConfigProvider } from 'antd'
import viVN from 'antd/locale/vi_VN'
import { BrowserRouter } from 'react-router'
import { AuthProvider } from './context/AuthProvider'
import { useIsPhone } from './hooks/useResponsive'
import AppRoutes from './routes/AppRoutes'

// AntdApp: cho phép dùng message / modal theo theme qua App.useApp()
// Điện thoại (< 768px): nút, ô nhập, ô chọn dùng cỡ lớn (cao 40px) cho dễ chạm
export default function App() {
  const isPhone = useIsPhone()
  return (
    <ConfigProvider locale={viVN} componentSize={isPhone ? 'large' : undefined}>
      <AntdApp>
        <BrowserRouter>
          <AuthProvider>
            <AppRoutes />
          </AuthProvider>
        </BrowserRouter>
      </AntdApp>
    </ConfigProvider>
  )
}
