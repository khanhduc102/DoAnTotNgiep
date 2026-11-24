// Ảnh cho trang chủ và các trang đăng nhập, đăng ký, quên / đặt lại mật khẩu: ảnh có giấy phép tự do trên Wikimedia
// Commons, lấy từ thư viện docs/thu-vien-anh (nguồn từng ảnh: docs/thu-vien-anh/nguon-anh.md), các cỡ 500/960/1280 nằm
// trong public/assets/img. KHÔNG dùng ảnh phòng của chủ trọ. Đây là ảnh minh họa: nên thay bằng ảnh DUCHOME tự chụp khi có.
// Ảnh CC BY / CC BY-SA bắt buộc ghi tác giả và giấy phép: creditsFor() in dòng nguồn ảnh ở chân trang của từng trang.
const PHOTOS = {
  skylightBed: {
    files: { 500: 'photo-f195282459-500.jpg', 960: 'photo-f195282459-960.jpg', 1280: 'photo-f195282459-1280.jpg' },
    width: 1280,
    height: 854,
    alt: 'Giường đôi dưới cửa sổ mái, tranh treo tường và chậu cây xanh',
    by: 'Kotivalo',
    licence: 'CC BY-SA 4.0',
    position: '70% 60%',
  },
  plantStudio: {
    files: { 500: 'photo-f147942740-500.jpg', 960: 'photo-f147942740-960.jpg', 1280: 'photo-f147942740-1280.jpg' },
    width: 1280,
    height: 853,
    alt: 'Căn studio nhiều cây xanh, cửa sổ lớn và đèn treo',
    by: 'Aaaatu',
    licence: 'CC BY-SA 4.0',
    position: '50% 50%',
  },
  minimalBedroom: {
    files: { 500: 'photo-f180516447-500.jpg', 960: 'photo-f180516447-960.jpg', 1280: 'photo-f180516447-1280.jpg' },
    width: 1280,
    height: 853,
    alt: 'Phòng ngủ tối giản nội thất trắng, bàn học và đèn bàn',
    by: 'Chính quyền Quần đảo Virgin (Mỹ)',
    licence: 'public domain',
    position: '55% 55%',
  },
  glassLiving: {
    files: { 500: 'photo-f165047557-500.jpg', 960: 'photo-f165047557-960.jpg', 1280: 'photo-f165047557-1280.jpg' },
    width: 1280,
    height: 960,
    alt: 'Phòng khách cửa kính sáng, kệ sách và bàn ăn nhỏ',
    by: 'Lo',
    licence: 'CC0',
    position: '50% 55%',
  },
  cityBedroom: {
    files: { 500: 'photo-f47428632-500.jpg', 960: 'photo-f47428632-960.jpg', 1280: 'photo-f47428632-1280.jpg' },
    width: 1280,
    height: 798,
    alt: 'Phòng ngủ có bàn làm việc, cửa sổ nhìn ra thành phố',
    by: 'SeaportBostonHotel',
    licence: 'CC BY-SA 4.0',
    position: '45% 55%',
  },
  modernKitchen: {
    files: { 500: 'photo-f195256265-500.jpg', 960: 'photo-f195256265-960.jpg', 1280: 'photo-f195256265-1280.jpg' },
    width: 1280,
    height: 854,
    alt: 'Bếp tủ trắng hiện đại và bàn ăn bốn ghế',
    by: 'Shixart1985',
    licence: 'CC BY 2.0',
    position: '50% 55%',
  },
  brightSmallRoom: {
    files: { 500: 'photo-f196043410-500.jpg', 960: 'photo-f196043410-960.jpg' },
    width: 960,
    height: 1438,
    alt: 'Phòng ngủ nhỏ cửa sổ sáng, vali đặt cạnh giường',
    by: 'Shixart1985',
    licence: 'CC BY 2.0',
    position: '50% 55%',
  },
  serviceApartment: {
    files: { 500: 'photo-f56703210-500.jpg', 960: 'photo-f56703210-960.jpg', 1280: 'photo-f56703210-1280.jpg' },
    width: 1280,
    height: 853,
    alt: 'Căn hộ dịch vụ: sofa, bàn ăn, máy lạnh và ti vi',
    by: 'Arpitset',
    licence: 'CC BY-SA 4.0',
    position: '50% 55%',
  },
}

// Mỗi trang một cặp ảnh riêng (ảnh đầu trang và ảnh ở mục giới thiệu bên dưới), không ảnh nào lặp giữa các trang.
// Trang chủ: hero là khung ảnh đầu trang, moment là ảnh ở mục "Vì sao chọn DUCHOME".
const BY_PAGE = {
  '/': { hero: 'skylightBed', moment: 'plantStudio' },
  '/login': { hero: 'minimalBedroom', moment: 'glassLiving' },
  '/register': { hero: 'cityBedroom', moment: 'modernKitchen' },
  '/forgot-password': { hero: 'brightSmallRoom', moment: 'serviceApartment' },
  '/reset-password': { hero: 'brightSmallRoom', moment: 'serviceApartment' },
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

// Dòng ghi nguồn ảnh của trang (ở chân trang): tác giả và giấy phép của hai ảnh trang đó dùng
export function creditsFor(pathname) {
  const { hero, moment } = photosFor(pathname)
  const parts = [...new Set([hero, moment])].map((key) => `${PHOTOS[key].by} (${PHOTOS[key].licence})`)
  return `Ảnh: ${parts.join(', ')}, Wikimedia Commons`
}
