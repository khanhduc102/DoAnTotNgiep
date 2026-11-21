import { App, Button, Pagination, Spin, Tabs } from 'antd'
import { Plus } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import PageState from '../../components/common/PageState'
import PostEditDrawer from '../../components/posts/PostEditDrawer'
import PostListItem from '../../components/posts/PostListItem'
import CtaButton from '../../components/ui/CtaButton'
import Icon from '../../components/ui/Icon'
import PageHeader from '../../components/ui/PageHeader'
import '../../components/ui/list.css'
import { POST_STATUSES, ROOM_STATUSES } from '../../config/statuses'
import { deletePost, listMyPosts } from '../../services/postService'
import { updateRoomStatus } from '../../services/roomService'

const PAGE_SIZE = 10
const TABS = [{ key: '', label: 'Tất cả' }, ...Object.entries(POST_STATUSES).map(([key, { label }]) => ({ key, label }))]

// UC-16: Tin của tôi - lọc theo trạng thái, phân trang, sửa, xóa, đổi trạng thái phòng.
// Trạng thái lọc và trang hiện tại nằm trên URL (?status=&page=) để F5 hay quay lại vẫn giữ.
export default function MyPostsPage() {
  const navigate = useNavigate()
  const { message, modal } = App.useApp()
  const [searchParams, setSearchParams] = useSearchParams()
  const status = searchParams.get('status') ?? ''
  const page = Number(searchParams.get('page')) || 1

  const [reloadKey, setReloadKey] = useState(0)
  // Kết quả của lần tải gần nhất, gắn với khóa yêu cầu để biết đang tải hay đã xong
  const [result, setResult] = useState(null)
  const [editingPost, setEditingPost] = useState(null)
  const [updatingRoomId, setUpdatingRoomId] = useState(null)

  const requestKey = `${status}|${page}|${reloadKey}`
  const loading = result?.key !== requestKey

  useEffect(() => {
    let active = true
    listMyPosts({ status: status || undefined, page, limit: PAGE_SIZE })
      .then((data) => active && setResult({ key: requestKey, ...data }))
      .catch((err) => active && setResult({ key: requestKey, error: err.message }))
    return () => {
      active = false
    }
  }, [status, page, requestKey])

  const reload = () => setReloadKey((key) => key + 1)
  const goTo = (next) => {
    const params = {}
    if (next.status) params.status = next.status
    if (next.page > 1) params.page = String(next.page)
    setSearchParams(params)
  }

  const handleDelete = (post) => {
    modal.confirm({
      title: 'Xóa tin đăng?',
      content: `Xóa vĩnh viễn tin "${post.title}". Phòng ${post.room.code} vẫn được giữ lại trong nhà trọ của bạn.`,
      okText: 'Xóa',
      okType: 'danger',
      cancelText: 'Hủy',
      onOk: async () => {
        try {
          await deletePost(post.id)
          message.success('Đã xóa tin đăng')
          // Xóa tin cuối cùng của trang thì lùi về trang trước
          if (result.items.length === 1 && page > 1) goTo({ status, page: page - 1 })
          else reload()
        } catch (err) {
          message.error(err.message)
        }
      },
    })
  }

  const handleRoomStatusChange = async (post, nextStatus) => {
    setUpdatingRoomId(post.room.id)
    try {
      await updateRoomStatus(post.room.id, nextStatus)
      message.success(`Phòng ${post.room.code}: ${ROOM_STATUSES[nextStatus].label.toLowerCase()}`)
      reload()
    } catch (err) {
      // Lỗi (vd phòng đang có hợp đồng): ô chọn vẫn giữ giá trị cũ vì dữ liệu chưa đổi
      message.error(err.message)
    } finally {
      setUpdatingRoomId(null)
    }
  }

  const renderContent = () => {
    if (!result) return <PageState status="loading" />
    if (result.error) return <PageState status="error" message={result.error} onRetry={reload} />
    if (result.items.length === 0) {
      const label = status ? `"${POST_STATUSES[status]?.label.toLowerCase()}"` : ''
      return (
        <PageState
          status="empty"
          message={status ? `Không có tin nào ở trạng thái ${label}` : 'Bạn chưa có tin đăng nào'}
          action={
            <Button type="primary" onClick={() => navigate('/owner/posts/new')}>
              Đăng tin ngay
            </Button>
          }
        />
      )
    }
    return (
      <div className="dh-list">
        {result.items.map((post) => (
          <PostListItem
            key={post.id}
            post={post}
            onEdit={setEditingPost}
            onDelete={handleDelete}
            onRoomStatusChange={handleRoomStatusChange}
            roomStatusLoading={updatingRoomId === post.room.id}
          />
        ))}
        {result.pagination.total > PAGE_SIZE && (
          <Pagination
            align="center"
            className="dh-pagination"
            current={page}
            pageSize={PAGE_SIZE}
            total={result.pagination.total}
            showSizeChanger={false}
            onChange={(next) => goTo({ status, page: next })}
          />
        )}
      </div>
    )
  }

  return (
    <>
      <PageHeader
        title="Tin đăng của tôi"
        description="Theo dõi trạng thái duyệt, sửa tin và cập nhật phòng còn trống hay đã cho thuê."
        actions={
          <CtaButton icon={<Icon as={Plus} size={18} />} onClick={() => navigate('/owner/posts/new')}>
            Đăng tin cho thuê
          </CtaButton>
        }
      />
      <Tabs activeKey={status} items={TABS} onChange={(key) => goTo({ status: key, page: 1 })} />
      <Spin spinning={loading && Boolean(result)}>{renderContent()}</Spin>
      <PostEditDrawer
        post={editingPost}
        onClose={() => setEditingPost(null)}
        onSaved={() => {
          setEditingPost(null)
          reload()
        }}
      />
    </>
  )
}
