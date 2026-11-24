// Ảnh cho trang chủ và các trang đăng nhập, đăng ký, quên / đặt lại mật khẩu: ảnh CC0 trên Wikimedia Commons (thư viện ảnh
// của skill taste-skill, tải bằng photos.mjs fetch vào public/assets/img), KHÔNG dùng ảnh phòng của chủ trọ.
// Đây là ảnh minh họa tạm: nên thay bằng ảnh DUCHOME tự chụp khi có.
const PHOTOS = {
  pillow: {
    files: { 500: 'photo-m61856012-500.jpg', 960: 'photo-m61856012-960.jpg', 1280: 'photo-m61856012-1280.jpg' },
    width: 1280,
    height: 853,
    alt: 'Gối vải sọc trên giường trắng, đèn tường và nắng qua cửa sổ',
    by: 'Nik Lanús',
    position: '65% 55%',
  },
  windowSeat: {
    files: { 500: 'photo-m61880133-500.jpg', 960: 'photo-m61880133-960.jpg' },
    width: 960,
    height: 1455,
    alt: 'Gối tựa trên bệ cửa sổ dưới tấm rèm trắng, một chiếc đèn nhỏ trên bậu',
    by: 'Irene van der Poel',
    position: '50% 50%',
  },
  blankets: {
    files: { 500: 'photo-m61777177-500.jpg', 960: 'photo-m61777177-960.jpg', 1280: 'photo-m61777177-1280.jpg' },
    width: 1280,
    height: 831,
    alt: 'Chồng chăn len gấp gọn trên bàn gỗ dưới ánh đèn ấm',
    by: 'Kelly Sikkema',
    position: '45% 50%',
  },
}

// Mỗi trang xác thực một ảnh đầu trang khác nhau; ảnh ở mục giới thiệu bên dưới cũng khác ảnh đầu trang của nó.
// Trang chủ: ảnh gối ở khung đầu trang, ảnh chăn ở mục "Vì sao chọn DUCHOME".
const BY_PAGE = {
  '/': { hero: 'pillow', moment: 'blankets' },
  '/login': { hero: 'pillow', moment: 'blankets' },
  '/register': { hero: 'windowSeat', moment: 'pillow' },
  '/forgot-password': { hero: 'blankets', moment: 'windowSeat' },
  '/reset-password': { hero: 'blankets', moment: 'windowSeat' },
}

// Thuộc tính cho <img>: src lớn nhất, srcset theo các cỡ đã tải, kích thước gốc để giữ chỗ.
// sizes: bề rộng ảnh cần để PHỦ KÍN khung (khung đứng của ảnh ngang cần ảnh rộng hơn khung)
export function imgProps(key, sizes) {
  const photo = PHOTOS[key]
  const widths = Object.keys(photo.files)
    .map(Number)
    .sort((a, b) => a - b)
  const url = (width) => `/assets/img/${photo.files[width]}`
  return {
    src: url(widths[widths.length - 1]),
    srcSet: widths.map((width) => `${url(width)} ${width}w`).join(', '),
    sizes,
    width: photo.width,
    height: photo.height,
    alt: photo.alt,
    style: { objectPosition: photo.position },
    'data-source': 'library-057',
    'data-subject': 'detail',
  }
}

export function photosFor(pathname) {
  return BY_PAGE[pathname] ?? BY_PAGE['/login']
}

// Dòng ghi nguồn ảnh của trang (ở chân trang)
export function creditsFor(pathname) {
  const { hero, moment } = photosFor(pathname)
  const names = [...new Set([PHOTOS[hero].by, PHOTOS[moment].by])]
  return `Ảnh: ${names.join(', ')} (CC0, Wikimedia Commons)`
}
