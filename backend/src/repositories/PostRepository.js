const prisma = require('../config/prisma');
const { ROOM_INCLUDE } = require('../utils/roomView');

const PROPERTY_SUMMARY = { id: true, name: true, address: true, ward: true, district: true, province: true };

// Tin đăng trả về kèm phòng, ảnh đầu tiên và nhà trọ
const POST_INCLUDE = {
  room: {
    include: {
      images: { orderBy: { sortOrder: 'asc' }, take: 1 },
      property: { select: PROPERTY_SUMMARY },
    },
  },
};

// Hàng đợi kiểm duyệt (UC-07): như POST_INCLUDE, thêm chủ trọ
const REVIEW_LIST_INCLUDE = {
  room: {
    include: {
      images: { orderBy: { sortOrder: 'asc' }, take: 1 },
      property: {
        select: { ...PROPERTY_SUMMARY, owner: { select: { id: true, fullName: true, email: true } } },
      },
    },
  },
};

// Chi tiết kiểm duyệt: mọi ảnh, tiện ích, nhà trọ kèm phí dịch vụ, chủ trọ (không lấy mật khẩu), người duyệt
const REVIEW_DETAIL_INCLUDE = {
  reviewedBy: { select: { id: true, fullName: true } },
  room: {
    include: {
      ...ROOM_INCLUDE,
      property: {
        include: {
          serviceFees: { orderBy: { id: 'asc' } },
          owner: { select: { id: true, fullName: true, email: true, phone: true, avatar: true } },
        },
      },
    },
  },
};

const ACTIVE_STATUSES = ['PENDING', 'APPROVED'];

// Điều kiện "tin của chủ trọ": phòng của tin thuộc nhà trọ có ownerId này
const ownedBy = (ownerId, status) => ({ room: { property: { ownerId } }, ...(status && { status }) });

// Truy cập bảng posts (sơ đồ lớp UC-15, UC-16)
class PostRepository {
  constructor(prismaClient) {
    this.prisma = prismaClient;
  }

  // Phòng kèm nhà trọ, để kiểm tra chủ sở hữu trước khi đăng tin
  findRoomById(roomId) {
    return this.prisma.room.findUnique({ where: { id: roomId }, include: { property: true } });
  }

  create(data) {
    return this.prisma.post.create({ data, include: POST_INCLUDE });
  }

  // Tin của chủ trọ, mới nhất lên đầu, có phân trang
  findByOwner(ownerId, { status, skip, take }) {
    return this.prisma.post.findMany({
      where: ownedBy(ownerId, status),
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip,
      take,
      include: POST_INCLUDE,
    });
  }

  countByOwner(ownerId, status) {
    return this.prisma.post.count({ where: ownedBy(ownerId, status) });
  }

  // Tin kèm phòng và nhà trọ, để kiểm tra chủ sở hữu
  findById(id) {
    return this.prisma.post.findUnique({ where: { id }, include: { room: { include: { property: true } } } });
  }

  // Tin đang chờ duyệt hoặc đang hiển thị của phòng (trừ tin excludeId)
  findActiveByRoom(roomId, excludeId = null) {
    return this.prisma.post.findFirst({
      where: { roomId, status: { in: ACTIVE_STATUSES }, ...(excludeId && { id: { not: excludeId } }) },
    });
  }

  update(id, data) {
    return this.prisma.post.update({ where: { id }, data, include: POST_INCLUDE });
  }

  delete(id) {
    return this.prisma.post.delete({ where: { id } });
  }

  // UC-07: hàng đợi kiểm duyệt. Chờ duyệt: tin cũ nhất lên đầu; trạng thái khác: mới cập nhật lên đầu.
  // status bỏ trống = mọi trạng thái
  findForReview({ status, skip, take }) {
    const orderBy =
      status === 'PENDING' ? [{ createdAt: 'asc' }, { id: 'asc' }] : [{ updatedAt: 'desc' }, { id: 'desc' }];
    return this.prisma.post.findMany({
      where: status ? { status } : {},
      orderBy,
      skip,
      take,
      include: REVIEW_LIST_INCLUDE,
    });
  }

  countForReview(status) {
    return this.prisma.post.count({ where: status ? { status } : {} });
  }

  findReviewDetail(id) {
    return this.prisma.post.findUnique({ where: { id }, include: REVIEW_DETAIL_INCLUDE });
  }

  // Cập nhật chỉ khi tin vẫn đang chờ duyệt, trong một câu UPDATE ... WHERE status = 'PENDING'.
  // Hai Admin bấm cùng lúc thì chỉ một người khớp điều kiện. Trả về số tin đã cập nhật (0 hoặc 1).
  async updateStatusIfPending(id, data) {
    const { count } = await this.prisma.post.updateMany({ where: { id, status: 'PENDING' }, data });
    return count;
  }
}

module.exports = new PostRepository(prisma);
