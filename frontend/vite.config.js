import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Cố định cổng 5173 để khớp CLIENT_URL (CORS) bên backend
  server: { port: 5173, strictPort: true },
})
