import { fileUrl } from '../../services/httpClient'
import RoomImagePlaceholder from './RoomImagePlaceholder'

// Ảnh bìa nhỏ của phòng trong thẻ danh sách; chưa có ảnh thì hiện hình minh họa.
// Ảnh chỉ để nhận diện, tiêu đề thẻ đã nêu phòng nên alt để trống.
export default function RoomThumb({ src }) {
  return src ? <img src={fileUrl(src)} alt="" loading="lazy" /> : <RoomImagePlaceholder />
}
