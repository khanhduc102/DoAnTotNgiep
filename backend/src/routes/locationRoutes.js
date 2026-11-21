const express = require('express');
const locationController = require('../controllers/LocationController');

const router = express.Router();

// Công khai: danh mục tỉnh/thành và phường/xã (sau sáp nhập 01/07/2025) cho ô chọn địa chỉ nhà trọ
router.get('/provinces', (req, res) => locationController.listProvinces(req, res));
router.get('/provinces/:id/wards', (req, res) => locationController.listWards(req, res));

module.exports = router;
