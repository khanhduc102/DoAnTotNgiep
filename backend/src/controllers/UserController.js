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
}

module.exports = new UserController(userService);
