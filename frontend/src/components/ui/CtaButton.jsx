import { Button, ConfigProvider } from 'antd'
import { accentTheme } from '../../theme/antdTheme'

// Nút hành động chính của trang (màu nhấn cam đất). Mỗi trang chỉ nên có một nút này.
export default function CtaButton(props) {
  return (
    <ConfigProvider theme={accentTheme}>
      <Button type="primary" {...props} />
    </ConfigProvider>
  )
}
