const prisma = require('../config/prisma');
const { ROOM_INCLUDE } = require('../utils/roomView');

// Kết quả tìm kiếm: tin đã duyệt kèm phòng (ảnh bìa, tiện ích) và địa chỉ nhà trọ, không có thông tin chủ trọ
const SEARCH_INCLUDE = {
  room: {
    include: {
      images: { orderBy: { sortOrder: 'asc' }, take: 1 },
      amenities: { include: { amenity: true } },
      property: { select: { id: true, name: true, address: true, ward: true, district: true, province: true } },
    },
  },
};

const SEARCH_ORDER = {
  newest: [{ publishedAt: 'desc' }, { id: 'desc' }],
  price_asc: [{ room: { price: 'asc' } }, { id: 'asc' }],
  price_desc: [{ room: { price: 'desc' } }, { id: 'desc' }],
};

// Điều kiện tìm kiếm (UC-11): tin APPROVED của phòng AVAILABLE thuộc chủ trọ chưa bị khóa (UC-08),
// cộng các tiêu chí người dùng nhập.
// Mỗi phòng có tối đa một tin đang hoạt động nên mỗi tin tìm được tương ứng đúng một phòng.
// Khu vực khớp đúng tên (người tìm chọn từ danh sách GET /rooms/locations, nên số phòng ở danh sách
// bằng số kết quả). Cột dùng collation utf8mb4_unicode_ci nên vẫn không phân biệt hoa thường, dấu
// (trừ chữ Đ). Prisma tự tham số hóa mọi giá trị, không ghép chuỗi SQL.
function searchWhere(filter) {
  const room = { status: 'AVAILABLE' };
  const range = (min, max) => ({ ...(min !== undefined && { gte: min }), ...(max !== undefined && { lte: max }) });
  if (filter.minPrice !== undefined || filter.maxPrice !== undefined) room.price = range(filter.minPrice, filter.maxPrice);
  if (filter.minArea !== undefined || filter.maxArea !== undefined) room.area = range(filter.minArea, filter.maxArea);
  if (filter.minOccupants !== undefined) room.maxOccupants = { gte: filter.minOccupants };

  const property = { owner: { status: 'ACTIVE' } };
  for (const field of ['province', 'district', 'ward']) {
    if (filter[field]) property[field] = filter[field];
  }
  room.property = property;

  // Phải có đủ mọi tiện ích đã chọn
  if (filter.amenityIds.length > 0) {
    room.AND = filter.amenityIds.map((amenityId) => ({ amenities: { some: { amenityId } } }));
  }
  return { status: 'APPROVED', room };
}

// UC-12: chi tiết phòng gồm ảnh, tiện ích, nhà trọ (kèm phí dịch vụ), liên hệ chủ trọ (không có email;
// có lời giới thiệu và giờ nhận liên hệ của chủ trọ)
// và tin đã duyệt mới nhất của phòng
const DETAIL_INCLUDE = {
  ...ROOM_INCLUDE,
  property: {
    include: {
      serviceFees: { orderBy: { id: 'asc' } },
      owner: { select: { fullName: true, phone: true, avatar: true, status: true, bio: true, contactHours: true } },
    },
  },
  posts: { where: { status: 'APPROVED' }, orderBy: { publishedAt: 'desc' }, take: 1 },
};

// Truy cập bảng rooms cùng room_images, room_amenities (UC-11, UC-12, UC-15, UC-16)
class RoomRepository {
  constructor(prismaClient) {
    this.prisma = prismaClient;
  }

  // Phòng kèm ảnh, tiện ích và nhà trọ (để kiểm tra chủ sở hữu)
  findById(id) {
    return this.prisma.room.findUnique({ where: { id }, include: { ...ROOM_INCLUDE, property: true } });
  }

  // UC-12: một truy vấn lấy đủ ảnh, tiện ích, nhà trọ, chủ trọ, tin đã duyệt
  // (gộp findImages/findAmenities của sơ đồ lớp vào include)
  findDetail(id) {
    return this.prisma.room.findUnique({ where: { id }, include: DETAIL_INCLUDE });
  }

  // UC-12: tăng lượt xem của tin, trả về số lượt mới
  incrementViewCount(postId) {
    return this.prisma.post.update({
      where: { id: postId },
      data: { viewCount: { increment: 1 } },
      select: { viewCount: true },
    });
  }

  findByCode(propertyId, code) {
    return this.prisma.room.findUnique({ where: { propertyId_code: { propertyId, code } } });
  }

  // Trong danh sách id tiện ích, trả về các id có thật
  async findAmenityIds(ids) {
    if (ids.length === 0) return [];
    const amenities = await this.prisma.amenity.findMany({ where: { id: { in: ids } }, select: { id: true } });
    return amenities.map((amenity) => amenity.id);
  }

  // Tạo phòng cùng ảnh và tiện ích trong một lệnh
  create({ amenityIds, ...room }, imageUrls) {
    return this.prisma.room.create({
      data: {
        ...room,
        images: { create: imageUrls.map((url, index) => ({ url, sortOrder: index })) },
        amenities: { create: amenityIds.map((amenityId) => ({ amenityId })) },
      },
      include: ROOM_INCLUDE,
    });
  }

  // Sửa phòng trong một transaction: xóa ảnh cũ được chọn, thêm ảnh mới, thay danh sách tiện ích,
  // và (nếu nội dung hiển thị đổi) đưa các tin đã duyệt của phòng về chờ duyệt
  updateWithRelations(id, { fields, amenityIds, removeImageIds, newImageUrls, resetApprovedPosts }) {
    return this.prisma.$transaction(async (tx) => {
      if (removeImageIds.length > 0) {
        await tx.roomImage.deleteMany({ where: { roomId: id, id: { in: removeImageIds } } });
      }
      if (newImageUrls.length > 0) {
        const last = await tx.roomImage.aggregate({ where: { roomId: id }, _max: { sortOrder: true } });
        const start = (last._max.sortOrder ?? -1) + 1;
        await tx.roomImage.createMany({
          data: newImageUrls.map((url, index) => ({ roomId: id, url, sortOrder: start + index })),
        });
      }
      await tx.roomAmenity.deleteMany({ where: { roomId: id } });
      if (amenityIds.length > 0) {
        await tx.roomAmenity.createMany({ data: amenityIds.map((amenityId) => ({ roomId: id, amenityId })) });
      }
      if (resetApprovedPosts) {
        await tx.post.updateMany({
          where: { roomId: id, status: 'APPROVED' },
          data: { status: 'PENDING', reviewedById: null, rejectReason: null, publishedAt: null },
        });
      }
      return tx.room.update({ where: { id }, data: fields, include: ROOM_INCLUDE });
    });
  }

  updateStatus(id, status) {
    return this.prisma.room.update({ where: { id }, data: { status }, include: ROOM_INCLUDE });
  }

  countActiveContracts(roomId) {
    return this.prisma.contract.count({ where: { roomId, status: 'ACTIVE' } });
  }

  // Phòng đã từng có hợp đồng hoặc yêu cầu thuê (khóa ngoại không cho xóa, cần giữ lịch sử)
  async hasHistory(roomId) {
    const [contracts, requests] = await Promise.all([
      this.prisma.contract.count({ where: { roomId } }),
      this.prisma.rentalRequest.count({ where: { roomId } }),
    ]);
    return contracts + requests > 0;
  }

  // Ảnh thực tế trong bình luận của phòng (để xóa file khi xóa phòng)
  async findReviewImageUrls(roomId) {
    const images = await this.prisma.roomReviewImage.findMany({ where: { review: { roomId } }, select: { url: true } });
    return images.map((image) => image.url);
  }

  // Xóa phòng cùng các tin đăng và bình luận của phòng (trả lời trước, bình luận gốc sau);
  // ảnh phòng, tiện ích, ảnh bình luận tự xóa theo (onDelete: Cascade)
  deleteWithPosts(id) {
    return this.prisma.$transaction([
      this.prisma.post.deleteMany({ where: { roomId: id } }),
      this.prisma.roomReview.deleteMany({ where: { roomId: id, parentId: { not: null } } }),
      this.prisma.roomReview.deleteMany({ where: { roomId: id } }),
      this.prisma.room.delete({ where: { id } }),
    ]);
  }

  // UC-21: điểm sao trung bình và số đánh giá của các phòng (thẻ phòng ở trang tìm kiếm)
  ratingSummaryByRooms(roomIds) {
    return this.prisma.roomReview.groupBy({
      by: ['roomId'],
      where: { roomId: { in: roomIds }, parentId: null, status: 'VISIBLE', rating: { not: null } },
      _avg: { rating: true },
      _count: { rating: true },
    });
  }

  // UC-11: tìm phòng còn trống có tin đã duyệt. sort: newest | price_asc | price_desc
  findByFilter(filter, { sort, skip, take }) {
    return this.prisma.post.findMany({
      where: searchWhere(filter),
      orderBy: SEARCH_ORDER[sort],
      skip,
      take,
      include: SEARCH_INCLUDE,
    });
  }

  countByFilter(filter) {
    return this.prisma.post.count({ where: searchWhere(filter) });
  }

  // UC-20: mọi phòng của chủ trọ kèm ảnh bìa, nhà trọ, tin đăng mới nhất và hợp đồng đang hiệu lực
  findByOwnerWithOccupancy(ownerId) {
    return this.prisma.room.findMany({
      where: { property: { ownerId } },
      orderBy: [{ propertyId: 'desc' }, { code: 'asc' }],
      include: {
        images: { orderBy: { sortOrder: 'asc' }, take: 1 },
        property: { select: { id: true, name: true, address: true, ward: true, district: true, province: true } },
        posts: {
          orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
          take: 1,
          select: { id: true, title: true, status: true, rejectReason: true, publishedAt: true },
        },
        contracts: {
          where: { status: 'ACTIVE' },
          orderBy: { startDate: 'desc' },
          take: 1,
          select: { id: true, code: true, startDate: true, endDate: true, tenant: { select: { fullName: true, phone: true } } },
        },
      },
    });
  }

  // Khu vực đang có phòng tìm được (cùng điều kiện cố định của tìm kiếm): mỗi nhà trọ kèm số phòng
  // còn trống có tin đã duyệt. Dùng cho ô chọn tỉnh/phường ở bộ lọc tìm phòng.
  findSearchLocations() {
    const searchable = { status: 'AVAILABLE', posts: { some: { status: 'APPROVED' } } };
    return this.prisma.property.findMany({
      where: { owner: { status: 'ACTIVE' }, rooms: { some: searchable } },
      select: { province: true, ward: true, _count: { select: { rooms: { where: searchable } } } },
    });
  }
}

module.exports = new RoomRepository(prisma);
