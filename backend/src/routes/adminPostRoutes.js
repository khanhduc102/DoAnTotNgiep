const express = require('express');
const adminPostController = require('../controllers/AdminPostController');
const { authenticate, authorize } = require('../middlewares/authMiddleware');

const router = express.Router();

// Toàn bộ /api/admin/posts chỉ dành cho ADMIN
router.use(authenticate, authorize('ADMIN'));

router.get('/', (req, res) => adminPostController.listPending(req, res));
router.get('/:id', (req, res) => adminPostController.getPostDetail(req, res));
router.patch('/:id/approve', (req, res) => adminPostController.approvePost(req, res));
router.patch('/:id/reject', (req, res) => adminPostController.rejectPost(req, res));

module.exports = router;
