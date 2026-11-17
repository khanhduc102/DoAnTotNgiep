import { Result } from 'antd'

// Trang tạm cho mục menu chưa làm
export default function PlaceholderPage({ title }) {
  return <Result status="info" title={title} subTitle="Chức năng đang được phát triển, sẽ có ở các bản cập nhật sau." />
}
