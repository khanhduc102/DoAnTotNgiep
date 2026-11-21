const locationService = require('../services/LocationService');

// Nhận request danh mục địa giới hành chính (công khai)
class LocationController {
  constructor(service) {
    this.locationService = service;
  }

  // GET /api/locations/provinces
  async listProvinces(req, res) {
    res.json({ data: this.locationService.listProvinces() });
  }

  // GET /api/locations/provinces/:id/wards (id = mã tỉnh)
  async listWards(req, res) {
    res.json({ data: this.locationService.listWards(req.params.id) });
  }
}

module.exports = new LocationController(locationService);
