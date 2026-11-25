import { Button, Select } from 'antd'
import { Pencil, Trash2 } from 'lucide-react'
import { ROOM_STATUSES } from '../../config/statuses'
import { useCompactSize } from '../../hooks/useResponsive'
import Icon from '../ui/Icon'
import PostSummaryCard from './PostSummaryCard'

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
          <span className="dh-inline-field">
            <span aria-hidden="true">Trạng thái phòng</span>
            <Select
              size={selectSize}
              style={{ minWidth: 140 }}
              value={post.room.status}
              options={ROOM_STATUS_OPTIONS}
              loading={roomStatusLoading}
              disabled={roomStatusLoading}
              onChange={(status) => onRoomStatusChange(post, status)}
              // antd Select không chuyển aria-labelledby xuống ô nhập; tên đọc chứa đúng chữ đang hiện
              aria-label={`Trạng thái phòng ${post.room.code}`}
            />
          </span>
          <Button type={rejected ? 'primary' : 'default'} icon={<Icon as={Pencil} size={16} />} onClick={() => onEdit(post)}>
            {rejected ? 'Sửa và gửi lại' : 'Sửa'}
          </Button>
          <Button danger icon={<Icon as={Trash2} size={16} />} onClick={() => onDelete(post)}>
            Xóa
          </Button>
        </>
      }
    >
      {rejected && (
        <div className="dh-reply dh-reply--danger">
          <span className="dh-reply__label">Lý do Admin từ chối</span>
          {post.rejectReason || 'Không ghi lý do'}
        </div>
      )}
    </PostSummaryCard>
  )
}
