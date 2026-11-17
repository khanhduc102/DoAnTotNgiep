import ComingSoon from '../../components/ComingSoon'
import { useAuth } from '../../context/AuthContext'

export default function TenantDashboard() {
  const { user } = useAuth()
  return (
    <ComingSoon
      title={`Xin chào, ${user.fullName}`}
      description="Đây là trang dành cho Người thuê."
      features={['Yêu cầu thuê của tôi', 'Hợp đồng và hóa đơn', 'Cập nhật hồ sơ cá nhân']}
    />
  )
}
