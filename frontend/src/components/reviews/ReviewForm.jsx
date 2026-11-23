import { Alert, Button, Flex, Form, Input } from 'antd'
import { useState } from 'react'
import { applyServerErrors } from '../../utils/formErrors'
import ImageUploadField from '../common/ImageUploadField'
import StarInput from './StarInput'
import '../ui/form.css'

const MAX_PHOTOS = 5

// Form viết / sửa bình luận (UC-21).
// mode: 'new' (bình luận gốc), 'reply' (trả lời), 'edit' (sửa bình luận có sẵn, truyền review).
// canRate: người đang/đã thuê phòng -> có chấm sao và ảnh thực tế (không áp dụng cho câu trả lời).
// onSubmit({ content, rating, files, removeImageIds }) trả về Promise; lỗi theo trường của server hiện ở đúng ô.
export default function ReviewForm({ mode = 'new', canRate = false, review, onSubmit, onCancel, submitLabel }) {
  const [form] = Form.useForm()
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState(null)
  const isReply = mode === 'reply' || (mode === 'edit' && review?.parentId)
  const showRenterFields = canRate && !isReply

  const initialValues = {
    content: review?.content ?? '',
    rating: review?.rating ?? null,
    photos: { existing: review?.images ?? [], files: [] },
  }

  const handleFinish = async (values) => {
    setSaving(true)
    setError(null)
    const keptIds = (values.photos?.existing ?? []).map((image) => image.id)
    try {
      await onSubmit({
        content: values.content,
        rating: showRenterFields ? (values.rating ?? null) : (review?.rating ?? null),
        files: values.photos?.files ?? [],
        removeImageIds: (review?.images ?? []).map((image) => image.id).filter((id) => !keptIds.includes(id)),
      })
      if (mode !== 'edit') form.resetFields()
    } catch (err) {
      const mapped = applyServerErrors(form, err, ['content', 'rating'])
      if (err.errors?.photos) setError(err.errors.photos)
      else if (!mapped) setError(err.message)
    } finally {
      setSaving(false)
    }
  }

  const placeholder = isReply
    ? 'Viết câu trả lời...'
    : showRenterFields
      ? 'Chia sẻ trải nghiệm thật của bạn: phòng, giờ giấc, an ninh, chủ trọ...'
      : 'Đặt câu hỏi hoặc góp ý về phòng này...'

  return (
    <Form form={form} layout="vertical" initialValues={initialValues} onFinish={handleFinish} requiredMark={false} className="dh-review-form">
      {error && <Alert type="error" showIcon role="alert" title={error} style={{ marginBottom: 12 }} />}
      {showRenterFields && (
        <Form.Item name="rating" label="Chấm sao (không bắt buộc)">
          <StarInput />
        </Form.Item>
      )}
      <Form.Item
        name="content"
        label={isReply ? 'Trả lời' : 'Nội dung'}
        rules={[
          { required: true, whitespace: true, message: 'Vui lòng nhập nội dung' },
          { max: 1000, message: 'Nội dung tối đa 1000 ký tự' },
        ]}
      >
        <Input.TextArea rows={isReply ? 2 : 3} maxLength={1000} showCount placeholder={placeholder} />
      </Form.Item>
      {showRenterFields && (
        <Form.Item name="photos" label="Ảnh thực tế (không bắt buộc)">
          <ImageUploadField maxCount={MAX_PHOTOS} unit="mỗi đánh giá" hint="Ảnh do bạn chụp khi ở phòng này." />
        </Form.Item>
      )}
      <Flex gap={8} wrap>
        <Button type="primary" htmlType="submit" loading={saving}>
          {submitLabel ?? (isReply ? 'Gửi trả lời' : 'Gửi bình luận')}
        </Button>
        {onCancel && <Button onClick={onCancel}>Hủy</Button>}
      </Flex>
    </Form>
  )
}
