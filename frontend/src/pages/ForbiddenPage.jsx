import { Button } from 'antd'
import { House, ShieldAlert } from 'lucide-react'
import { useNavigate } from 'react-router'
import EmptyState from '../components/ui/EmptyState'
import Icon from '../components/ui/Icon'

export default function ForbiddenPage() {
  const navigate = useNavigate()
  return (
    <EmptyState
      headingLevel={1}
      tone="error"
      icon={ShieldAlert}
      title="Bạn không có quyền xem trang này"
      description="Trang này dành cho vai trò khác. Mã lỗi 403."
      action={
        <Button type="primary" icon={<Icon as={House} size={18} />} onClick={() => navigate('/')}>
          Về trang chủ
        </Button>
      }
    />
  )
}
