const express = require('express');
const userController = require('../controllers/UserController');
const { authenticate, authorize } = require('../middlewares/authMiddleware');
const { uploadAvatar } = require('../middlewares/uploadMiddleware');

const router = express.Router();

// UC-10: cả ba vai trò đều xem và sửa được hồ sơ của mình
router.get('/me', authenticate, (req, res) => userController.getProfile(req, res));
router.put('/me', authenticate, uploadAvatar, (req, res) => userController.updateProfile(req, res));
// UC-10 (bổ sung): nhu cầu thuê, chỉ người thuê xem và sửa của chính mình
router.get('/me/preferences', authenticate, authorize('TENANT'), (req, res) => userController.getPreferences(req, res));
router.put('/me/preferences', authenticate, authorize('TENANT'), (req, res) => userController.updatePreferences(req, res));

module.exports = router;
