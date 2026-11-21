const prisma = require('../config/prisma');
const { ROOM_INCLUDE } = require('../utils/roomView');

// Truy cập bảng properties (nhà trọ) và service_fees (phí dịch vụ)
class PropertyRepository {
  constructor(prismaClient) {
    this.prisma = prismaClient;
  }

  // Tạo nhà trọ cùng các phí dịch vụ trong một lệnh
  create(ownerId, data, serviceFees) {
    return this.prisma.property.create({
      data: { ...data, ownerId, serviceFees: { create: serviceFees } },
      include: { serviceFees: true },
    });
  }

  findById(id) {
    return this.prisma.property.findUnique({ where: { id } });
  }

  // UC-19: số hợp đồng đang hiệu lực của các phòng trong nhà trọ
  countActiveContracts(propertyId) {
    return this.prisma.contract.count({ where: { status: 'ACTIVE', room: { propertyId } } });
  }

  // UC-19: sửa nhà trọ trong MỘT transaction: thông tin chung, thay toàn bộ phí dịch vụ,
  // và (khi đổi địa chỉ) đưa tin đã duyệt của mọi phòng trong nhà trọ về chờ duyệt.
  // Trả về { property, resubmittedPosts } (số tin phải duyệt lại).
  update(id, data, serviceFees, { resetApprovedPosts }) {
    return this.prisma.$transaction(async (tx) => {
      await tx.serviceFee.deleteMany({ where: { propertyId: id } });
      const property = await tx.property.update({
        where: { id },
        data: { ...data, serviceFees: { create: serviceFees } },
        include: { serviceFees: { orderBy: { id: 'asc' } } },
      });
      let resubmittedPosts = 0;
      if (resetApprovedPosts) {
        const { count } = await tx.post.updateMany({
          where: { status: 'APPROVED', room: { propertyId: id } },
          data: { status: 'PENDING', reviewedById: null, rejectReason: null, publishedAt: null },
        });
        resubmittedPosts = count;
      }
      return { property, resubmittedPosts };
    });
  }

  // Nhà trọ của chủ trọ, kèm phí dịch vụ và các phòng
  findByOwner(ownerId) {
    return this.prisma.property.findMany({
      where: { ownerId },
      orderBy: { createdAt: 'desc' },
      include: {
        serviceFees: { orderBy: { id: 'asc' } },
        rooms: { orderBy: { code: 'asc' }, include: ROOM_INCLUDE },
      },
    });
  }
}

module.exports = new PropertyRepository(prisma);
