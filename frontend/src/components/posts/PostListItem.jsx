import { Alert, Button, Select, Typography } from 'antd'
import { ROOM_STATUSES } from '../../config/statuses'
import { useCompactSize } from '../../hooks/useResponsive'
import PostSummaryCard from './PostSummaryCard'

const { Text } = Typography

const ROOM_STATUS_OPTIONS = Object.entries(ROOM_STATUSES).map(([value, { label }]) => ({ value, label }))

// Một tin trong "Tin của tôi" (OWNER): thẻ tin chung + lý do từ chối + đổi trạng thái phòng, Sửa, Xóa
export default function PostListItem({ post, onEdit, onDelete, onRoomStatusChange, roomStatusLoading }) {
  const rejected = post.status === 'REJECTED'
  const selectSize = useCompactSize()

  return (
    <PostSummaryCard
      post={post}
      actions={
        <>
          <Text type="secondary">Trạng thái phòng:</Text>
          <Select
            size={selectSize}
            style={{ width: 130 }}
            value={post.room.status}
            options={ROOM_STATUS_OPTIONS}
            loading={roomStatusLoading}
            disabled={roomStatusLoading}
            onChange={(status) => onRoomStatusChange(post, status)}
            aria-label="Trạng thái phòng"
          />
          <Button type={rejected ? 'primary' : 'default'} onClick={() => onEdit(post)}>
            {rejected ? 'Sửa và gửi lại' : 'Sửa'}
          </Button>
          <Button danger onClick={() => onDelete(post)}>
            Xóa
          </Button>
        </>
      }
    >
      {rejected && <Alert type="error" showIcon title={`Lý do từ chối: ${post.rejectReason || 'Không ghi lý do'}`} />}
    </PostSummaryCard>
  )
}
