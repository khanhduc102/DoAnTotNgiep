import { Grid, Input } from 'antd'
import { BotMessageSquare, MessageCircleMore, RotateCcw, SendHorizontal, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { useLocation, useNavigate, useSearchParams } from 'react-router'
import { askRoomAssistant } from '../../services/assistantService'
import { buildSearch, readSearch } from '../../utils/searchParams'
import Icon from '../ui/Icon'
import AssistantMessage from './AssistantMessage'
import './assistant.css'

// UC-23 Trợ lý tìm phòng: bong bóng chat ở góc phải dưới trang chủ, trang Tìm phòng và trang chi tiết phòng.
// Bấm bong bóng mở khung chat (điện thoại: toàn màn hình). Cuộc trò chuyện giữ trong phiên duyệt (sessionStorage)
// nên chuyển trang hay đóng mở khung vẫn còn. Gắn một lần ở App, tự ẩn ở các trang khác.

const MESSAGE_MAX_LENGTH = 300
const COUNTER_FROM = 250
const CHAT_KEY = 'dh-assistant-chat'
const SEEN_KEY = 'dh-assistant-seen'
const SUGGESTIONS = ['Phòng dưới 3 triệu có điều hòa', 'Phòng cho 2 người, từ 25 m²', 'Phòng rẻ nhất có chỗ để xe']
const URL_KEYS = ['province', 'ward', 'minPrice', 'maxPrice', 'minArea', 'maxArea', 'minOccupants']

// Trang chủ, /rooms, /rooms/:id
const showsOn = (pathname) => pathname === '/' || /^\/rooms(\/[^/]+)?\/?$/.test(pathname)

function loadChat() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(CHAT_KEY))
    return Array.isArray(saved) ? saved : []
  } catch {
    return []
  }
}

function readFlag(key) {
  try {
    return localStorage.getItem(key) === '1'
  } catch {
    return false
  }
}

// Bộ lọc trợ lý trả về -> bộ lọc trên URL trang Tìm phòng (chuỗi; tiện ích dạng "1,2")
function toUrlFilters(filter) {
  const filters = {}
  for (const key of URL_KEYS) {
    if (filter[key] !== undefined && filter[key] !== null) filters[key] = String(filter[key])
  }
  if (filter.amenityIds?.length) filters.amenityIds = filter.amenityIds.join(',')
  return filters
}

export default function AssistantBubble() {
  const { pathname } = useLocation()
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const screens = Grid.useBreakpoint()
  const isPhone = screens.sm === false

  const [open, setOpen] = useState(false)
  const [messages, setMessages] = useState(loadChat)
  const [text, setText] = useState('')
  const [sending, setSending] = useState(false)
  const [unread, setUnread] = useState(false)
  const [seen, setSeen] = useState(() => readFlag(SEEN_KEY))

  const panelId = useId()
  const titleId = useId()
  const launcherRef = useRef(null)
  const inputRef = useRef(null)
  const logRef = useRef(null)
  const openRef = useRef(open)

  // Rời khỏi các trang có trợ lý thì đóng khung (chỉnh state ngay khi render, không qua effect)
  const visible = showsOn(pathname)
  const [wasVisible, setWasVisible] = useState(visible)
  if (visible !== wasVisible) {
    setWasVisible(visible)
    if (!visible) setOpen(false)
  }

  // Câu trả lời về khi khung đang đóng thì hiện chấm báo tin mới
  useEffect(() => {
    openRef.current = open
  }, [open])

  useEffect(() => {
    try {
      sessionStorage.setItem(CHAT_KEY, JSON.stringify(messages))
    } catch {
      // Hết chỗ lưu hoặc trình duyệt chặn: chỉ mất phần giữ lại khi tải lại trang
    }
  }, [messages])

  // Tin mới hoặc đang chờ: cuộn xuống cuối
  useEffect(() => {
    const log = logRef.current
    if (log) log.scrollTop = log.scrollHeight
  }, [messages, sending, open])

  // Mở khung: con trỏ vào ô nhập. Điện thoại: khóa cuộn trang phía sau khung toàn màn hình
  useEffect(() => {
    if (!open) return undefined
    inputRef.current?.focus()
    if (!isPhone) return undefined
    const previous = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.body.style.overflow = previous
    }
  }, [open, isPhone])

  if (!visible) return null

  const openChat = () => {
    setOpen(true)
    setUnread(false)
    if (!seen) {
      setSeen(true)
      try {
        localStorage.setItem(SEEN_KEY, '1')
      } catch {
        // không lưu được thì lần sau nhãn gợi ý hiện lại, không sao
      }
    }
  }

  const closeChat = () => {
    setOpen(false)
    launcherRef.current?.focus()
  }

  // Hỏi tiếp: dùng bộ lọc trợ lý vừa trả về; chưa có thì dùng bộ lọc đang mở trên trang Tìm phòng
  const currentFilter = () => {
    const last = [...messages].reverse().find((message) => message.role === 'assistant' && message.understood)
    if (last) return last.filter
    if (pathname.startsWith('/rooms') && !/^\/rooms\/[^/]+/.test(pathname)) {
      const { filters, sort } = readSearch(searchParams)
      return { ...filters, sort }
    }
    return undefined
  }

  const send = async (raw) => {
    const message = raw.trim()
    if (!message || sending) return
    setMessages((current) => [...current, { role: 'user', text: message }])
    setText('')
    setSending(true)
    let reply
    try {
      reply = { role: 'assistant', ...(await askRoomAssistant(message, currentFilter())) }
    } catch (err) {
      reply = { role: 'assistant', understood: false, error: true, reply: err.errors?.message ?? err.message }
    }
    setMessages((current) => [...current, reply])
    setSending(false)
    if (!openRef.current) setUnread(true)
  }

  const showAll = (message) => {
    navigate(`/rooms?${buildSearch({ filters: toUrlFilters(message.filter), sort: message.filter.sort })}`)
    if (isPhone) setOpen(false)
  }

  const handleKeyDown = (event) => {
    if (event.key === 'Escape') {
      event.stopPropagation()
      closeChat()
    }
  }

  const handleInputKeyDown = (event) => {
    if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault()
      send(text)
    }
  }

  return (
    <div className="dh-chat">
      {open && (
        <section
          id={panelId}
          className="dh-chat__panel"
          role="dialog"
          aria-labelledby={titleId}
          aria-modal={isPhone ? 'true' : undefined}
          onKeyDown={handleKeyDown}
        >
          <header className="dh-chat__head">
            <span className="dh-chat__head-icon" aria-hidden="true">
              <Icon as={BotMessageSquare} size={20} />
            </span>
            <div className="dh-chat__head-text">
              <h2 id={titleId}>Trợ lý tìm phòng</h2>
              <p>Trả lời trong vài giây</p>
            </div>
            {messages.length > 0 && (
              <button type="button" className="dh-chat__icon-btn" onClick={() => setMessages([])} disabled={sending} aria-label="Hỏi lại từ đầu" title="Hỏi lại từ đầu">
                <Icon as={RotateCcw} size={18} />
              </button>
            )}
            <button type="button" className="dh-chat__icon-btn" onClick={closeChat} aria-label="Đóng trợ lý" title="Đóng">
              <Icon as={X} size={20} />
            </button>
          </header>

          <ol className="dh-chat__log" ref={logRef} aria-live="polite" aria-label="Trò chuyện với trợ lý">
            <li className="dh-chat__row dh-chat__row--bot">
              <span className="dh-chat__avatar" aria-hidden="true">
                <Icon as={BotMessageSquare} size={16} />
              </span>
              <div className="dh-chat__bubble dh-chat__bubble--bot">
                <p>Chào bạn. Bạn cần phòng thế nào: khu vực, giá, diện tích, số người ở, tiện ích? Mình tìm giúp trong các phòng đang cho thuê.</p>
              </div>
            </li>
            {messages.map((message, index) => (
              <AssistantMessage key={index} message={message} onOpenRoom={() => isPhone && setOpen(false)} onShowAll={showAll} />
            ))}
            {sending && (
              <li className="dh-chat__row dh-chat__row--bot">
                <span className="dh-chat__avatar" aria-hidden="true">
                  <Icon as={BotMessageSquare} size={16} />
                </span>
                <div className="dh-chat__bubble dh-chat__bubble--bot dh-chat__typing" role="status">
                  <span className="dh-sr-only">Trợ lý đang tìm phòng</span>
                  <i />
                  <i />
                  <i />
                </div>
              </li>
            )}
          </ol>

          {messages.length === 0 && (
            <div className="dh-chat__suggestions" aria-label="Câu hỏi gợi ý">
              {SUGGESTIONS.map((suggestion) => (
                <button key={suggestion} type="button" onClick={() => send(suggestion)} disabled={sending}>
                  {suggestion}
                </button>
              ))}
            </div>
          )}

          <form
            className="dh-chat__composer"
            onSubmit={(event) => {
              event.preventDefault()
              send(text)
            }}
          >
            <label htmlFor={`${panelId}-input`} className="dh-sr-only">
              Mô tả phòng bạn cần
            </label>
            <Input.TextArea
              id={`${panelId}-input`}
              ref={inputRef}
              value={text}
              onChange={(event) => setText(event.target.value)}
              onKeyDown={handleInputKeyDown}
              maxLength={MESSAGE_MAX_LENGTH}
              autoSize={{ minRows: 1, maxRows: 4 }}
              placeholder="Ví dụ: dưới 3 triệu, cho 2 người"
            />
            <button type="submit" className="dh-chat__send" disabled={sending || !text.trim()} aria-label="Gửi câu hỏi">
              <Icon as={SendHorizontal} size={20} />
            </button>
            {text.length >= COUNTER_FROM && (
              <span className="dh-chat__counter" aria-live="polite">
                {text.length}/{MESSAGE_MAX_LENGTH}
              </span>
            )}
          </form>
        </section>
      )}

      {!(open && isPhone) && (
        <div className="dh-chat__launch">
          {!seen && !open && (
            <button type="button" className="dh-chat__teaser" onClick={openChat} tabIndex={-1} aria-hidden="true">
              Tìm phòng bằng một câu
            </button>
          )}
          <button
            ref={launcherRef}
            type="button"
            className={`dh-chat__launcher${open ? ' is-open' : ''}`}
            onClick={open ? closeChat : openChat}
            aria-expanded={open}
            aria-controls={open ? panelId : undefined}
            aria-label={open ? 'Đóng trợ lý tìm phòng' : unread ? 'Mở trợ lý tìm phòng, có trả lời mới' : 'Mở trợ lý tìm phòng'}
          >
            <Icon as={open ? X : MessageCircleMore} size={26} />
            {unread && !open && <span className="dh-chat__dot" aria-hidden="true" />}
          </button>
        </div>
      )}
    </div>
  )
}
