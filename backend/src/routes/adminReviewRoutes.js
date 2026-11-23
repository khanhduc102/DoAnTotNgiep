const express = require('express');
const reviewController = require('../controllers/ReviewController');
const { authenticate, authorize } = require('../middlewares/authMiddleware');

const router = express.Router();

// Toàn bộ /api/admin/reviews chỉ dành cho ADMIN: kiểm duyệt bình luận, đánh giá phòng (UC-21)
router.use(authenticate, authorize('ADMIN'));

router.get('/', (req, res) => reviewController.listForModeration(req, res));
router.patch('/:id/status', (req, res) => reviewController.setStatus(req, res));

module.exports = router;
