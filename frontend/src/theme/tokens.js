// Design tokens DUCHOME: NGUỒN DUY NHẤT cho màu, chữ, khoảng cách, bo góc, bóng, chuyển động.
// Từ đây sinh ra: theme antd (antdTheme.js), biến CSS --dh-* (applyCssVariables), màu biểu đồ.
// Không viết mã màu / cỡ chữ cứng trong trang hay component: dùng token hoặc biến CSS.
//
// Tương phản (WCAG) đã kiểm: chữ chính / nền 14:1, chữ phụ / nền 5,7:1, chữ trắng / màu chủ đạo 7,9:1,
// chữ trắng / màu nhấn 5:1, chữ / nền của mọi huy hiệu trạng thái ≥ 5,3:1, viền ô nhập / trắng 3,1:1.

export const colors = {
  // Chủ đạo: xanh lục rêu (nhà ở, cây xanh, đáng tin)
  primary: '#1E5B4F',
  primaryHover: '#174A40',
  primarySoft: '#E6F0EC',
  // Nhấn: cam đất màu ngói, chỉ cho nút hành động chính và giá phòng
  accent: '#B4532A',
  accentHover: '#9A4522',
  accentSoft: '#FBEDE5',
  // Trung tính
  bg: '#FAF8F4', // nền trang (trắng ngà)
  surface: '#FFFFFF', // nền thẻ, ô nhập
  surfaceMuted: '#F3F1EC', // nền phụ: đầu bảng, khung ảnh trống
  text: '#1F2A24', // chữ chính (đen xám, không đen thuần)
  textSecondary: '#5A6660', // chữ phụ (đạt AA trên nền trắng và nền trang)
  textPlaceholder: '#6B756F',
  textOnPrimary: '#FFFFFF',
  border: '#E3E0D8', // đường kẻ, viền thẻ
  borderStrong: '#8C958F', // viền ô nhập (thành phần giao diện, ≥ 3:1)
  overlay: 'rgba(31, 42, 36, 0.72)', // nền nhãn đè lên ảnh (bộ đếm ảnh), chữ trắng trên nền này ≥ 7:1
  // Sao đánh giá (UC-21): vàng nghệ, tương phản 3,3:1 với nền trắng (thành phần đồ họa ≥ 3:1), luôn kèm số điểm
  star: '#B8860F',
}

// Màu trạng thái cố định: luôn đi kèm chữ, không chỉ dựa vào màu. border: viền khung thông báo (Alert)
export const statusTones = {
  pending: { fg: '#8A5A00', bg: '#FDF3D7', border: '#EED9A0' }, // chờ duyệt (vàng)
  success: { fg: '#166534', bg: '#DCF3E4', border: '#B4DFC3' }, // đã duyệt, đã thanh toán, hoạt động, hiệu lực (xanh lá)
  danger: { fg: '#A61B1B', bg: '#FBE3E1', border: '#F1C2BD' }, // từ chối, bị khóa, quá hạn (đỏ)
  unpaid: { fg: '#9A3A0A', bg: '#FDE8D7', border: '#F4CBAA' }, // chưa thanh toán (cam)
  neutral: { fg: '#5A6660', bg: '#EEECE6', border: '#DCD9D1' }, // đã thuê, đã kết thúc
  info: { fg: '#1E5B4F', bg: '#E6F0EC', border: '#C3DCD3' }, // còn trống (màu chủ đạo nhạt)
}

export const font = {
  family: "'Be Vietnam Pro', system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
  // Cỡ chữ (px): nội dung tối thiểu 16; 14 chỉ cho thông tin phụ
  // chartTick: chữ trục biểu đồ trên điện thoại (nhãn phụ, có bảng số liệu đầy đủ bên dưới)
  size: { chartTick: 12, small: 14, body: 16, large: 18, h1: 28, h1Mobile: 24, h2: 22, h3: 18, price: 24 },
  weight: { regular: 400, medium: 500, semibold: 600, bold: 700 },
  lineHeight: 1.6,
  lineHeightHeading: 1.3,
}

// Thang khoảng cách cố định (px)
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 }

// Biểu đồ: bảng màu phân loại thứ tự cố định (không xoay vòng), hợp tông thương hiệu.
// Đã chạy bộ kiểm tra bảng màu (skill dataviz, validate_palette.js, nền trắng #FFFFFF):
//  - 4 màu: độ sáng, độ đậm, tương phản ≥ 3:1 đều đạt; cặp kề nhau (cột chồng, vành khuyên kể cả cặp 4↔1)
//    phân biệt với người mù màu ΔE ≥ 8,7 (ngưỡng 8), mắt thường ΔE ≥ 18,4 (ngưỡng 15).
//  - 3 màu đầu đạt cả khi so mọi cặp (dùng cho biểu đồ theo vai trò).
// Cặp 2↔4 (cam, vàng) KHÔNG đạt khi so mọi cặp nên không bao giờ đặt cạnh nhau; mọi biểu đồ vẫn có chú thích chữ và bảng số liệu.
export const chart = {
  series: ['#1F8A68', '#C75B2C', '#2F6DB5', '#B8860F'], // xanh rêu, cam đất, xanh dương, vàng nghệ
  tick: colors.textSecondary, // chữ trục
  axis: colors.border, // đường trục
  grid: colors.surfaceMuted, // lưới mờ
  cursor: colors.surfaceMuted, // nền cột khi rê chuột
}

export const radius = 8 // một kiểu bo góc cho mọi thứ

// Một mức bóng nhẹ cho thẻ; một mức cho lớp nổi (menu thả, modal)
export const shadow = {
  card: '0 1px 2px rgba(31, 42, 36, 0.06), 0 2px 8px rgba(31, 42, 36, 0.06)',
  raised: '0 4px 16px rgba(31, 42, 36, 0.12)',
}

export const motion = { fast: '150ms', base: '180ms', easing: 'ease-out' }

export const control = { height: 44, heightSmall: 32 } // ô nhập, nút cao 44px để bấm trên điện thoại

export const layout = { headerHeight: 64, siderWidth: 248, contentMaxWidth: 1200, gutter: 16, gutterDesktop: 24 }

// Biến CSS --dh-* cho CSS thường (global.css và class trong component)
export function cssVariables() {
  const vars = {
    '--dh-color-primary': colors.primary,
    '--dh-color-primary-hover': colors.primaryHover,
    '--dh-color-primary-soft': colors.primarySoft,
    '--dh-color-accent': colors.accent,
    '--dh-color-accent-hover': colors.accentHover,
    '--dh-color-accent-soft': colors.accentSoft,
    '--dh-color-bg': colors.bg,
    '--dh-color-surface': colors.surface,
    '--dh-color-surface-muted': colors.surfaceMuted,
    '--dh-color-text': colors.text,
    '--dh-color-text-secondary': colors.textSecondary,
    '--dh-color-border': colors.border,
    '--dh-color-border-strong': colors.borderStrong,
    '--dh-color-text-on-primary': colors.textOnPrimary,
    '--dh-color-overlay': colors.overlay,
    '--dh-color-star': colors.star,
    '--dh-color-text-placeholder': colors.textPlaceholder,
    '--dh-font-family': font.family,
    '--dh-font-size-small': `${font.size.small}px`,
    '--dh-font-size-body': `${font.size.body}px`,
    '--dh-font-size-large': `${font.size.large}px`,
    '--dh-font-size-h1': `${font.size.h1}px`,
    '--dh-font-size-h1-mobile': `${font.size.h1Mobile}px`,
    '--dh-font-size-h2': `${font.size.h2}px`,
    '--dh-font-size-h3': `${font.size.h3}px`,
    '--dh-font-size-price': `${font.size.price}px`,
    '--dh-line-height': String(font.lineHeight),
    '--dh-line-height-heading': String(font.lineHeightHeading),
    '--dh-radius': `${radius}px`,
    '--dh-shadow-card': shadow.card,
    '--dh-shadow-raised': shadow.raised,
    '--dh-motion': `${motion.fast} ${motion.easing}`,
    '--dh-control-height': `${control.height}px`,
    '--dh-header-height': `${layout.headerHeight}px`,
    '--dh-content-max-width': `${layout.contentMaxWidth}px`,
  }
  for (const [key, value] of Object.entries(space)) vars[`--dh-space-${key}`] = `${value}px`
  for (const [tone, { fg, bg }] of Object.entries(statusTones)) {
    vars[`--dh-status-${tone}-fg`] = fg
    vars[`--dh-status-${tone}-bg`] = bg
  }
  return vars
}

// Gắn biến CSS vào <html> khi khởi động (main.jsx)
export function applyCssVariables(target = document.documentElement) {
  for (const [key, value] of Object.entries(cssVariables())) target.style.setProperty(key, value)
}
