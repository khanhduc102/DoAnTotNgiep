const reviewService = require('../services/ReviewService');

// Nhận request bình luận, đánh giá phòng (UC-21); ảnh thực tế gửi dạng multipart ở trường "photos"
class ReviewController {
  constructor(service) {
    this.reviewService = service;
  }

  // GET /api/rooms/:id/reviews?page=&limit= (công khai; có token thì kèm quyền của người đang xem)
  async listForRoom(req, res) {
    res.json({ data: await this.reviewService.listForRoom(req.params.id, req.query, req.user) });
  }

  // POST /api/rooms/:id/reviews  body: content, rating?, parentId?, photos[]?
  async createReview(req, res) {
    const review = await this.reviewService.createReview(req.params.id, req.user, { ...req.body }, req.files);
    res.status(201).json({ message: review.parentId ? 'Đã gửi trả lời' : 'Đã gửi bình luận', data: review });
  }

  // PUT /api/reviews/:id  body: content, rating?, removeImageIds?, photos[]?
  async updateReview(req, res) {
    const review = await this.reviewService.updateReview(req.params.id, req.user, { ...req.body }, req.files);
    res.json({ message: 'Đã sửa bình luận', data: review });
  }

  // DELETE /api/reviews/:id
  async deleteReview(req, res) {
    await this.reviewService.deleteReview(req.params.id, req.user);
    res.json({ message: 'Đã xóa bình luận' });
  }

  // GET /api/admin/reviews?status=&page=&limit=
  async listForModeration(req, res) {
    res.json({ data: await this.reviewService.listForModeration(req.query) });
  }

  // PATCH /api/admin/reviews/:id/status  body: { status: VISIBLE | HIDDEN }
  async setStatus(req, res) {
    const review = await this.reviewService.setStatus(req.params.id, req.body);
    res.json({ message: review.status === 'HIDDEN' ? 'Đã ẩn bình luận' : 'Đã hiện lại bình luận', data: review });
  }
}

module.exports = new ReviewController(reviewService);
