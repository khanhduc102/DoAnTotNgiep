// Icon dùng chung: một bộ Lucide, cùng cỡ và độ dày nét. Icon chỉ để trang trí (aria-hidden);
// nút chỉ có icon phải tự đặt aria-label.
export const ICON_SIZE = 20
export const ICON_STROKE = 1.75

export default function Icon({ as: Component, size = ICON_SIZE, ...rest }) {
  return <Component size={size} strokeWidth={ICON_STROKE} aria-hidden="true" focusable="false" {...rest} />
}
