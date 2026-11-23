const prisma = require('../config/prisma');

// Người viết: chỉ tên, ảnh đại diện, vai trò (không lộ email, số điện thoại)
const AUTHOR_SELECT = { id: true, fullName: true, avatar: true, role: true };
const IMAGES = { orderBy: { sortOrder: 'asc' }, select: { id: true, url: true, sortOrder: true } };

// Bình luận gốc kèm người viết, ảnh và các câu trả lời đang hiện (cũ trước, mới sau)
const THREAD_INCLUDE = {
  user: { select: AUTHOR_SELECT },
  images: IMAGES,
  replies: {
    where: { status: 'VISIBLE' },
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    include: { user: { select: AUTHOR_SELECT } },
  },
};

// Bình luận gốc đang hiện của một phòng
const visibleTopLevel = (roomId) => ({ roomId, parentId: null, status: 'VISIBLE' });

// Truy cập bảng room_reviews, room_review_images (UC-21 Bình luận và đánh giá phòng)
class ReviewRepository {
  constructor(prismaClient) {
    this.prisma = prismaClient;
  }

  // Phòng đang hiển thị công khai (có tin đã duyệt, chủ trọ không bị khóa) - giống điều kiện xem chi tiết phòng (UC-12)
  findVisibleRoom(roomId) {
    return this.prisma.room.findFirst({
      where: { id: roomId, posts: { some: { status: 'APPROVED' } }, property: { owner: { status: 'ACTIVE' } } },
      select: { id: true, code: true, property: { select: { ownerId: true } } },
    });
  }

  findById(id) {
    return this.prisma.roomReview.findUnique({ where: { id }, include: { images: IMAGES } });
  }

  findThreadById(id) {
    return this.prisma.roomReview.findUnique({ where: { id }, include: THREAD_INCLUDE });
  }

  // Trang bình luận gốc đang hiện của phòng, mới nhất trước
  findThreads(roomId, { skip, take }) {
    return this.prisma.roomReview.findMany({
      where: visibleTopLevel(roomId),
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip,
      take,
      include: THREAD_INCLUDE,
    });
  }

  countThreads(roomId) {
    return this.prisma.roomReview.count({ where: visibleTopLevel(roomId) });
  }

  // Số đánh giá theo từng mức sao (bình luận gốc đang hiện có chấm sao)
  countByRating(roomId) {
    return this.prisma.roomReview.groupBy({
      by: ['rating'],
      where: { ...visibleTopLevel(roomId), rating: { not: null } },
      _count: { _all: true },
    });
  }

  // id những người đang hoặc đã thuê phòng (có hợp đồng với phòng, mọi trạng thái)
  async findRenterIds(roomId) {
    const contracts = await this.prisma.contract.findMany({ where: { roomId }, select: { tenantId: true }, distinct: ['tenantId'] });
    return contracts.map((contract) => contract.tenantId);
  }

  async isRenter(roomId, userId) {
    return (await this.prisma.contract.count({ where: { roomId, tenantId: userId } })) > 0;
  }

  // id đánh giá chấm sao (bình luận gốc) của người dùng ở phòng này, chưa có thì null
  async findRatedReviewId(roomId, userId) {
    const review = await this.prisma.roomReview.findFirst({
      where: { roomId, userId, parentId: null, rating: { not: null } },
      select: { id: true },
    });
    return review?.id ?? null;
  }

  // Người dùng đã có đánh giá chấm sao cho phòng chưa (mỗi người một đánh giá mỗi phòng); bỏ qua bình luận exceptId
  async hasRatedReview(roomId, userId, exceptId = null) {
    const count = await this.prisma.roomReview.count({
      where: { roomId, userId, parentId: null, rating: { not: null }, ...(exceptId && { id: { not: exceptId } }) },
    });
    return count > 0;
  }

  create({ roomId, userId, parentId, rating, content }, imageUrls) {
    return this.prisma.roomReview.create({
      data: {
        roomId,
        userId,
        parentId,
        rating,
        content,
        images: { create: imageUrls.map((url, sortOrder) => ({ url, sortOrder })) },
      },
      include: THREAD_INCLUDE,
    });
  }

  // Sửa nội dung, số sao; xóa các ảnh chọn bỏ và thêm ảnh mới (nối tiếp thứ tự) trong một transaction
  update(id, { content, rating }, { removeImageIds, newImageUrls, nextSortOrder }) {
    return this.prisma.$transaction(async (tx) => {
      if (removeImageIds.length > 0) {
        await tx.roomReviewImage.deleteMany({ where: { reviewId: id, id: { in: removeImageIds } } });
      }
      return tx.roomReview.update({
        where: { id },
        data: {
          content,
          rating,
          images: { create: newImageUrls.map((url, index) => ({ url, sortOrder: nextSortOrder + index })) },
        },
        include: THREAD_INCLUDE,
      });
    });
  }

  // Xóa bình luận; câu trả lời và ảnh tự xóa theo (onDelete: Cascade)
  delete(id) {
    return this.prisma.roomReview.delete({ where: { id } });
  }

  updateStatus(id, status) {
    return this.prisma.roomReview.update({ where: { id }, data: { status }, include: THREAD_INCLUDE });
  }

  // Admin: mọi bình luận (gốc và trả lời), mới nhất trước, kèm phòng để mở trang chi tiết
  findForModeration(where, { skip, take }) {
    return this.prisma.roomReview.findMany({
      where,
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      skip,
      take,
      include: {
        user: { select: { ...AUTHOR_SELECT, email: true } },
        images: IMAGES,
        room: { select: { id: true, code: true, property: { select: { name: true } } } },
        parent: { select: { id: true, content: true } },
      },
    });
  }

  countForModeration(where) {
    return this.prisma.roomReview.count({ where });
  }
}

module.exports = new ReviewRepository(prisma);
