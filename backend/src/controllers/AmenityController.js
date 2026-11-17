const amenityService = require('../services/AmenityService');

class AmenityController {
  constructor(service) {
    this.amenityService = service;
  }

  // GET /api/amenities
  async listAmenities(req, res) {
    const amenities = await this.amenityService.listAll();
    res.json({ data: amenities });
  }
}

module.exports = new AmenityController(amenityService);
