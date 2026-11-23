// Điểm sao kiểu Việt Nam: 4.5 -> "4,5"
export const formatStars = (value) => String(value ?? 0).replace('.', ',')

// Nhãn cạnh tên người viết bình luận (badge do server tính: RENTER / OWNER / MEMBER)
export const AUTHOR_BADGES = {
  RENTER: { label: 'Đã thuê phòng này', tone: 'success' },
  OWNER: { label: 'Chủ trọ', tone: 'info' },
}
