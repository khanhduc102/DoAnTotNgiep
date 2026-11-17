const express = require('express');
const userController = require('../controllers/UserController');
const { authenticate } = require('../middlewares/authMiddleware');
const { uploadAvatar } = require('../middlewares/uploadMiddleware');

const router = express.Router();

// UC-10: cả ba vai trò đều xem và sửa được hồ sơ của mình
router.get('/me', authenticate, (req, res) => userController.getProfile(req, res));
router.put('/me', authenticate, uploadAvatar, (req, res) => userController.updateProfile(req, res));

module.exports = router;
