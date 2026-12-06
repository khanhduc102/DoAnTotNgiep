const express = require('express');
const roomAssistantController = require('../controllers/RoomAssistantController');
const { optionalAuthenticate } = require('../middlewares/authMiddleware');
const { assistantLimiter } = require('../middlewares/rateLimit');

const router = express.Router();

// UC-23: trợ lý tìm phòng - công khai, giới hạn số lần hỏi theo IP (mỗi lần hỏi là một lần gọi Claude API, có tính phí)
router.post('/room-search', optionalAuthenticate, assistantLimiter, (req, res) => roomAssistantController.searchByMessage(req, res));

module.exports = router;
