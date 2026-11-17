const userService = require('../services/UserService');

// Admin quản lý tài khoản (sơ đồ lớp UC-08; tách khỏi UserController hồ sơ cá nhân như AdminPostController)
class AdminUserController {
  constructor(service) {
    this.userService = service;
  }

  // GET /api/admin/users?role=&status=&q=&page=&limit=
  async listUsers(req, res) {
    const result = await this.userService.listUsers(req.query);
    res.json({ data: result });
  }

  // PATCH /api/admin/users/:id/lock
  async lockUser(req, res) {
    const user = await this.userService.lock(req.params.id, req.user.id);
    res.json({ message: 'Đã khóa tài khoản', data: user });
  }

  // PATCH /api/admin/users/:id/unlock
  async unlockUser(req, res) {
    const user = await this.userService.unlock(req.params.id);
    res.json({ message: 'Đã mở khóa tài khoản', data: user });
  }
}

module.exports = new AdminUserController(userService);
