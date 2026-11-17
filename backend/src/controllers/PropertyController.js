const propertyService = require('../services/PropertyService');

// Nhận request nhà trọ của người cho thuê
class PropertyController {
  constructor(service) {
    this.propertyService = service;
  }

  // POST /api/properties
  async createProperty(req, res) {
    const property = await this.propertyService.createProperty(req.user.id, req.body);
    res.status(201).json({ message: 'Tạo nhà trọ thành công', data: property });
  }

  // GET /api/properties
  async listMyProperties(req, res) {
    const properties = await this.propertyService.listByOwner(req.user.id);
    res.json({ data: properties });
  }
}

module.exports = new PropertyController(propertyService);
