import { Button, Flex, Typography } from 'antd'
import { useState } from 'react'
import ApproveRequestModal from '../../components/rentals/ApproveRequestModal'
import RejectRequestModal from '../../components/rentals/RejectRequestModal'
import RentalRequestCard from '../../components/rentals/RentalRequestCard'
import RentalRequestList from '../../components/rentals/RentalRequestList'
import { listReceivedRequests } from '../../services/rentalRequestService'

const { Text } = Typography

const EMPTY_MESSAGES = {
  ALL: 'Chưa có người thuê nào gửi yêu cầu đến phòng của bạn',
  PENDING: 'Không có yêu cầu nào đang chờ duyệt',
  APPROVED: 'Chưa có yêu cầu nào được duyệt',
  REJECTED: 'Không có yêu cầu nào bị từ chối',
}

// Chủ trọ xem yêu cầu thuê gửi đến các phòng của mình; UC-04: duyệt (tự tạo hợp đồng) hoặc từ chối
export default function ReceivedRequestsPage() {
  // { type: 'approve' | 'reject', request, reload } của hộp thoại đang mở
  const [dialog, setDialog] = useState(null)

  const closeDialog = () => setDialog(null)
  const finishDialog = () => {
    dialog.reload()
    setDialog(null)
  }

  return (
    <>
      <RentalRequestList
        title="Yêu cầu thuê"
        description="Người thuê gửi yêu cầu đến các phòng của bạn. Duyệt để tạo hợp đồng, hoặc từ chối kèm lời phản hồi."
        load={listReceivedRequests}
        emptyMessages={EMPTY_MESSAGES}
        renderItem={(request, reload) => (
          <RentalRequestCard
            key={request.id}
            request={request}
            actions={
              request.status === 'PENDING' && (
                <>
                  <Button danger onClick={() => setDialog({ type: 'reject', request, reload })}>
                    Từ chối
                  </Button>
                  <Button type="primary" onClick={() => setDialog({ type: 'approve', request, reload })}>
                    Duyệt
                  </Button>
                </>
              )
            }
          >
            <Flex gap={8} wrap>
              <Text>
                Người thuê: <Text strong>{request.tenant.fullName}</Text>
              </Text>
              <a href={`tel:${request.tenant.phone}`}>{request.tenant.phone}</a>
              <a href={`mailto:${request.tenant.email}`}>{request.tenant.email}</a>
            </Flex>
          </RentalRequestCard>
        )}
      />
      {dialog?.type === 'approve' && <ApproveRequestModal request={dialog.request} onClose={closeDialog} onDone={finishDialog} />}
      {dialog?.type === 'reject' && <RejectRequestModal request={dialog.request} onClose={closeDialog} onDone={finishDialog} />}
    </>
  )
}
