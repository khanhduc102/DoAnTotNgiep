const express = require('express');
const statisticsController = require('../controllers/StatisticsController');
const { authenticate, authorize } = require('../middlewares/authMiddleware');

const router = express.Router();

// UC-09 (chủ trọ): báo cáo kinh doanh của nhà trọ mình
router.get('/owner', authenticate, authorize('OWNER'), (req, res) => statisticsController.getReport(req, res));

// UC-09 (Admin): số liệu toàn hệ thống
router.get('/admin', authenticate, authorize('ADMIN'), (req, res) => statisticsController.getAdminReport(req, res));

module.exports = router;
