import { Button } from 'antd'
import { Check, Mail, Phone, UserRound, X } from 'lucide-react'
import { useState } from 'react'
import ApproveRequestModal from '../../components/rentals/ApproveRequestModal'
import RejectRequestModal from '../../components/rentals/RejectRequestModal'
import RentalRequestCard from '../../components/rentals/RentalRequestCard'
import RentalRequestList from '../../components/rentals/RentalRequestList'
import Icon from '../../components/ui/Icon'
import { listReceivedRequests } from '../../services/rentalRequestService'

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
                  <Button danger icon={<Icon as={X} size={16} />} onClick={() => setDialog({ type: 'reject', request, reload })}>
                    Từ chối
                  </Button>
                  <Button type="primary" icon={<Icon as={Check} size={16} />} onClick={() => setDialog({ type: 'approve', request, reload })}>
                    Duyệt
                  </Button>
                </>
              )
            }
          >
            <p className="dh-item__meta">
              <Icon as={UserRound} size={16} />
              <span>
                Người thuê <strong>{request.tenant.fullName}</strong> ·{' '}
                <a href={`tel:${request.tenant.phone}`}>
                  <Icon as={Phone} size={14} /> {request.tenant.phone}
                </a>{' '}
                ·{' '}
                <a href={`mailto:${request.tenant.email}`}>
                  <Icon as={Mail} size={14} /> {request.tenant.email}
                </a>
              </span>
            </p>
          </RentalRequestCard>
        )}
      />
      {dialog?.type === 'approve' && <ApproveRequestModal request={dialog.request} onClose={closeDialog} onDone={finishDialog} />}
      {dialog?.type === 'reject' && <RejectRequestModal request={dialog.request} onClose={closeDialog} onDone={finishDialog} />}
    </>
  )
}
