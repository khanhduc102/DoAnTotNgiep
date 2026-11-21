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

  // PUT /api/properties/:id (UC-19)
  async updateProperty(req, res) {
    const { property, resubmittedPosts } = await this.propertyService.updateProperty(req.params.id, req.user.id, req.body);
    const message =
      resubmittedPosts > 0
        ? `Đã lưu nhà trọ. Địa chỉ thay đổi nên ${resubmittedPosts} tin đăng đã chuyển về chờ duyệt`
        : 'Đã lưu nhà trọ';
    res.json({ message, data: { ...property, resubmittedPosts } });
  }

  // GET /api/properties
  async listMyProperties(req, res) {
    const properties = await this.propertyService.listByOwner(req.user.id);
    res.json({ data: properties });
  }
}

module.exports = new PropertyController(propertyService);
