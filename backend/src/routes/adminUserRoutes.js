const express = require('express');
const adminUserController = require('../controllers/AdminUserController');
const { authenticate, authorize } = require('../middlewares/authMiddleware');

const router = express.Router();

// Toàn bộ /api/admin/users chỉ dành cho ADMIN (UC-08)
router.use(authenticate, authorize('ADMIN'));

router.get('/', (req, res) => adminUserController.listUsers(req, res));
router.patch('/:id/lock', (req, res) => adminUserController.lockUser(req, res));
router.patch('/:id/unlock', (req, res) => adminUserController.unlockUser(req, res));

module.exports = router;
