const postRepository = require('../repositories/PostRepository');
const AppError = require('../utils/AppError');
const { parseId, assertFound, assertOwner } = require('../utils/ownership');
const { toRoomView } = require('../utils/roomView');
const { parseText, parseInteger, collect, LONG_TEXT_MAX_LENGTH } = require('../utils/validators');

const POST_STATUSES = ['PENDING', 'APPROVED', 'REJECTED'];
const POST_STATUS_LABELS = { PENDING: 'Chờ duyệt', APPROVED: 'Đã duyệt', REJECTED: 'Bị từ chối' };
// Lý do từ chối lưu ở cột VARCHAR(191)
const REJECT_REASON_MAX_LENGTH = 191;
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;
const NOT_FOUND = 'Không tìm thấy tin đăng';
const FORBIDDEN = 'Bạn không có quyền với tin đăng này';
// Đưa tin về chờ duyệt: xóa thông tin của lần duyệt trước
const BACK_TO_PENDING = { status: 'PENDING', reviewedById: null, rejectReason: null, publishedAt: null };

// Rút gọn tin đăng trả về client: phòng kèm ảnh đại diện và nhà trọ
function toPostView(post) {
  const { room, reviewedById, ...rest } = post;
  const { images, property, ...roomFields } = room;
  return {
    ...rest,
    room: {
      id: roomFields.id,
      code: roomFields.code,
      price: roomFields.price,
      area: roomFields.area,
      status: roomFields.status,
      coverImage: images[0]?.url ?? null,
      property,
    },
  };
}

// Tin trong hàng đợi kiểm duyệt: như toPostView, đưa chủ trọ ra ngoài
function toReviewListView(post) {
  const view = toPostView(post);
  const { owner, ...property } = view.room.property;
  return { ...view, room: { ...view.room, property }, owner };
}

// Chi tiết kiểm duyệt: tin + phòng (mọi ảnh, tiện ích) + nhà trọ (phí dịch vụ) + chủ trọ + người duyệt
function toReviewDetailView(post) {
  const { room, reviewedById, ...rest } = post;
  const { property, ...roomFields } = room;
  const { owner, ...propertyFields } = property;
  return { ...rest, room: toRoomView(roomFields), property: propertyFields, owner };
}

// Nghiệp vụ tin đăng (sơ đồ lớp UC-15 Đăng tin phòng, UC-16 Quản lý tin đăng)
class PostService {
  constructor(postRepo) {
    this.postRepository = postRepo;
  }

  // Trả về dữ liệu đã chuẩn hóa; sai thì ném AppError 400 kèm lỗi theo từng trường
  validatePost(data, { isUpdate = false } = {}) {
    const fields = {
      title: parseText(data.title, 'Tiêu đề', { max: 150 }),
      description: parseText(data.description, 'Mô tả', { required: false, max: LONG_TEXT_MAX_LENGTH }),
    };
    if (!isUpdate) fields.roomId = parseInteger(data.roomId, 'Phòng', 1);
    const { values, errors } = collect(fields);
    if (Object.keys(errors).length > 0) throw new AppError(400, 'Dữ liệu không hợp lệ', errors);
    return values;
  }

  // Phòng còn trống và chưa có tin đang chờ duyệt / đang hiển thị (trừ tin excludeId)
  async checkRoomCanBePosted(room, excludeId = null) {
    if (room.status !== 'AVAILABLE') throw new AppError(409, 'Phòng đã cho thuê, không thể đăng tin');
    if (await this.postRepository.findActiveByRoom(room.id, excludeId)) {
      throw new AppError(409, 'Phòng đã có tin đang chờ duyệt hoặc đang hiển thị');
    }
  }

  // UC-15: tạo tin ở trạng thái chờ duyệt, chuyển Admin kiểm duyệt
  async createPost(ownerId, data) {
    const { roomId, title, description } = this.validatePost(data || {});
    const room = assertFound(await this.postRepository.findRoomById(roomId), 'Không tìm thấy phòng');
    assertOwner(room.property.ownerId, ownerId, 'Bạn không có quyền đăng tin cho phòng này');
    await this.checkRoomCanBePosted(room);
    const post = await this.postRepository.create({ roomId, title, description, status: 'PENDING' });
    return toPostView(post);
  }

  // Đọc ?status=&page=&limit= ; limit lớn hơn 50 thì hạ về 50
  parseListQuery(query) {
    const errors = {};
    let status;
    if (query.status !== undefined && query.status !== '') {
      if (POST_STATUSES.includes(query.status)) status = query.status;
      else errors.status = 'Trạng thái chỉ được là PENDING, APPROVED hoặc REJECTED';
    }
    const page = query.page === undefined ? { value: 1 } : parseInteger(query.page, 'Trang', 1);
    const limit = query.limit === undefined ? { value: DEFAULT_LIMIT } : parseInteger(query.limit, 'Số tin mỗi trang', 1);
    if (page.error) errors.page = page.error;
    if (limit.error) errors.limit = limit.error;
    if (Object.keys(errors).length > 0) throw new AppError(400, 'Tham số không hợp lệ', errors);
    return { status, page: page.value, limit: Math.min(limit.value, MAX_LIMIT) };
  }

  // UC-16: danh sách tin của chủ trọ, có phân trang
  async listByOwner(ownerId, query = {}) {
    const { status, page, limit } = this.parseListQuery(query);
    const [items, total] = await Promise.all([
      this.postRepository.findByOwner(ownerId, { status, skip: (page - 1) * limit, take: limit }),
      this.postRepository.countByOwner(ownerId, status),
    ]);
    return {
      items: items.map(toPostView),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  // Tin theo id trên URL: không có -> 404, không phải của chủ trọ này -> 403
  async getOwnedPost(rawId, ownerId) {
    const post = assertFound(await this.postRepository.findById(parseId(rawId, NOT_FOUND)), NOT_FOUND);
    assertOwner(post.room.property.ownerId, ownerId, FORBIDDEN);
    return post;
  }

  // UC-16: sửa tiêu đề, mô tả.
  // Tin đã duyệt: chỉ quay về chờ duyệt khi tiêu đề/mô tả đổi.
  // Tin bị từ chối: lần lưu nào cũng là "gửi lại" (chủ trọ có thể chỉ sửa ảnh/phòng theo lý do từ chối).
  async updatePost(rawId, ownerId, data) {
    const post = await this.getOwnedPost(rawId, ownerId);
    const body = data || {};
    if (body.roomId !== undefined && Number(body.roomId) !== post.roomId) {
      throw new AppError(400, 'Dữ liệu không hợp lệ', { roomId: 'Không được đổi phòng của tin đăng' });
    }
    const { title, description } = this.validatePost(body, { isUpdate: true });
    const changed = title !== post.title || description !== post.description;
    const changes = { title, description };
    if (post.status === 'REJECTED') {
      // Gửi lại: phòng phải còn trống và chưa có tin khác đang hoạt động
      await this.checkRoomCanBePosted(post.room, post.id);
      Object.assign(changes, BACK_TO_PENDING);
    } else if (changed && post.status === 'APPROVED') {
      Object.assign(changes, BACK_TO_PENDING);
    }
    return toPostView(await this.postRepository.update(post.id, changes));
  }

  // UC-16: xóa tin (xóa cứng)
  async deletePost(rawId, ownerId) {
    const post = await this.getOwnedPost(rawId, ownerId);
    await this.postRepository.delete(post.id);
  }

  // UC-07: hàng đợi kiểm duyệt. ?status= mặc định PENDING, ALL = mọi trạng thái; &page=&limit= như listByOwner
  async listForReview(query = {}) {
    const rawStatus = query.status === undefined || query.status === '' ? 'PENDING' : query.status;
    if (rawStatus !== 'ALL' && !POST_STATUSES.includes(rawStatus)) {
      throw new AppError(400, 'Tham số không hợp lệ', {
        status: 'Trạng thái chỉ được là PENDING, APPROVED, REJECTED hoặc ALL',
      });
    }
    const status = rawStatus === 'ALL' ? undefined : rawStatus;
    const { page, limit } = this.parseListQuery({ page: query.page, limit: query.limit });
    const [items, total] = await Promise.all([
      this.postRepository.findForReview({ status, skip: (page - 1) * limit, take: limit }),
      this.postRepository.countForReview(status),
    ]);
    return {
      items: items.map(toReviewListView),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  // UC-07 bước 6: xem chi tiết tin cần kiểm duyệt
  async getReviewDetail(rawId) {
    const post = await this.postRepository.findReviewDetail(parseId(rawId, NOT_FOUND));
    return toReviewDetailView(assertFound(post, NOT_FOUND));
  }

  // Chuyển tin từ chờ duyệt sang trạng thái mới; tin đã được xử lý trước đó (kể cả do Admin khác vừa bấm) -> 409
  async decide(rawId, changes) {
    const id = parseId(rawId, NOT_FOUND);
    const updated = await this.postRepository.updateStatusIfPending(id, changes);
    if (updated === 0) {
      const post = assertFound(await this.postRepository.findById(id), NOT_FOUND);
      throw new AppError(409, `Tin đã được xử lý trước đó (hiện: ${POST_STATUS_LABELS[post.status]})`);
    }
    return this.getReviewDetail(id);
  }

  // UC-07: duyệt tin, tin bắt đầu hiển thị công khai từ thời điểm này
  approvePost(rawId, adminId) {
    return this.decide(rawId, { status: 'APPROVED', reviewedById: adminId, publishedAt: new Date(), rejectReason: null });
  }

  // UC-07: từ chối tin, bắt buộc có lý do (chủ trọ xem lý do ở "Tin của tôi")
  rejectPost(rawId, adminId, reason) {
    const parsed = parseText(reason, 'Lý do từ chối', { max: REJECT_REASON_MAX_LENGTH });
    if (parsed.error) throw new AppError(400, parsed.error, { reason: parsed.error });
    return this.decide(rawId, { status: 'REJECTED', reviewedById: adminId, rejectReason: parsed.value, publishedAt: null });
  }
}

module.exports = new PostService(postRepository);
