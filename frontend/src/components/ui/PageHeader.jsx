import { ArrowLeft } from 'lucide-react'
import { Link } from 'react-router'
import Icon from './Icon'
import './ui.css'

// Đầu trang: (liên kết quay lại) + tiêu đề cấp 1 + mô tả ngắn + hành động chính bên phải (xuống dòng trên điện thoại)
export default function PageHeader({ title, description, actions, back }) {
  return (
    <header className="dh-page-header">
      <div>
        {back && (
          <Link to={back.to} className="dh-page-header__back">
            <Icon as={ArrowLeft} size={16} />
            {back.label}
          </Link>
        )}
        <h1 className="dh-page-header__title">{title}</h1>
        {description && <p className="dh-page-header__description">{description}</p>}
      </div>
      {actions && <div className="dh-page-header__actions">{actions}</div>}
    </header>
  )
}
