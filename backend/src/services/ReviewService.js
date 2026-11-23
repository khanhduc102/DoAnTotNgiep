const reviewRepository = require('../repositories/ReviewRepository');
const AppError = require('../utils/AppError');
const { parseId, assertFound } = require('../utils/ownership');
const { REVIEW_IMAGE_URL_PREFIX, REVIEW_IMAGE_MAX_COUNT, removeUploadedFile } = require('../utils/fileStorage');
const { parseText, parseInteger, parseIdList, collect } = require('../utils/validators');

const ROOM_NOT_FOUND = 'Không tìm thấy phòng';
const REVIEW_NOT_FOUND = 'Không tìm thấy bình luận';
const CONTENT_MAX_LENGTH = 1000;
const REVIEW_STATUSES = ['VISIBLE', 'HIDDEN'];
const DEFAULT_LIMIT = 10;
const MAX_LIMIT = 50;
const RENTERS_ONLY = 'Chỉ người đang hoặc đã thuê phòng này mới được chấm sao và gửi ảnh thực tế';

const removeFiles = (urls) => Promise.all(urls.map(removeUploadedFile));
const blank = (raw) => raw === undefined || raw === null || (typeof raw === 'string' && !raw.trim());

// Số sao 1-5, bỏ trống = không chấm sao (null)
function parseRating(raw) {
  if (blank(raw)) return { value: null };
  const parsed = parseInteger(raw, 'Số sao', 1);
  if (parsed.error || parsed.value > 5) return { error: 'Số sao phải là số nguyên từ 1 đến 5' };
  return parsed;
}

// Trang, số mục mỗi trang (mặc định 10, tối đa 50)
function parsePaging(query) {
  const { values, errors } = collect({
    page: query.page === undefined ? { value: 1 } : parseInteger(query.page, 'Trang', 1),
    limit: query.limit === undefined ? { value: DEFAULT_LIMIT } : parseInteger(query.limit, 'Số bình luận mỗi trang', 1),
  });
  if (Object.keys(errors).length > 0) throw new AppError(400, 'Tham số không hợp lệ', errors);
  return { page: values.page, limit: Math.min(values.limit, MAX_LIMIT) };
}

// Vai trò hiển thị cạnh tên người viết: người đã/đang thuê phòng, chủ trọ của phòng, hoặc người dùng khác
function badgeOf(user, { renterIds, ownerId }) {
  if (user.id === ownerId) return 'OWNER';
  if (renterIds.includes(user.id)) return 'RENTER';
  return 'MEMBER';
}

// Bình luận -> dữ liệu trả về client (không có email, số điện thoại của người viết)
function toReviewView(review, context) {
  return {
    id: review.id,
    parentId: review.parentId,
    content: review.content,
    rating: review.rating,
    status: review.status,
    createdAt: review.createdAt,
    // Đã sửa nếu thời điểm cập nhật cách thời điểm tạo hơn 1 giây (bỏ qua chênh lệch khi tạo)
    edited: review.updatedAt - review.createdAt > 1000,
    author: { id: review.user.id, fullName: review.user.fullName, avatar: review.user.avatar, badge: badgeOf(review.user, context) },
    images: (review.images || []).map(({ id, url }) => ({ id, url })),
    replies: (review.replies || []).map((reply) => toReviewView(reply, context)),
  };
}

// Nghiệp vụ bình luận và đánh giá phòng (UC-21).
// - Khách: chỉ xem. Người thuê (TENANT) đăng nhập: bình luận, hỏi đáp, trả lời.
// - Người đang/đã thuê phòng (có hợp đồng với phòng): thêm chấm 1-5 sao và tối đa 5 ảnh thực tế; mỗi người một đánh giá chấm sao mỗi phòng.
// - Chủ của phòng: chỉ trả lời bình luận. Admin: ẩn / hiện bình luận vi phạm. Người viết: sửa, xóa bình luận của mình.
class ReviewService {
  constructor(reviewRepo) {
    this.reviewRepository = reviewRepo;
  }

  async getVisibleRoom(rawRoomId) {
    return assertFound(await this.reviewRepository.findVisibleRoom(parseId(rawRoomId, ROOM_NOT_FOUND)), ROOM_NOT_FOUND);
  }

  async viewContext(room) {
    return { renterIds: await this.reviewRepository.findRenterIds(room.id), ownerId: room.property.ownerId };
  }

  // Quyền của người đang xem với phòng (để giao diện hiện đúng ô viết bình luận); khách -> null.
  // ratedReviewId: đánh giá chấm sao đã có (kể cả đang bị ẩn hoặc nằm ở trang sau) -> không cho chấm sao lần nữa.
  async viewerOf(user, room, context) {
    if (!user) return null;
    return {
      canComment: user.role === 'TENANT',
      isRenter: context.renterIds.includes(user.id),
      isRoomOwner: user.id === context.ownerId,
      ratedReviewId: user.role === 'TENANT' ? await this.reviewRepository.findRatedReviewId(room.id, user.id) : null,
    };
  }

  // GET /rooms/:id/reviews: tổng hợp sao (trung bình, số đánh giá, phân bố 1-5) và trang bình luận gốc kèm trả lời.
  // user (không bắt buộc): người đang xem, để trả thêm viewer.
  async listForRoom(rawRoomId, query = {}, user = null) {
    const room = await this.getVisibleRoom(rawRoomId);
    const { page, limit } = parsePaging(query);
    const [threads, total, ratingGroups, context] = await Promise.all([
      this.reviewRepository.findThreads(room.id, { skip: (page - 1) * limit, take: limit }),
      this.reviewRepository.countThreads(room.id),
      this.reviewRepository.countByRating(room.id),
      this.viewContext(room),
    ]);

    const distribution = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
    for (const group of ratingGroups) distribution[group.rating] = group._count._all;
    const ratingCount = Object.values(distribution).reduce((sum, count) => sum + count, 0);
    const ratingSum = Object.entries(distribution).reduce((sum, [stars, count]) => sum + Number(stars) * count, 0);

    return {
      viewer: await this.viewerOf(user, room, context),
      summary: {
        average: ratingCount === 0 ? null : Math.round((ratingSum / ratingCount) * 10) / 10,
        ratingCount,
        distribution,
        commentCount: total,
      },
      items: threads.map((review) => toReviewView(review, context)),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  // Nội dung bắt buộc (tối đa 1000 ký tự), số sao tùy chọn
  parseReview(data) {
    const { values, errors } = collect({
      content: parseText(data.content, 'Nội dung', { max: CONTENT_MAX_LENGTH }),
      rating: parseRating(data.rating),
    });
    if (Object.keys(errors).length > 0) throw new AppError(400, 'Dữ liệu không hợp lệ', errors);
    return values;
  }

  // POST /rooms/:id/reviews (multipart: content, rating, parentId, photos[])
  async createReview(rawRoomId, user, data = {}, files = []) {
    const imageUrls = files.map((file) => REVIEW_IMAGE_URL_PREFIX + file.filename);
    try {
      const room = await this.getVisibleRoom(rawRoomId);
      const isRoomOwner = user.id === room.property.ownerId;
      if (user.role === 'OWNER' && !isRoomOwner) throw new AppError(403, 'Chủ trọ chỉ trả lời bình luận ở phòng của mình');

      const { content, rating } = this.parseReview(data);
      let parentId = null;
      if (!blank(data.parentId)) {
        const parsed = parseInteger(data.parentId, 'Bình luận được trả lời', 1);
        if (parsed.error) throw new AppError(400, 'Dữ liệu không hợp lệ', { parentId: parsed.error });
        const parent = await this.reviewRepository.findById(parsed.value);
        // Chỉ trả lời bình luận gốc đang hiện của chính phòng này (một cấp)
        if (!parent || parent.roomId !== room.id || parent.parentId !== null || parent.status !== 'VISIBLE') {
          throw new AppError(404, 'Không tìm thấy bình luận được trả lời');
        }
        if (rating !== null || imageUrls.length > 0) {
          throw new AppError(400, 'Câu trả lời không kèm số sao hoặc ảnh', {
            ...(rating !== null && { rating: 'Câu trả lời không kèm số sao' }),
            ...(imageUrls.length > 0 && { photos: 'Câu trả lời không kèm ảnh' }),
          });
        }
        parentId = parent.id;
      } else {
        if (isRoomOwner) throw new AppError(403, 'Chủ trọ chỉ trả lời bình luận, không tự đánh giá phòng của mình');
        if (rating !== null || imageUrls.length > 0) {
          if (!(await this.reviewRepository.isRenter(room.id, user.id))) throw new AppError(403, RENTERS_ONLY);
        }
        if (rating !== null && (await this.reviewRepository.hasRatedReview(room.id, user.id))) {
          throw new AppError(409, 'Bạn đã đánh giá phòng này, hãy sửa đánh giá cũ', { rating: 'Mỗi người chỉ đánh giá một lần cho mỗi phòng' });
        }
      }

      const review = await this.reviewRepository.create({ roomId: room.id, userId: user.id, parentId, rating, content }, imageUrls);
      return toReviewView(review, await this.viewContext(room));
    } catch (err) {
      // Không lưu được bình luận thì xóa các ảnh vừa tải lên
      await removeFiles(imageUrls);
      throw err;
    }
  }

  // Bình luận của chính người đang đăng nhập (sửa, xóa); không phải của mình -> 403
  async getOwnReview(rawId, user) {
    const review = assertFound(await this.reviewRepository.findById(parseId(rawId, REVIEW_NOT_FOUND)), REVIEW_NOT_FOUND);
    if (review.userId !== user.id) throw new AppError(403, 'Bạn chỉ sửa, xóa được bình luận của mình');
    return review;
  }

  // PUT /reviews/:id (multipart: content, rating, removeImageIds, photos[])
  async updateReview(rawId, user, data = {}, files = []) {
    const newImageUrls = files.map((file) => REVIEW_IMAGE_URL_PREFIX + file.filename);
    try {
      const review = await this.getOwnReview(rawId, user);
      const { content, rating } = this.parseReview(data);
      const removeIds = parseIdList(data.removeImageIds, 'Ảnh cần xóa');
      if (removeIds.error) throw new AppError(400, 'Dữ liệu không hợp lệ', { removeImageIds: removeIds.error });
      const removeImageIds = removeIds.value;
      const currentIds = review.images.map((image) => image.id);
      if (!removeImageIds.every((id) => currentIds.includes(id))) {
        throw new AppError(400, 'Dữ liệu không hợp lệ', { removeImageIds: 'Có ảnh cần xóa không thuộc bình luận này' });
      }
      const imageCount = currentIds.length - removeImageIds.length + newImageUrls.length;

      if (review.parentId !== null) {
        if (rating !== null || newImageUrls.length > 0) throw new AppError(400, 'Câu trả lời không kèm số sao hoặc ảnh');
      } else {
        if (imageCount > REVIEW_IMAGE_MAX_COUNT) {
          throw new AppError(400, 'Dữ liệu không hợp lệ', { photos: `Tối đa ${REVIEW_IMAGE_MAX_COUNT} ảnh mỗi đánh giá` });
        }
        const addsRenterContent = (rating !== null && review.rating === null) || newImageUrls.length > 0;
        if (addsRenterContent && !(await this.reviewRepository.isRenter(review.roomId, user.id))) {
          throw new AppError(403, RENTERS_ONLY);
        }
        if (rating !== null && review.rating === null && (await this.reviewRepository.hasRatedReview(review.roomId, user.id, review.id))) {
          throw new AppError(409, 'Bạn đã đánh giá phòng này ở bình luận khác', { rating: 'Mỗi người chỉ đánh giá một lần cho mỗi phòng' });
        }
      }

      // Ảnh mới xếp sau ảnh cũ
      const nextSortOrder = review.images.length === 0 ? 0 : Math.max(...review.images.map((image) => image.sortOrder)) + 1;
      const updated = await this.reviewRepository.update(review.id, { content, rating }, { removeImageIds, newImageUrls, nextSortOrder });
      await removeFiles(review.images.filter((image) => removeImageIds.includes(image.id)).map((image) => image.url));
      const room = await this.reviewRepository.findVisibleRoom(review.roomId);
      const context = room ? await this.viewContext(room) : { renterIds: [], ownerId: null };
      return toReviewView(updated, context);
    } catch (err) {
      await removeFiles(newImageUrls);
      throw err;
    }
  }

  // DELETE /reviews/:id: xóa bình luận của mình (kèm các câu trả lời và ảnh)
  async deleteReview(rawId, user) {
    const review = await this.getOwnReview(rawId, user);
    await this.reviewRepository.delete(review.id);
    await removeFiles(review.images.map((image) => image.url));
  }

  // GET /admin/reviews?status=VISIBLE|HIDDEN&page=: mọi bình luận để kiểm duyệt, mới nhất trước
  async listForModeration(query = {}) {
    let status;
    if (query.status !== undefined && query.status !== '') {
      if (!REVIEW_STATUSES.includes(query.status)) {
        throw new AppError(400, 'Tham số không hợp lệ', { status: 'Trạng thái chỉ được là VISIBLE hoặc HIDDEN' });
      }
      status = query.status;
    }
    const { page, limit } = parsePaging(query);
    const where = status ? { status } : {};
    const [items, total] = await Promise.all([
      this.reviewRepository.findForModeration(where, { skip: (page - 1) * limit, take: limit }),
      this.reviewRepository.countForModeration(where),
    ]);
    return {
      items: items.map((review) => ({
        id: review.id,
        parentId: review.parentId,
        parentContent: review.parent?.content ?? null,
        content: review.content,
        rating: review.rating,
        status: review.status,
        createdAt: review.createdAt,
        author: { id: review.user.id, fullName: review.user.fullName, email: review.user.email, role: review.user.role },
        images: review.images.map(({ id, url }) => ({ id, url })),
        room: { id: review.room.id, code: review.room.code, propertyName: review.room.property.name },
      })),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }

  // PATCH /admin/reviews/:id/status { status: VISIBLE | HIDDEN }
  async setStatus(rawId, data = {}) {
    const id = parseId(rawId, REVIEW_NOT_FOUND);
    if (!REVIEW_STATUSES.includes(data.status)) {
      throw new AppError(400, 'Dữ liệu không hợp lệ', { status: 'Trạng thái chỉ được là VISIBLE (hiện) hoặc HIDDEN (ẩn)' });
    }
    assertFound(await this.reviewRepository.findById(id), REVIEW_NOT_FOUND);
    const updated = await this.reviewRepository.updateStatus(id, data.status);
    return { id: updated.id, status: updated.status };
  }
}

module.exports = new ReviewService(reviewRepository);
