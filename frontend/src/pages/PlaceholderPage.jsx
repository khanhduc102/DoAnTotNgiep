import { Construction } from 'lucide-react'
import EmptyState from '../components/ui/EmptyState'

// Trang tạm cho mục menu chưa làm
export default function PlaceholderPage({ title }) {
  return (
    <EmptyState
      headingLevel={1}
      icon={Construction}
      title={title}
      description="Chức năng đang được phát triển, sẽ có ở các bản cập nhật sau."
    />
  )
}
