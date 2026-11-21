import { Button } from 'antd'
import { RefreshCw } from 'lucide-react'
import EmptyState from '../ui/EmptyState'
import Icon from '../ui/Icon'
import { CardGridSkeleton, ListSkeleton } from '../ui/Skeletons'

// Trạng thái chung của một vùng dữ liệu: đang tải (khung chờ), lỗi (kèm Thử lại), rỗng (kèm nút hành động).
// skeleton: 'list' (mặc định) | 'grid' (lưới thẻ có ảnh)
export default function PageState({ status, message, onRetry, action, skeleton = 'list' }) {
  if (status === 'loading') {
    return skeleton === 'grid' ? <CardGridSkeleton /> : <ListSkeleton />
  }
  if (status === 'error') {
    return (
      <EmptyState
        tone="error"
        title="Không tải được dữ liệu"
        description={message}
        action={
          onRetry && (
            <Button icon={<Icon as={RefreshCw} size={18} />} onClick={onRetry}>
              Thử lại
            </Button>
          )
        }
      />
    )
  }
  return <EmptyState title={message} action={action} />
}
