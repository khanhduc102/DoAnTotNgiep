const express = require('express');
const amenityController = require('../controllers/AmenityController');

const router = express.Router();

// Công khai: dùng cho form đăng tin (UC-15) và bộ lọc tìm phòng khi chưa đăng nhập (UC-11)
router.get('/', (req, res) => amenityController.listAmenities(req, res));

module.exports = router;
