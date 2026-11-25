import { App, Button, Spin } from 'antd'
import { LogOut, RefreshCw, WifiOff } from 'lucide-react'
import { useCallback, useEffect, useMemo, useState } from 'react'
import EmptyState from '../components/ui/EmptyState'
import Icon from '../components/ui/Icon'
import * as authService from '../services/authService'
import { setSessionInvalidHandler } from '../services/httpClient'
import * as userService from '../services/userService'
import { clearToken, getToken, isTokenExpired, saveToken, TOKEN_KEY } from '../utils/session'
import { AuthContext } from './AuthContext'

// Token còn hạn trong localStorage (hết hạn thì xóa luôn)
function loadValidToken() {
  const token = getToken()
  if (token && isTokenExpired(token)) {
    clearToken()
    return null
  }
  return token
}

export function AuthProvider({ children }) {
  const { message } = App.useApp()
  const [token, setToken] = useState(loadValidToken)
  const [user, setUser] = useState(null)
  // Có token thì phải chờ tải hồ sơ xong mới vẽ trang, tránh bị đẩy về /login
  const [loading, setLoading] = useState(() => Boolean(token))
  // Thông báo hiển thị ở trang đăng nhập (hết phiên, bị khóa...)
  const [notice, setNotice] = useState(null)
  // true khi người dùng tự bấm Đăng xuất: không ghi nhớ trang đang mở cho lần đăng nhập sau
  const [loggedOut, setLoggedOut] = useState(false)
  // Mở lại trang mà không tải được hồ sơ vì mất kết nối / lỗi máy chủ: giữ phiên, hiện màn hình Thử lại
  const [bootError, setBootError] = useState(null)
  const [bootAttempt, setBootAttempt] = useState(0)

  // message: lý do bị đăng xuất (hết phiên, bị khóa); bỏ trống = người dùng tự đăng xuất
  const logout = useCallback((message = null) => {
    clearToken()
    setToken(null)
    setUser(null)
    setNotice(message)
    setLoggedOut(message === null)
  }, [])

  const startSession = useCallback((data) => {
    saveToken(data.token)
    setToken(data.token)
    setUser(data.user)
    setNotice(null)
    setLoggedOut(false)
    return data.user
  }, [])

  const login = useCallback(
    async (email, password) => startSession(await authService.login(email, password)),
    [startSession],
  )

  const register = useCallback(async (data) => startSession(await authService.register(data)), [startSession])

  // UC-22: đổi mật khẩu rồi thay token mới (token cũ hết hiệu lực vì mật khẩu đã đổi)
  const changePassword = useCallback(
    async (currentPassword, newPassword) =>
      startSession(await authService.changePassword(currentPassword, newPassword)),
    [startSession],
  )

  const clearNotice = useCallback(() => setNotice(null), [])

  // Đồng bộ phiên giữa các tab: token nằm trong localStorage dùng chung cho mọi tab, nên khi tab khác đăng xuất
  // hoặc đăng nhập tài khoản khác, tab này phải theo (nếu không sẽ hiện giao diện tài khoản cũ nhưng gửi request
  // bằng token mới -> 403). Sự kiện "storage" chỉ phát ở các tab KHÁC tab vừa đổi token.
  useEffect(() => {
    const onStorage = (event) => {
      if (event.key !== TOKEN_KEY && event.key !== null) return // key null: localStorage bị xóa hết
      const next = loadValidToken()
      if (next === token) return
      if (!next) {
        logout('Bạn đã đăng xuất ở một tab khác')
        return
      }
      // Tài khoản đổi ở tab khác: chặn giao diện cũ trong lúc tải hồ sơ của token mới
      setToken(next)
      setLoading(true)
      userService
        .getMe()
        .then((me) => {
          setUser(me)
          setNotice(null)
          setLoggedOut(false)
          if (me.id !== user?.id) message.info(`Tài khoản đang đăng nhập đã đổi sang ${me.fullName} ở một tab khác`)
        })
        // 401/403 đã được setSessionInvalidHandler xử lý; lỗi mạng thì giữ trạng thái hiện tại
        .catch(() => {})
        .finally(() => setLoading(false))
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [token, user, logout, message])

  useEffect(() => {
    setSessionInvalidHandler(logout)
    return () => setSessionInvalidHandler(null)
  }, [logout])

  // Mở lại trang (F5): tải hồ sơ mới nhất từ GET /users/me (chạy lại khi bấm Thử lại)
  useEffect(() => {
    if (!loadValidToken()) return undefined
    let active = true
    userService
      .getMe()
      .then((me) => active && setUser(me))
      .catch((err) => {
        if (!active) return
        // Không kết nối được (status 0) hoặc lỗi máy chủ (5xx): phiên vẫn hợp lệ, không đăng xuất
        if (err.status === 0 || err.status >= 500) setBootError(err)
        // 401/403 đã được setSessionInvalidHandler xử lý (đăng xuất kèm thông báo); lỗi khác thì đăng xuất
        else if (err.status !== 401 && err.status !== 403) logout(err.message)
      })
      .finally(() => active && setLoading(false))
    return () => {
      active = false
    }
  }, [logout, bootAttempt])

  const retryBoot = () => {
    setBootError(null)
    // Token hết hạn trong lúc chờ thì đăng xuất luôn, không gọi lại
    if (!loadValidToken()) {
      logout('Phiên đăng nhập đã hết hạn, vui lòng đăng nhập lại')
      return
    }
    setLoading(true)
    setBootAttempt((attempt) => attempt + 1)
  }

  const leaveBoot = () => {
    setBootError(null)
    logout()
  }

  const value = useMemo(
    () => ({ user, token, notice, loggedOut, login, register, logout, clearNotice, changePassword, updateUser: setUser }),
    [user, token, notice, loggedOut, login, register, logout, clearNotice, changePassword],
  )

  if (loading) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <Spin size="large" />
      </div>
    )
  }
  if (bootError) {
    return (
      <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
        <EmptyState
          headingLevel={1}
          tone="error"
          icon={WifiOff}
          title={bootError.status === 0 ? 'Không kết nối được máy chủ' : 'Máy chủ đang gặp lỗi'}
          description="Bạn vẫn đang đăng nhập. Kiểm tra kết nối mạng hoặc chờ ít phút rồi bấm Thử lại."
          action={
            <>
              <Button type="primary" icon={<Icon as={RefreshCw} size={18} />} onClick={retryBoot}>
                Thử lại
              </Button>
              <Button icon={<Icon as={LogOut} size={18} />} onClick={leaveBoot}>
                Đăng xuất
              </Button>
            </>
          }
        />
      </div>
    )
  }
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
