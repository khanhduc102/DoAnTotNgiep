import { Carousel, Flex, Grid, Image, Typography } from 'antd'
import { useState } from 'react'
import { fileUrl } from '../../services/httpClient'

const { Text } = Typography

const counterStyle = {
  position: 'absolute',
  top: 8,
  right: 8,
  color: '#fff',
  background: 'rgba(0,0,0,0.55)',
  padding: '0 8px',
  borderRadius: 12,
}

// Bộ ảnh phòng: trượt qua lại bằng mũi tên/chấm, bấm vào ảnh để xem phóng to cả bộ.
// Carousel lặp vòng tạo thêm bản sao của slide, nên bộ xem phóng to dùng danh sách ảnh riêng (items)
// và ảnh trong slide tắt preview, tránh đếm trùng ảnh.
export default function RoomGallery({ images, title }) {
  const screens = Grid.useBreakpoint()
  const height = screens.md ? 420 : 240
  const [current, setCurrent] = useState(0)
  const [preview, setPreview] = useState({ open: false, current: 0 })

  if (images.length === 0) {
    return (
      <Flex align="center" justify="center" style={{ height, background: '#f0f0f0', borderRadius: 8 }}>
        <Text type="secondary">Phòng chưa có ảnh</Text>
      </Flex>
    )
  }

  const urls = images.map((image) => fileUrl(image.url))

  return (
    <div style={{ position: 'relative', borderRadius: 8, overflow: 'hidden', background: '#000' }}>
      <Carousel arrows={images.length > 1} dots={images.length > 1} afterChange={setCurrent}>
        {urls.map((url, index) => (
          <div key={images[index].id}>
            <Image
              src={url}
              alt={`${title} - ảnh ${index + 1}`}
              width="100%"
              height={height}
              preview={false}
              onClick={() => setPreview({ open: true, current: index })}
              style={{ objectFit: 'contain', display: 'block', cursor: 'zoom-in' }}
            />
          </div>
        ))}
      </Carousel>
      <Image.PreviewGroup
        items={urls}
        preview={{
          open: preview.open,
          current: preview.current,
          onOpenChange: (open) => setPreview((state) => ({ ...state, open })),
          onChange: (next) => setPreview((state) => ({ ...state, current: next })),
        }}
      />
      {images.length > 1 && (
        <Text style={counterStyle}>
          {current + 1}/{images.length}
        </Text>
      )}
    </div>
  )
}
