import { Avatar, Button, Image } from 'antd'
import { MessageSquareReply, Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { fileUrl } from '../../services/httpClient'
import { formatDate } from '../../utils/format'
import Icon from '../ui/Icon'
import { ToneBadge } from '../ui/StatusBadge'
import { AUTHOR_BADGES } from './reviewFormat'
import ReviewForm from './ReviewForm'
import StarRating from './StarRating'

// Một bình luận (hoặc câu trả lời): người viết + nhãn "Đã thuê phòng này" / "Chủ trọ", ngày, số sao, nội dung,
// ảnh thực tế (bấm để phóng to), nút Trả lời / Sửa / Xóa theo quyền, các câu trả lời thụt lề bên dưới.
// viewer: { id, canReply, canRate }; handlers: { onReply(parent, values), onEdit(review, values), onDelete(review) }
export default function ReviewItem({ review, viewer, handlers, isReply = false }) {
  const [mode, setMode] = useState(null) // null | 'reply' | 'edit'
  const badge = AUTHOR_BADGES[review.author.badge]
  const isMine = viewer?.id === review.author.id
  const initial = review.author.fullName.trim().charAt(0).toUpperCase()

  const submit = async (action, values) => {
    await action(values)
    setMode(null)
  }

  return (
    <article className={`dh-review${isReply ? ' dh-review--reply' : ''}`} data-review-id={review.id}>
      <Avatar size={isReply ? 36 : 44} className="dh-avatar" src={fileUrl(review.author.avatar)} alt={review.author.fullName}>
        {initial}
      </Avatar>
      <div className="dh-review__main">
        <header className="dh-review__head">
          <span className="dh-review__name">{review.author.fullName}</span>
          {badge && <ToneBadge tone={badge.tone}>{badge.label}</ToneBadge>}
          <span className="dh-review__date">
            {formatDate(review.createdAt)}
            {review.edited && ' · đã sửa'}
          </span>
        </header>
        {review.rating && <StarRating value={review.rating} />}

        {mode === 'edit' ? (
          <ReviewForm
            mode="edit"
            review={review}
            canRate={viewer?.canRate && review.author.badge === 'RENTER'}
            submitLabel="Lưu thay đổi"
            onSubmit={(values) => submit((v) => handlers.onEdit(review, v), values)}
            onCancel={() => setMode(null)}
          />
        ) : (
          <p className="dh-review__content">{review.content}</p>
        )}

        {review.images.length > 0 && mode !== 'edit' && (
          <Image.PreviewGroup>
            <div className="dh-review__photos">
              {review.images.map((image, index) => (
                <Image
                  key={image.id}
                  src={fileUrl(image.url)}
                  width={88}
                  height={88}
                  alt={`Ảnh thực tế ${index + 1} của ${review.author.fullName}`}
                />
              ))}
            </div>
          </Image.PreviewGroup>
        )}

        {mode !== 'edit' && (
          <div className="dh-review__actions">
            {!isReply && viewer?.canReply && (
              <Button type="link" size="small" icon={<Icon as={MessageSquareReply} size={16} />} onClick={() => setMode(mode === 'reply' ? null : 'reply')}>
                Trả lời
              </Button>
            )}
            {isMine && (
              <>
                <Button type="link" size="small" icon={<Icon as={Pencil} size={16} />} onClick={() => setMode('edit')}>
                  Sửa
                </Button>
                <Button type="link" size="small" danger icon={<Icon as={Trash2} size={16} />} onClick={() => handlers.onDelete(review)}>
                  Xóa
                </Button>
              </>
            )}
          </div>
        )}

        {review.replies?.length > 0 && (
          <div className="dh-review__replies">
            {review.replies.map((reply) => (
              <ReviewItem key={reply.id} review={reply} viewer={viewer} handlers={handlers} isReply />
            ))}
          </div>
        )}

        {mode === 'reply' && (
          <div className="dh-review__replies">
            <ReviewForm mode="reply" onSubmit={(values) => submit((v) => handlers.onReply(review, v), values)} onCancel={() => setMode(null)} />
          </div>
        )}
      </div>
    </article>
  )
}
