const express = require('express');
const reviewController = require('../controllers/ReviewController');
const { authenticate, authorize } = require('../middlewares/authMiddleware');
const { uploadReviewPhotos } = require('../middlewares/uploadMiddleware');
const { reviewLimiter } = require('../middlewares/rateLimit');

const router = express.Router();
// Người viết (người thuê hoặc chủ trọ) sửa, xóa bình luận của mình (UC-21); Service kiểm tra đúng người viết
const authors = [authenticate, authorize('TENANT', 'OWNER')];

router.put('/:id', authors, reviewLimiter, uploadReviewPhotos, (req, res) => reviewController.updateReview(req, res));
router.delete('/:id', authors, (req, res) => reviewController.deleteReview(req, res));

module.exports = router;
