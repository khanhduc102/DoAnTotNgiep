const authService = require('../services/AuthService');

// Nhận request đăng ký, đăng nhập, quên mật khẩu (sơ đồ lớp UC-01, UC-02, UC-17)
class AuthController {
  constructor(service) {
    this.authService = service;
  }

  // POST /api/auth/register
  async register(req, res) {
    const result = await this.authService.createUser(req.body);
    res.status(201).json({ message: 'Đăng ký thành công', data: result });
  }

  // POST /api/auth/login
  async login(req, res) {
    const result = await this.authService.login(req.body);
    res.json({ message: 'Đăng nhập thành công', data: result });
  }

  // POST /api/auth/forgot-password { email } - luôn 200 với cùng một thông báo
  async forgotPassword(req, res) {
    const message = await this.authService.requestPasswordReset(req.body);
    res.json({ message, data: { message } });
  }

  // POST /api/auth/reset-password { token, password }
  async resetPassword(req, res) {
    const message = await this.authService.resetPassword(req.body);
    res.json({ message, data: { message } });
  }

  // GET /api/auth/me - user đã được authenticate nạp từ DB
  getMe(req, res) {
    res.json({ data: req.user });
  }

  // GET /api/auth/admin-ping - route kiểm thử phân quyền, chỉ ADMIN gọi được
  adminPing(req, res) {
    res.json({ data: { message: 'pong', role: req.user.role } });
  }
}

module.exports = new AuthController(authService);
