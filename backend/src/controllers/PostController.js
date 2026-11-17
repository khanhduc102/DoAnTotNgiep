const postService = require('../services/PostService');

// Nhận request tin đăng của người cho thuê (sơ đồ lớp UC-15, UC-16)
class PostController {
  constructor(service) {
    this.postService = service;
  }

  // POST /api/posts
  async createPost(req, res) {
    const post = await this.postService.createPost(req.user.id, req.body);
    res.status(201).json({ message: 'Đăng tin thành công, tin đang chờ Admin kiểm duyệt', data: post });
  }

  // GET /api/posts/mine?status=&page=&limit=
  async listMyPosts(req, res) {
    const result = await this.postService.listByOwner(req.user.id, req.query);
    res.json({ data: result });
  }

  // PUT /api/posts/:id
  async updatePost(req, res) {
    const post = await this.postService.updatePost(req.params.id, req.user.id, req.body);
    res.json({ message: 'Cập nhật tin đăng thành công', data: post });
  }

  // DELETE /api/posts/:id
  async deletePost(req, res) {
    await this.postService.deletePost(req.params.id, req.user.id);
    res.json({ message: 'Xóa tin đăng thành công' });
  }
}

module.exports = new PostController(postService);
