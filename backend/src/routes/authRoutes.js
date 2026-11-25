const express = require('express');
const authController = require('../controllers/AuthController');
const { authenticate, authorize } = require('../middlewares/authMiddleware');
const { loginLimiter, registerLimiter, forgotPasswordLimiter, changePasswordLimiter } = require('../middlewares/rateLimit');

const router = express.Router();

// Giới hạn số lần đăng ký theo IP, số lần đăng nhập sai theo IP + email (chống dò mật khẩu)
router.post('/register', registerLimiter, (req, res) => authController.register(req, res));
router.post('/login', loginLimiter, (req, res) => authController.login(req, res));
// UC-17: quên mật khẩu (công khai). Gửi thư bị giới hạn theo IP + email
router.post('/forgot-password', forgotPasswordLimiter, (req, res) => authController.forgotPassword(req, res));
router.post('/reset-password', (req, res) => authController.resetPassword(req, res));
router.get('/me', authenticate, (req, res) => authController.getMe(req, res));
// UC-22: đổi mật khẩu khi đã đăng nhập; giới hạn số lần nhập sai mật khẩu hiện tại theo tài khoản
router.post('/change-password', authenticate, changePasswordLimiter, (req, res) => authController.changePassword(req, res));
// Route kiểm thử phân quyền, cân nhắc gỡ trước khi bảo vệ
router.get('/admin-ping', authenticate, authorize('ADMIN'), (req, res) => authController.adminPing(req, res));

module.exports = router;
