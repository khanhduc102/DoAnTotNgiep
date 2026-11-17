import { Alert, App, Button, Card, Flex, Form, Input, Radio, Select, Typography } from 'antd'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router'
import PageState from '../../components/common/PageState'
import PropertySelect from '../../components/posts/PropertySelect'
import RoomFields from '../../components/posts/RoomFields'
import { ROOM_ERROR_FIELDS, ROOM_FIELD_NAMES, toRoomPayload } from '../../components/posts/roomForm'
import { listAmenities } from '../../services/amenityService'
import { createPost, listActiveRoomIds } from '../../services/postService'
import { listMyProperties } from '../../services/propertyService'
import { createRoom } from '../../services/roomService'
import { applyServerErrors } from '../../utils/formErrors'
import { formatMoney } from '../../utils/format'

const { Title, Text } = Typography

const FIELD_NAMES = ['propertyId', 'existingRoomId', ...ROOM_FIELD_NAMES, 'title', 'postDescription']
const INITIAL_VALUES = { roomMode: 'new', amenityIds: [], images: { existing: [], files: [] } }

// UC-15: Đăng tin phòng. Gồm 3 phần: nhà trọ, phòng (mới hoặc đã có), nội dung tin.
// Bấm Đăng tin: tạo phòng (nếu là phòng mới) rồi tạo tin ở trạng thái chờ duyệt.
export default function CreatePostPage() {
  const navigate = useNavigate()
  const { message } = App.useApp()
  const [form] = Form.useForm()
  const [data, setData] = useState({ status: 'loading' })
  const [reloadKey, setReloadKey] = useState(0)
  const [submitting, setSubmitting] = useState(false)
  // Phòng đã tạo được ở lần bấm trước (tạo tin bị lỗi): lần sau chỉ tạo tin, không tạo trùng phòng
  const [createdRoom, setCreatedRoom] = useState(null)

  const propertyId = Form.useWatch('propertyId', form)
  const roomMode = Form.useWatch('roomMode', form)

  useEffect(() => {
    let active = true
    Promise.all([listMyProperties(), listAmenities(), listActiveRoomIds()])
      .then(([properties, amenities, activeRoomIds]) => {
        if (active) setData({ status: 'ready', properties, amenities, activeRoomIds })
      })
      .catch((err) => active && setData({ status: 'error', message: err.message }))
    return () => {
      active = false
    }
  }, [reloadKey])

  // Phòng đã có của nhà trọ đang chọn: còn trống và chưa có tin chờ duyệt / đang hiển thị
  const postableRooms = useMemo(() => {
    if (data.status !== 'ready') return []
    const property = data.properties.find((item) => item.id === propertyId)
    return (property?.rooms ?? []).filter((room) => room.status === 'AVAILABLE' && !data.activeRoomIds.has(room.id))
  }, [data, propertyId])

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

  const addProperty = (property) => {
    setData((current) => ({ ...current, properties: [{ ...property, rooms: [] }, ...current.properties] }))
  }

  const onFinish = async (values) => {
    setSubmitting(true)
    let step = 'room'
    try {
      let roomId = createdRoom?.id ?? (values.roomMode === 'existing' ? values.existingRoomId : null)
      if (!roomId) {
        const room = await createRoom({ propertyId: values.propertyId, ...toRoomPayload(values) })
        setCreatedRoom(room)
        roomId = room.id
      }
      step = 'post'
      await createPost({ roomId, title: values.title, description: values.postDescription ?? '' })
      message.success('Đăng tin thành công, tin đang chờ Admin kiểm duyệt')
      navigate('/owner/posts?status=PENDING')
    } catch (err) {
      const fieldMap =
        step === 'room' ? ROOM_ERROR_FIELDS : { description: 'postDescription', roomId: 'existingRoomId' }
      const mapped = applyServerErrors(form, err, FIELD_NAMES, fieldMap)
      message.error(mapped ? 'Vui lòng kiểm tra lại các ô được đánh dấu' : err.message)
    } finally {
      setSubmitting(false)
    }
  }

  const roomLocked = Boolean(createdRoom)

  return (
    <Form
      form={form}
      layout="vertical"
      onFinish={onFinish}
      initialValues={INITIAL_VALUES}
      requiredMark={false}
      onValuesChange={(changed) => {
        // Đổi nhà trọ thì bỏ chọn phòng đã có của nhà trọ cũ
        if ('propertyId' in changed) form.setFieldValue('existingRoomId', undefined)
      }}
    >
      <Title level={3}>Đăng tin cho thuê</Title>
      {createdRoom && (
        <Alert
          type="warning"
          showIcon
          style={{ marginBottom: 16 }}
          title={`Đã tạo phòng ${createdRoom.code} nhưng chưa tạo được tin. Kiểm tra nội dung tin rồi bấm "Đăng tin" để thử lại.`}
        />
      )}

      <Card title="1. Nhà trọ" style={{ marginBottom: 16 }}>
        <Form.Item name="propertyId" rules={[{ required: true, message: 'Vui lòng chọn nhà trọ' }]} style={{ marginBottom: 0 }}>
          <PropertySelect properties={data.properties} onCreated={addProperty} disabled={roomLocked} />
        </Form.Item>
      </Card>

      <Card title="2. Phòng" style={{ marginBottom: 16 }}>
        <Form.Item name="roomMode">
          <Radio.Group disabled={roomLocked}>
            <Radio value="new">Phòng mới</Radio>
            <Radio value="existing">Phòng đã có trong nhà trọ</Radio>
          </Radio.Group>
        </Form.Item>
        {roomMode === 'existing' ? (
          <Form.Item
            name="existingRoomId"
            label="Chọn phòng"
            rules={[{ required: true, message: 'Vui lòng chọn phòng' }]}
            extra="Chỉ hiện phòng còn trống và chưa có tin đang chờ duyệt hoặc đang hiển thị"
          >
            <Select
              placeholder={propertyId ? 'Chọn phòng' : 'Chọn nhà trọ trước'}
              disabled={roomLocked || !propertyId}
              notFoundContent="Nhà trọ này không có phòng nào có thể đăng tin"
              options={postableRooms.map((room) => ({
                value: room.id,
                label: `${room.code} — ${formatMoney(room.price)}/tháng`,
              }))}
            />
          </Form.Item>
        ) : (
          <RoomFields amenities={data.amenities} disabled={roomLocked} />
        )}
      </Card>

      <Card title="3. Nội dung tin" style={{ marginBottom: 16 }}>
        <Form.Item
          name="title"
          label="Tiêu đề"
          rules={[
            { required: true, whitespace: true, message: 'Vui lòng nhập tiêu đề' },
            { max: 150, message: 'Tiêu đề tối đa 150 ký tự' },
          ]}
        >
          <Input placeholder="VD: Phòng 25m² gần ĐH Bách Khoa, có máy lạnh" showCount maxLength={150} />
        </Form.Item>
        <Form.Item name="postDescription" label="Mô tả tin" rules={[{ max: 5000, message: 'Mô tả tối đa 5000 ký tự' }]}>
          <Input.TextArea rows={4} />
        </Form.Item>
        <Text type="secondary">Tin mới sẽ ở trạng thái chờ duyệt, chỉ hiển thị công khai sau khi Admin duyệt.</Text>
      </Card>

      <Flex gap={8} justify="end">
        <Button onClick={() => navigate('/owner/posts')}>Hủy</Button>
        <Button type="primary" htmlType="submit" loading={submitting}>
          Đăng tin
        </Button>
      </Flex>
    </Form>
  )
}
