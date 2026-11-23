const express = require('express');
const roomController = require('../controllers/RoomController');
const reviewController = require('../controllers/ReviewController');
const { authenticate, authorize, optionalAuthenticate } = require('../middlewares/authMiddleware');
const { uploadRoomImages, uploadReviewPhotos } = require('../middlewares/uploadMiddleware');
const { reviewLimiter } = require('../middlewares/rateLimit');

const router = express.Router();
const ownerOnly = [authenticate, authorize('OWNER')];

// UC-11, UC-12: tìm phòng, xem chi tiết phòng - công khai không cần đăng nhập
router.get('/', (req, res) => roomController.search(req, res));
// Khu vực đang có phòng cho ô chọn tỉnh/phường ở bộ lọc (đặt trước /:id)
router.get('/locations', (req, res) => roomController.listLocations(req, res));
// UC-20: phòng của tôi (chủ trọ) - trạng thái trống/đã thuê, tin đăng, người thuê (đặt trước /:id)
router.get('/mine', ownerOnly, (req, res) => roomController.listMyRooms(req, res));
router.get('/:id', (req, res) => roomController.getDetail(req, res));
// UC-21: bình luận, đánh giá phòng - ai cũng xem được; người thuê bình luận / đánh giá, chủ của phòng trả lời
// Đăng nhập không bắt buộc: có token thì trả thêm quyền của người đang xem (đã thuê, chủ phòng, đã chấm sao)
router.get('/:id/reviews', optionalAuthenticate, (req, res) => reviewController.listForRoom(req, res));
router.post('/:id/reviews', authenticate, authorize('TENANT', 'OWNER'), reviewLimiter, uploadReviewPhotos, (req, res) =>
  reviewController.createReview(req, res),
);
router.post('/', ownerOnly, uploadRoomImages, (req, res) => roomController.createRoom(req, res));
router.put('/:id', ownerOnly, uploadRoomImages, (req, res) => roomController.updateRoom(req, res));
router.patch('/:id/status', ownerOnly, (req, res) => roomController.updateStatus(req, res));
router.delete('/:id', ownerOnly, (req, res) => roomController.deleteRoom(req, res));

module.exports = router;
