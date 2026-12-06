import { App as AntdApp, ConfigProvider } from 'antd'
import viVN from 'antd/locale/vi_VN'
import { BrowserRouter } from 'react-router'
import AssistantBubble from './components/assistant/AssistantBubble'
import { AuthProvider } from './context/AuthProvider'
import AppRoutes from './routes/AppRoutes'
import { antdTheme } from './theme/antdTheme'

// Theme antd lấy từ design tokens (src/theme). Ô nhập, nút cao 44px trên mọi màn hình (controlHeight).
// AntdApp: cho phép dùng message / modal theo theme qua App.useApp()
export default function App() {
  return (
    <ConfigProvider locale={viVN} theme={antdTheme}>
      {/* component={false}: không thêm thẻ div bọc ngoài (trang xác thực giữ đúng cấu trúc header, main, footer) */}
      <AntdApp component={false}>
        <BrowserRouter>
          <AuthProvider>
            <AppRoutes />
            {/* UC-23: bong bóng Trợ lý tìm phòng, gắn một lần để cuộc trò chuyện còn khi chuyển trang; tự ẩn ngoài trang chủ và trang phòng */}
            <AssistantBubble />
          </AuthProvider>
        </BrowserRouter>
      </AntdApp>
    </ConfigProvider>
  )
}
