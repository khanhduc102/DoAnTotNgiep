import { Button, Image } from 'antd'
import { ImagePlus, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { fileUrl } from '../../services/httpClient'
import Icon from '../ui/Icon'
import '../ui/form.css'

// Giống quy tắc của backend (uploadMiddleware)
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_SIZE = 5 * 1024 * 1024
const EMPTY = { existing: [], files: [] }

// Ô chọn nhiều ảnh, dùng làm control của antd Form.Item.
// value = { existing: [{ id, url }] (ảnh đã lưu), files: [File] (ảnh mới chọn) }
// unit: chữ sau "Tối đa N ảnh" (mặc định "mỗi phòng"); hint: câu hướng dẫn thêm sau dung lượng ảnh.
export default function ImageUploadField({
  id,
  value = EMPTY,
  onChange,
  maxCount = 10,
  disabled = false,
  unit = 'mỗi phòng',
  hint = 'Ảnh đầu tiên làm ảnh bìa.',
}) {
  const { existing = [], files = [] } = value
  const inputRef = useRef(null)
  const [pickError, setPickError] = useState(null)
  const total = existing.length + files.length

  // URL xem trước cho ảnh mới; giải phóng khi danh sách đổi hoặc rời trang
  const previews = useMemo(() => files.map((file) => URL.createObjectURL(file)), [files])
  useEffect(() => () => previews.forEach((url) => URL.revokeObjectURL(url)), [previews])

  const handlePick = (event) => {
    const picked = Array.from(event.target.files)
    event.target.value = ''
    const errors = []
    const accepted = []
    for (const file of picked) {
      if (!IMAGE_TYPES.includes(file.type)) errors.push(`${file.name}: chỉ nhận JPG, PNG hoặc WEBP`)
      else if (file.size > MAX_SIZE) errors.push(`${file.name}: lớn hơn 5 MB`)
      else accepted.push(file)
    }
    const remaining = maxCount - total
    if (accepted.length > remaining) {
      errors.push(`Tối đa ${maxCount} ảnh ${unit}`)
      accepted.splice(remaining)
    }
    setPickError(errors.length > 0 ? errors.join('. ') : null)
    if (accepted.length > 0) onChange?.({ existing, files: [...files, ...accepted] })
  }

  const removeExisting = (id) => onChange?.({ existing: existing.filter((image) => image.id !== id), files })
  const removeFile = (index) => onChange?.({ existing, files: files.filter((_, i) => i !== index) })

  const renderTile = (key, src, onRemove, label) => (
    <div key={key} className="dh-upload-tile">
      <Image src={src} width="100%" height="100%" alt={label} />
      {!disabled && (
        <Button
          size="small"
          shape="circle"
          className="dh-upload-tile__remove"
          icon={<Icon as={X} size={16} />}
          onClick={onRemove}
          aria-label={`Bỏ ${label}`}
        />
      )}
    </div>
  )

  return (
    <div>
      <div className="dh-upload-grid">
        {existing.map((image, i) => renderTile(`old-${image.id}`, fileUrl(image.url), () => removeExisting(image.id), `ảnh ${i + 1}`))}
        {files.map((file, i) => renderTile(`new-${i}`, previews[i], () => removeFile(i), file.name))}
        {!disabled && total < maxCount && (
          <Button id={id} className="dh-upload-add" onClick={() => inputRef.current?.click()}>
            <Icon as={ImagePlus} size={24} />
            Thêm ảnh
          </Button>
        )}
      </div>
      <input
        ref={inputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp"
        multiple
        style={{ display: 'none' }}
        onChange={handlePick}
        data-testid="image-input"
      />
      <p className="dh-upload-hint">
        {total}/{maxCount} ảnh · JPG, PNG hoặc WEBP, mỗi ảnh tối đa 5 MB. {hint}
      </p>
      {pickError && (
        <p className="dh-field-error" role="alert" data-field-error="images-pick">
          {pickError}
        </p>
      )}
    </div>
  )
}
