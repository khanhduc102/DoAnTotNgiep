import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
// Font Be Vietnam Pro tự host (đủ dấu tiếng Việt, chạy được khi không có mạng)
import '@fontsource/be-vietnam-pro/400.css'
import '@fontsource/be-vietnam-pro/500.css'
import '@fontsource/be-vietnam-pro/600.css'
import '@fontsource/be-vietnam-pro/700.css'
import './theme/global.css'
import { applyCssVariables } from './theme/tokens'
import App from './App.jsx'

// Biến CSS --dh-* (màu, chữ, khoảng cách) sinh từ tokens.js
applyCssVariables()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
