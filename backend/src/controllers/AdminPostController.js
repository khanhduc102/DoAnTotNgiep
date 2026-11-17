const postService = require('../services/PostService');

// Admin kiểm duyệt tin đăng (sơ đồ lớp UC-07)
class AdminPostController {
  constructor(service) {
    this.postService = service;
  }

  // GET /api/admin/posts?status=&page=&limit=
  async listPending(req, res) {
    const result = await this.postService.listForReview(req.query);
    res.json({ data: result });
  }

  // GET /api/admin/posts/:id
  async getPostDetail(req, res) {
    const post = await this.postService.getReviewDetail(req.params.id);
    res.json({ data: post });
  }

  // PATCH /api/admin/posts/:id/approve
  async approvePost(req, res) {
    const post = await this.postService.approvePost(req.params.id, req.user.id);
    res.json({ message: 'Đã duyệt tin đăng', data: post });
  }

  // PATCH /api/admin/posts/:id/reject  body: { reason }
  async rejectPost(req, res) {
    const post = await this.postService.rejectPost(req.params.id, req.user.id, req.body?.reason);
    res.json({ message: 'Đã từ chối tin đăng', data: post });
  }
}

module.exports = new AdminPostController(postService);
