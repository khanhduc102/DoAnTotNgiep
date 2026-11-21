import { Button } from 'antd'
import { FileQuestion, House } from 'lucide-react'
import { useNavigate } from 'react-router'
import EmptyState from '../components/ui/EmptyState'
import Icon from '../components/ui/Icon'

export default function NotFoundPage() {
  const navigate = useNavigate()
  return (
    <EmptyState
      headingLevel={1}
      icon={FileQuestion}
      title="Không tìm thấy trang"
      description="Đường dẫn không đúng hoặc trang đã bị gỡ. Mã lỗi 404."
      action={
        <Button type="primary" icon={<Icon as={House} size={18} />} onClick={() => navigate('/')}>
          Về trang chủ
        </Button>
      }
    />
  )
}
