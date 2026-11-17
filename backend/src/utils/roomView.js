// Phòng lấy từ Prisma luôn kèm ảnh (theo thứ tự) và tiện ích (qua bảng nối room_amenities)
const ROOM_INCLUDE = {
  images: { orderBy: { sortOrder: 'asc' } },
  amenities: { include: { amenity: true } },
};

// Chuyển phòng lấy theo ROOM_INCLUDE thành dạng trả về client
function toRoomView(room) {
  if (!room) return room;
  const { amenities, ...rest } = room;
  return {
    ...rest,
    images: (room.images || []).map(({ id, url, sortOrder }) => ({ id, url, sortOrder })),
    amenities: (amenities || []).map(({ amenity }) => ({ id: amenity.id, name: amenity.name })),
  };
}

module.exports = { ROOM_INCLUDE, toRoomView };
