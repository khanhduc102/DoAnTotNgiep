import { CircleAlert, Inbox } from 'lucide-react'
import Icon from './Icon'
import './ui.css'

// Trạng thái rỗng hoặc lỗi: icon + tiêu đề + câu gợi ý + nút hành động
// tone: 'empty' (mặc định) | 'error'
// headingLevel: khi EmptyState là nội dung chính của trang (404, 403...) truyền 1 để tiêu đề là <h1>;
// để trống thì tiêu đề là đoạn văn thường (trạng thái của một vùng trong trang).
export default function EmptyState({ icon, title, description, action, tone = 'empty', headingLevel }) {
  const IconComponent = icon ?? (tone === 'error' ? CircleAlert : Inbox)
  const TitleTag = headingLevel ? `h${headingLevel}` : 'p'
  return (
    <div className={`dh-empty dh-empty--${tone}`} role={tone === 'error' && !headingLevel ? 'alert' : undefined}>
      <span className="dh-empty__icon">
        <Icon as={IconComponent} size={28} />
      </span>
      {title && <TitleTag className={`dh-empty__title${headingLevel === 1 ? ' dh-empty__title--page' : ''}`}>{title}</TitleTag>}
      {description && <p className="dh-empty__description">{description}</p>}
      {action && <div className="dh-empty__action">{action}</div>}
    </div>
  )
}
