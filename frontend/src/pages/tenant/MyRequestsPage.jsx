import { App, Button } from 'antd'
import { useNavigate } from 'react-router'
import RentalRequestCard from '../../components/rentals/RentalRequestCard'
import RentalRequestList from '../../components/rentals/RentalRequestList'
import { cancelRentalRequest, listMyRequests } from '../../services/rentalRequestService'

const EMPTY_MESSAGES = {
  ALL: 'Bạn chưa gửi yêu cầu thuê nào',
  PENDING: 'Không có yêu cầu nào đang chờ duyệt',
  APPROVED: 'Chưa có yêu cầu nào được duyệt',
  REJECTED: 'Không có yêu cầu nào bị từ chối',
}

// UC-13: người thuê theo dõi các yêu cầu thuê đã gửi; hủy được yêu cầu đang chờ
export default function MyRequestsPage() {
  const { message, modal } = App.useApp()
  const navigate = useNavigate()

  const confirmCancel = (request, reload) => {
    modal.confirm({
      title: `Hủy yêu cầu thuê phòng ${request.room.code}?`,
      content: 'Yêu cầu sẽ bị xóa, chủ trọ không còn thấy yêu cầu này. Bạn có thể gửi lại sau.',
      okText: 'Hủy yêu cầu',
      okButtonProps: { danger: true },
      cancelText: 'Không',
      onOk: async () => {
        try {
          await cancelRentalRequest(request.id)
          message.success('Đã hủy yêu cầu thuê')
        } catch (err) {
          message.error(err.message)
        }
        // Tải lại cả khi lỗi (vd 409: chủ trọ vừa phản hồi) để thấy trạng thái mới nhất
        reload()
      },
    })
  }

  return (
    <RentalRequestList
      title="Yêu cầu thuê của tôi"
      description="Theo dõi phản hồi của chủ trọ cho các phòng bạn đã gửi yêu cầu."
      load={listMyRequests}
      emptyMessages={EMPTY_MESSAGES}
      emptyAction={
        <Button type="primary" onClick={() => navigate('/rooms')}>
          Tìm phòng
        </Button>
      }
      renderItem={(request, reload) => (
        <RentalRequestCard
          key={request.id}
          request={request}
          actions={
            <>
              {request.status === 'PENDING' && (
                <Button danger onClick={() => confirmCancel(request, reload)}>
                  Hủy yêu cầu
                </Button>
              )}
              {request.contractId && (
                <Button type="primary" onClick={() => navigate(`/tenant/contracts?contractId=${request.contractId}`)}>
                  Xem hợp đồng
                </Button>
              )}
            </>
          }
        />
      )}
    />
  )
}
