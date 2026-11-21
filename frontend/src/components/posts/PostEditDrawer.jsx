import { Alert, App, Button, Drawer, Form, Grid, Input } from 'antd'
import { useEffect, useState } from 'react'
import { listAmenities } from '../../services/amenityService'
import { updatePost } from '../../services/postService'
import { listMyProperties } from '../../services/propertyService'
import { updateRoom } from '../../services/roomService'
import { applyServerErrors } from '../../utils/formErrors'
import PageState from '../common/PageState'
import '../ui/form.css'
import PropertySelect from './PropertySelect'
import RoomFields from './RoomFields'
import { ROOM_ERROR_FIELDS, ROOM_FIELD_NAMES, roomToFormValues, toRoomPayload } from './roomForm'

const FIELD_NAMES = ['propertyId', ...ROOM_FIELD_NAMES, 'title', 'postDescription']
const sameIds = (a, b) => a.length === b.length && a.every((id) => b.includes(id))

// Phòng có thay đổi gì so với dữ liệu đang lưu không (để chỉ gọi API khi cần)
function roomChanges(room, values) {
  // UC-19: đổi nhà trọ (chuyển phòng) gửi kèm propertyId
  const payload = { ...toRoomPayload(values), propertyId: values.propertyId }
  const keptIds = (values.images?.existing ?? []).map((image) => image.id)
  const removeImageIds = room.images.map((image) => image.id).filter((id) => !keptIds.includes(id))
  const changed =
    payload.propertyId !== room.propertyId ||
    payload.code !== room.code ||
    payload.area !== room.area ||
    payload.price !== room.price ||
    payload.deposit !== room.deposit ||
    payload.maxOccupants !== room.maxOccupants ||
    payload.description !== (room.description ?? '') ||
    !sameIds(payload.amenityIds, room.amenities.map((amenity) => amenity.id)) ||
    removeImageIds.length > 0 ||
    payload.files.length > 0
  return { changed, payload: { ...payload, removeImageIds } }
}

// Nội dung ngăn kéo: tải chi tiết phòng (GET /properties) và tiện ích, rồi hiện form sửa
function EditPostForm({ post, onSaved, onClose }) {
  const { message } = App.useApp()
  const [form] = Form.useForm()
  const [data, setData] = useState({ status: 'loading' })
  const [reloadKey, setReloadKey] = useState(0)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    let active = true
    Promise.all([listMyProperties(), listAmenities()])
      .then(([properties, amenities]) => {
        const room = properties.flatMap((property) => property.rooms).find((item) => item.id === post.room.id)
        if (!active) return
        if (room) setData({ status: 'ready', room, amenities, properties })
        else setData({ status: 'error', message: 'Không tìm thấy phòng của tin đăng này' })
      })
      .catch((err) => active && setData({ status: 'error', message: err.message }))
    return () => {
      active = false
    }
  }, [post.room.id, reloadKey])

  if (data.status !== 'ready') {
    return (
      <PageState
        status={data.status}
        message={data.message}
        onRetry={() => {
          setData({ status: 'loading' })
          setReloadKey((key) => key + 1)
        }}
      />
    )
  }

  const onFinish = async (values) => {
    const room = roomChanges(data.room, values)
    const postChanged = values.title !== post.title || (values.postDescription ?? '') !== (post.description ?? '')
    if (!room.changed && !postChanged) {
      message.info('Bạn chưa thay đổi gì')
      return
    }
    setSaving(true)
    let step = 'room'
    try {
      if (room.changed) {
        const updatedRoom = await updateRoom(data.room.id, room.payload)
        // Lưu phòng xong thì cập nhật lại dữ liệu gốc, để lần lưu sau không gửi lại ảnh đã xóa
        setData((current) => ({ ...current, room: updatedRoom }))
        form.setFieldValue('images', { existing: updatedRoom.images, files: [] })
      }
      step = 'post'
      // Tin bị từ chối: luôn gọi API tin để gửi lại duyệt, kể cả khi chỉ sửa phòng/ảnh
      const resubmit = post.status === 'REJECTED'
      if (postChanged || resubmit) {
        await updatePost(post.id, { title: values.title, description: values.postDescription ?? '' })
      }
      message.success(resubmit ? 'Đã lưu và gửi lại tin để Admin duyệt' : 'Đã lưu thay đổi')
      onSaved()
    } catch (err) {
      const fieldMap = step === 'room' ? ROOM_ERROR_FIELDS : { description: 'postDescription' }
      const mapped = applyServerErrors(form, err, FIELD_NAMES, fieldMap)
      message.error(mapped ? 'Vui lòng kiểm tra lại các ô được đánh dấu' : err.message)
    } finally {
      setSaving(false)
    }
  }

  return (
    <Form
      form={form}
      layout="vertical"
      requiredMark={false}
      onFinish={onFinish}
      initialValues={{
        title: post.title,
        postDescription: post.description ?? '',
        propertyId: data.room.propertyId,
        ...roomToFormValues(data.room),
      }}
    >
      {post.status === 'REJECTED' && (
        <Alert
          type="error"
          showIcon
          style={{ marginBottom: 12 }}
          title={`Lý do từ chối: ${post.rejectReason || 'Không ghi lý do'}`}
        />
      )}
      {post.status !== 'PENDING' && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          title="Sửa tiêu đề, mô tả, ảnh, tiện ích, diện tích, mã phòng hoặc đổi nhà trọ thì tin sẽ chuyển về chờ duyệt. Chỉ sửa giá, cọc, số người thì không."
        />
      )}
      <Form.Item
        name="propertyId"
        label="Nhà trọ (vị trí của phòng)"
        extra="Đăng sai vị trí: chọn nhà trọ khác để chuyển phòng sang, hoặc bấm “Sửa nhà trọ này” để sửa địa chỉ."
        rules={[{ required: true, message: 'Vui lòng chọn nhà trọ' }]}
      >
        <PropertySelect
          properties={data.properties}
          onCreated={(property) =>
            setData((current) => ({ ...current, properties: [{ ...property, rooms: [] }, ...current.properties] }))
          }
          onUpdated={(property) =>
            setData((current) => ({
              ...current,
              properties: current.properties.map((item) => (item.id === property.id ? { ...item, ...property } : item)),
            }))
          }
        />
      </Form.Item>
      <Form.Item
        name="title"
        label="Tiêu đề tin"
        rules={[
          { required: true, whitespace: true, message: 'Vui lòng nhập tiêu đề' },
          { max: 150, message: 'Tiêu đề tối đa 150 ký tự' },
        ]}
      >
        <Input showCount maxLength={150} />
      </Form.Item>
      <Form.Item name="postDescription" label="Mô tả tin (không bắt buộc)" rules={[{ max: 5000, message: 'Mô tả tối đa 5000 ký tự' }]}>
        <Input.TextArea rows={3} />
      </Form.Item>
      <RoomFields amenities={data.amenities} />
      <div className="dh-form-actions" style={{ marginTop: 24 }}>
        <Button onClick={onClose}>Hủy</Button>
        <Button type="primary" htmlType="submit" loading={saving}>
          {post.status === 'REJECTED' ? 'Lưu và gửi lại' : 'Lưu thay đổi'}
        </Button>
      </div>
    </Form>
  )
}

// UC-16: ngăn kéo sửa tin (tiêu đề, mô tả) và phòng của tin (thông tin, ảnh, tiện ích)
export default function PostEditDrawer({ post, onClose, onSaved }) {
  const screens = Grid.useBreakpoint()
  return (
    <Drawer
      open={Boolean(post)}
      onClose={onClose}
      title={post ? `Sửa tin: ${post.title}` : ''}
      size={screens.md ? 640 : '100%'}
      destroyOnHidden
    >
      {post && <EditPostForm key={post.id} post={post} onSaved={onSaved} onClose={onClose} />}
    </Drawer>
  )
}
