const amenityRepository = require('../repositories/AmenityRepository');

// Danh sách tiện ích để chọn khi đăng tin (UC-15) và lọc khi tìm phòng (UC-11)
class AmenityService {
  constructor(amenityRepo) {
    this.amenityRepository = amenityRepo;
  }

  listAll() {
    return this.amenityRepository.findAll();
  }
}

module.exports = new AmenityService(amenityRepository);
