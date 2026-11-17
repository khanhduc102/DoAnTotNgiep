// Chuyển đổi giữa dữ liệu form RoomFields và API phòng (roomService)

// Dữ liệu form -> dữ liệu gửi API phòng (roomService)
export function toRoomPayload(values) {
  return {
    code: values.code,
    area: values.area,
    price: values.price,
    deposit: values.deposit,
    maxOccupants: values.maxOccupants,
    description: values.roomDescription ?? '',
    amenityIds: values.amenityIds ?? [],
    files: values.images?.files ?? [],
  }
}

// Tên trường lỗi của API phòng -> tên ô trên form
export const ROOM_ERROR_FIELDS = { description: 'roomDescription' }
export const ROOM_FIELD_NAMES = ['code', 'area', 'price', 'deposit', 'maxOccupants', 'roomDescription', 'amenityIds', 'images']

// Phòng lấy từ API -> giá trị ban đầu cho form (dùng khi sửa)
export function roomToFormValues(room) {
  return {
    code: room.code,
    area: room.area,
    price: room.price,
    deposit: room.deposit,
    maxOccupants: room.maxOccupants,
    roomDescription: room.description ?? '',
    amenityIds: room.amenities.map((amenity) => amenity.id),
    images: { existing: room.images, files: [] },
  }
}
