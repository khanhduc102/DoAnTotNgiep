import { fileUrl } from '../../services/httpClient'
import RoomImagePlaceholder from './RoomImagePlaceholder'

// Ảnh bìa nhỏ của phòng trong thẻ danh sách; chưa có ảnh thì hiện hình minh họa.
// Ảnh chỉ để nhận diện, tiêu đề thẻ đã nêu phòng nên alt để trống. width/height bằng khung 96x72 (list.css) để giữ chỗ.
export default function RoomThumb({ src }) {
  return src ? <img src={fileUrl(src)} alt="" width="96" height="72" loading="lazy" decoding="async" /> : <RoomImagePlaceholder />
}
