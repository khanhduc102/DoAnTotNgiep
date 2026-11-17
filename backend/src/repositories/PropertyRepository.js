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
