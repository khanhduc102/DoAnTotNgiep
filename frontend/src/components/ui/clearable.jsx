import { X } from 'lucide-react'
import Icon from './Icon'

// Dùng cho prop allowClear của antd Input: nút xóa nhanh (×) là một <button>, mặc định không có tên
// nên trình đọc màn hình chỉ đọc "nút". Gắn tên "Xóa nội dung" qua aria-label của icon bên trong.
export const CLEARABLE = {
  clearIcon: (
    <span aria-label="Xóa nội dung" role="img">
      <Icon as={X} size={16} />
    </span>
  ),
}
