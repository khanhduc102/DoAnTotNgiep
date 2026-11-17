const prisma = require('../config/prisma');

// Truy cập bảng amenities (tiện ích phòng: Wifi, Điều hòa...)
class AmenityRepository {
  constructor(prismaClient) {
    this.prisma = prismaClient;
  }

  findAll() {
    return this.prisma.amenity.findMany({ select: { id: true, name: true }, orderBy: { name: 'asc' } });
  }
}

module.exports = new AmenityRepository(prisma);
