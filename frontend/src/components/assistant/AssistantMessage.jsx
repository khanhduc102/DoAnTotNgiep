import { ArrowRight, BotMessageSquare, ImageOff } from 'lucide-react'
import { Link } from 'react-router'
import { fileUrl } from '../../services/httpClient'
import { formatArea, formatMoney } from '../../utils/format'
import Icon from '../ui/Icon'

// Một tin nhắn trong khung trợ lý (UC-23). Người dùng: bong bóng xanh bên phải.
// Trợ lý: bong bóng sáng bên trái, kèm tối đa 3 phòng tìm được và nút mở trang Tìm phòng với bộ lọc đó.
// onOpenRoom(): khi bấm một phòng; onShowAll(message): khi bấm "Xem cả N phòng".
export default function AssistantMessage({ message, onOpenRoom, onShowAll }) {
  if (message.role === 'user') {
    return (
      <li className="dh-chat__row dh-chat__row--user">
        <span className="dh-sr-only">Bạn: </span>
        <p className="dh-chat__bubble dh-chat__bubble--user">{message.text}</p>
      </li>
    )
  }

  const rooms = message.rooms ?? []
  const showAllLabel =
    message.total > rooms.length ? `Xem cả ${message.total} phòng` : message.total > 0 ? 'Mở trong trang Tìm phòng' : 'Mở bộ lọc để chỉnh'

  return (
    <li className="dh-chat__row dh-chat__row--bot">
      <span className="dh-chat__avatar" aria-hidden="true">
        <Icon as={BotMessageSquare} size={16} />
      </span>
      <div className={`dh-chat__bubble dh-chat__bubble--bot${message.error ? ' is-error' : ''}`}>
        <span className="dh-sr-only">Trợ lý: </span>
        <p>{message.reply}</p>
        {rooms.length > 0 && (
          <ul className="dh-chat__rooms" aria-label="Phòng tìm được">
            {rooms.map((room) => (
              <li key={room.id}>
                <Link to={`/rooms/${room.id}`} className="dh-chat__room" onClick={onOpenRoom}>
                  <span className="dh-chat__room-media">
                    {room.coverImage ? (
                      <img src={fileUrl(room.coverImage)} alt="" width="64" height="64" loading="lazy" decoding="async" />
                    ) : (
                      <Icon as={ImageOff} size={20} />
                    )}
                  </span>
                  <span className="dh-chat__room-body">
                    <span className="dh-chat__room-title">{room.post.title}</span>
                    <span className="dh-chat__room-price">
                      {formatMoney(room.price)}
                      <span>/tháng</span>
                    </span>
                    <span className="dh-chat__room-meta">
                      {formatArea(room.area)} · {[room.property.ward, room.property.province].filter(Boolean).join(', ')}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
        {message.understood && (
          <button type="button" className="dh-chat__show-all" onClick={() => onShowAll(message)}>
            {showAllLabel}
            <Icon as={ArrowRight} size={16} />
          </button>
        )}
      </div>
    </li>
  )
}
