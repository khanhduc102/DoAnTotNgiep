const express = require('express');
const rentalRequestController = require('../controllers/RentalRequestController');
const { authenticate, authorize } = require('../middlewares/authMiddleware');

const router = express.Router();
const tenantOnly = [authenticate, authorize('TENANT')];
const ownerOnly = [authenticate, authorize('OWNER')];

// UC-03, UC-13: người thuê gửi, theo dõi, hủy yêu cầu
router.post('/', tenantOnly, (req, res) => rentalRequestController.createRequest(req, res));
router.get('/mine', tenantOnly, (req, res) => rentalRequestController.getMyRequests(req, res));
router.delete('/:id', tenantOnly, (req, res) => rentalRequestController.cancelRequest(req, res));
// Chủ trọ xem yêu cầu gửi đến phòng của mình; UC-04: duyệt (tự tạo hợp đồng) hoặc từ chối
router.get('/received', ownerOnly, (req, res) => rentalRequestController.getReceivedRequests(req, res));
router.patch('/:id/approve', ownerOnly, (req, res) => rentalRequestController.approveRequest(req, res));
router.patch('/:id/reject', ownerOnly, (req, res) => rentalRequestController.rejectRequest(req, res));

module.exports = router;
