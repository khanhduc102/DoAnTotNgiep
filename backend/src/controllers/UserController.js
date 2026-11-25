const userService = require('../services/UserService');

// Nhận request hồ sơ cá nhân (sơ đồ lớp UC-10)
class UserController {
  constructor(service) {
    this.userService = service;
  }

  // GET /api/users/me
  async getProfile(req, res) {
    const user = await this.userService.getProfile(req.user.id);
    res.json({ data: user });
  }

  // PUT /api/users/me - JSON hoặc multipart (fullName, phone, file avatar)
  async updateProfile(req, res) {
    const user = await this.userService.updateProfile(req.user.id, { ...req.body }, req.file);
    res.json({ message: 'Cập nhật hồ sơ thành công', data: user });
  }

  // GET /api/users/me/preferences - nhu cầu thuê (chỉ người thuê)
  async getPreferences(req, res) {
    const preferences = await this.userService.getPreferences(req.user.id);
    res.json({ data: preferences });
  }

  // PUT /api/users/me/preferences - JSON
  async updatePreferences(req, res) {
    const preferences = await this.userService.updatePreferences(req.user.id, req.body);
    res.json({ message: 'Đã lưu nhu cầu thuê', data: preferences });
  }
}

module.exports = new UserController(userService);
