const express = require('express');
const postController = require('../controllers/PostController');
const { authenticate, authorize } = require('../middlewares/authMiddleware');

const router = express.Router();
const ownerOnly = [authenticate, authorize('OWNER')];

// Các route của chủ trọ; route công khai (tìm kiếm) và của Admin (kiểm duyệt) thêm ở task sau
router.post('/', ownerOnly, (req, res) => postController.createPost(req, res));
router.get('/mine', ownerOnly, (req, res) => postController.listMyPosts(req, res));
router.put('/:id', ownerOnly, (req, res) => postController.updatePost(req, res));
router.delete('/:id', ownerOnly, (req, res) => postController.deletePost(req, res));

module.exports = router;
