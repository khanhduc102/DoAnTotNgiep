import { Button, Flex, Image, Typography } from 'antd'
import { useEffect, useMemo, useRef, useState } from 'react'
import { fileUrl } from '../../services/httpClient'

const { Text } = Typography

// Giống quy tắc của backend (uploadMiddleware)
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp']
const MAX_SIZE = 5 * 1024 * 1024
const EMPTY = { existing: [], files: [] }
const TILE = 104

const tileStyle = { position: 'relative', width: TILE, height: TILE }
const removeStyle = { position: 'absolute', top: 4, right: 4 }

// Ô chọn nhiều ảnh, dùng làm control của antd Form.Item.
// value = { existing: [{ id, url }] (ảnh đã lưu), files: [File] (ảnh mới chọn) }
export default function ImageUploadField({ value = EMPTY, onChange, maxCount = 10, disabled = false }) {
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
      errors.push(`Tối đa ${maxCount} ảnh mỗi phòng`)
      accepted.splice(remaining)
    }
    setPickError(errors.length > 0 ? errors.join('. ') : null)
    if (accepted.length > 0) onChange?.({ existing, files: [...files, ...accepted] })
  }

  const removeExisting = (id) => onChange?.({ existing: existing.filter((image) => image.id !== id), files })
  const removeFile = (index) => onChange?.({ existing, files: files.filter((_, i) => i !== index) })

  const renderTile = (key, src, onRemove, label) => (
    <div key={key} style={tileStyle}>
      <Image src={src} width={TILE} height={TILE} style={{ objectFit: 'cover', borderRadius: 8 }} alt={label} />
      {!disabled && (
        <Button size="small" danger style={removeStyle} onClick={onRemove} aria-label={`Bỏ ${label}`}>
          ✕
        </Button>
      )}
    </div>
  )

  return (
    <div>
      <Flex wrap gap={8}>
        {existing.map((image, i) => renderTile(`old-${image.id}`, fileUrl(image.url), () => removeExisting(image.id), `ảnh ${i + 1}`))}
        {files.map((file, i) => renderTile(`new-${i}`, previews[i], () => removeFile(i), file.name))}
        {!disabled && total < maxCount && (
          <Button style={{ width: TILE, height: TILE }} onClick={() => inputRef.current?.click()}>
            + Thêm ảnh
          </Button>
        )}
      </Flex>
      <input
        ref={inputRef}
        type="file"
        accept=".jpg,.jpeg,.png,.webp"
        multiple
        style={{ display: 'none' }}
        onChange={handlePick}
        data-testid="image-input"
      />
      <div style={{ marginTop: 4 }}>
        <Text type="secondary">
          {total}/{maxCount} ảnh · JPG, PNG hoặc WEBP, mỗi ảnh tối đa 5 MB
        </Text>
      </div>
      {pickError && (
        <Text type="danger" data-field-error="images-pick">
          {pickError}
        </Text>
      )}
    </div>
  )
}
