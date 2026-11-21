import { Grid } from 'antd'

// Điện thoại: màn hình hẹp hơn mốc md của antd (768px). Lần render đầu chưa đo xong thì coi như màn rộng.
export function useIsPhone() {
  const screens = Grid.useBreakpoint()
  return screens.md === false
}

// Nút / ô chọn nằm trong bảng, thẻ: màn rộng dùng cỡ nhỏ cho gọn; điện thoại để cỡ chung của ứng dụng
// (theme/antdTheme.js: cao 44px) cho dễ chạm.
export function useCompactSize() {
  return useIsPhone() ? undefined : 'small'
}
