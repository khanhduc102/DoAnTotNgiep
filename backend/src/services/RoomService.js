const roomRepository = require('../repositories/RoomRepository');
const propertyRepository = require('../repositories/PropertyRepository');
const AppError = require('../utils/AppError');
const { toRoomView } = require('../utils/roomView');
const { parseId, assertFound, assertOwner } = require('../utils/ownership');
const { ROOM_IMAGE_URL_PREFIX, ROOM_IMAGE_MAX_COUNT, removeUploadedFile } = require('../utils/fileStorage');
const {
  parseText,
  parseInteger,
  parsePositiveNumber,
  parseOptionalNonNegative,
  parseIdList,
  collect,
  LONG_TEXT_MAX_LENGTH,
} = require('../utils/validators');

const ROOM_STATUSES = ['AVAILABLE', 'RENTED'];
const NOT_FOUND = 'Không tìm thấy phòng';
const FORBIDDEN = 'Bạn không có quyền với phòng này';

// Tìm kiếm (UC-11)
const SEARCH_SORTS = ['newest', 'price_asc', 'price_desc'];
const SEARCH_DEFAULT_LIMIT = 12;
const SEARCH_MAX_LIMIT = 50;
const LOCATION_MAX_LENGTH = 100;

// Tên đơn vị hành chính bỏ chữ chỉ cấp ở đầu, để xếp "Thành phố Đà Nẵng" cạnh "Tỉnh Đắk Lắk"
const ADMIN_PREFIX = /^(thành phố|tỉnh|phường|xã|đặc khu|thị trấn)\s+/iu;
const sortKey = (name) => name.replace(ADMIN_PREFIX, '');
// Khóa gộp tên khu vực không phân biệt hoa thường (như collation của MySQL khi tìm)
const caseKey = (name) => name.normalize('NFC').trim().toLocaleLowerCase('vi');
// Hai cách viết của cùng một tên: giữ cách có nhiều chữ hoa hơn ("Cẩm Lệ" hơn "Cẩm lệ" hơn "cẩm lệ")
const upperCount = (name) => [...name].filter((ch) => ch !== ch.toLocaleLowerCase('vi')).length;
const displayName = (current, candidate) => (upperCount(candidate) > upperCount(current) ? candidate : current);

// Đếm lượt xem (UC-12): mỗi người xem (theo IP) chỉ được tính 1 lượt cho mỗi tin trong 30 phút.
// Lưu trong bộ nhớ; khởi động lại server thì bộ nhớ này mất (chấp nhận được).
const VIEW_DEDUP_MS = 30 * 60 * 1000;
const VIEW_CACHE_MAX = 10000;

// Kết quả tìm kiếm (tin đã duyệt kèm phòng) -> thẻ phòng trả về client
function toSearchResult(post) {
  const { room } = post;
  return {
    id: room.id,
    code: room.code,
    price: room.price,
    deposit: room.deposit,
    area: room.area,
    maxOccupants: room.maxOccupants,
    coverImage: room.images[0]?.url ?? null,
    amenities: room.amenities.map(({ amenity }) => ({ id: amenity.id, name: amenity.name })),
    property: room.property,
    post: { id: post.id, title: post.title, publishedAt: post.publishedAt },
  };
}

// Phòng lấy theo findDetail -> chi tiết trả về client (UC-12)
function toRoomDetail(room, post, viewCount) {
  const { property } = room;
  return {
    id: room.id,
    code: room.code,
    area: room.area,
    price: room.price,
    deposit: room.deposit,
    maxOccupants: room.maxOccupants,
    status: room.status,
    description: room.description,
    images: room.images.map(({ id, url }) => ({ id, url })),
    amenities: room.amenities.map(({ amenity }) => ({ id: amenity.id, name: amenity.name })),
    property: {
      id: property.id,
      name: property.name,
      address: property.address,
      ward: property.ward,
      district: property.district,
      province: property.province,
      description: property.description,
      electricPrice: property.electricPrice,
      waterPrice: property.waterPrice,
      serviceFees: property.serviceFees.map(({ id, name, price, unit }) => ({ id, name, price, unit })),
    },
    post: { id: post.id, title: post.title, description: post.description, publishedAt: post.publishedAt, viewCount },
    owner: {
      fullName: property.owner.fullName,
      phone: property.owner.phone,
      avatar: property.owner.avatar,
      bio: property.owner.bio ?? null,
      contactHours: property.owner.contactHours ?? null,
    },
  };
}

const removeFiles = (urls) => Promise.all(urls.map(removeUploadedFile));
const sameIds = (a, b) => a.length === b.length && a.every((id) => b.includes(id));

// Mã phòng trùng trong cùng nhà trọ (lỗi unique của Prisma khi hai request chạy cùng lúc)
function toConflictError(err) {
  if (err.code === 'P2002') return new AppError(409, 'Mã phòng đã tồn tại trong nhà trọ', { code: 'Mã phòng đã tồn tại trong nhà trọ' });
  return err;
}

// Nghiệp vụ phòng: tìm kiếm, xem chi tiết (công khai); tạo, sửa, đổi trạng thái, xóa (người cho thuê)
class RoomService {
  constructor(roomRepo, propertyRepo) {
    this.roomRepository = roomRepo;
    this.propertyRepository = propertyRepo;
    // "postId|người xem" -> thời điểm được tính lượt xem gần nhất
    this.recentViews = new Map();
  }

  // Trả về dữ liệu đã chuẩn hóa; sai thì ném AppError 400 kèm lỗi theo từng trường
  validateRoom(data, { isUpdate = false } = {}) {
    const fields = {
      code: parseText(data.code, 'Mã phòng', { max: 50 }),
      area: parsePositiveNumber(data.area, 'Diện tích'),
      price: parseInteger(data.price, 'Giá thuê', 1),
      deposit: parseInteger(data.deposit, 'Tiền cọc', 0),
      maxOccupants: parseInteger(data.maxOccupants, 'Số người tối đa', 1),
      description: parseText(data.description, 'Mô tả', { required: false, max: LONG_TEXT_MAX_LENGTH }),
      amenityIds: parseIdList(data.amenityIds, 'Tiện ích'),
    };
    if (isUpdate) {
      fields.removeImageIds = parseIdList(data.removeImageIds, 'Ảnh cần xóa');
      // UC-19: sửa phòng có thể kèm nhà trọ mới (chuyển phòng); bỏ trống = giữ nhà trọ cũ
      if (data.propertyId !== undefined && data.propertyId !== '') fields.propertyId = parseInteger(data.propertyId, 'Nhà trọ', 1);
    } else {
      fields.propertyId = parseInteger(data.propertyId, 'Nhà trọ', 1);
    }

    const { values, errors } = collect(fields);
    if (Object.keys(errors).length > 0) throw new AppError(400, 'Dữ liệu không hợp lệ', errors);
    return values;
  }

  // Lấy phòng theo id trên URL: không có -> 404, không phải của chủ trọ này -> 403
  async getOwnedRoom(rawId, ownerId) {
    const room = assertFound(await this.roomRepository.findById(parseId(rawId, NOT_FOUND)), NOT_FOUND);
    assertOwner(room.property.ownerId, ownerId, FORBIDDEN);
    return room;
  }

  async checkAmenities(amenityIds) {
    const existing = await this.roomRepository.findAmenityIds(amenityIds);
    if (existing.length !== amenityIds.length) {
      throw new AppError(400, 'Dữ liệu không hợp lệ', { amenityIds: 'Có tiện ích không tồn tại' });
    }
  }

  async checkCodeAvailable(propertyId, code, roomId = null) {
    const existing = await this.roomRepository.findByCode(propertyId, code);
    if (existing && existing.id !== roomId) {
      throw new AppError(409, 'Mã phòng đã tồn tại trong nhà trọ', { code: 'Mã phòng đã tồn tại trong nhà trọ' });
    }
  }

  async createRoom(ownerId, data, files = []) {
    const imageUrls = files.map((file) => ROOM_IMAGE_URL_PREFIX + file.filename);
    try {
      const values = this.validateRoom(data || {});
      const property = assertFound(await this.propertyRepository.findById(values.propertyId), 'Không tìm thấy nhà trọ');
      assertOwner(property.ownerId, ownerId, 'Bạn không có quyền thêm phòng vào nhà trọ này');
      await this.checkAmenities(values.amenityIds);
      await this.checkCodeAvailable(values.propertyId, values.code);
      return toRoomView(await this.roomRepository.create(values, imageUrls));
    } catch (err) {
      // Không lưu được phòng thì xóa các ảnh vừa tải lên
      await removeFiles(imageUrls);
      throw toConflictError(err);
    }
  }

  async updateRoom(rawId, ownerId, data, files = []) {
    const newImageUrls = files.map((file) => ROOM_IMAGE_URL_PREFIX + file.filename);
    try {
      const room = await this.getOwnedRoom(rawId, ownerId);
      const { removeImageIds, amenityIds, ...fields } = this.validateRoom(data || {}, { isUpdate: true });

      const currentImageIds = room.images.map((image) => image.id);
      if (!removeImageIds.every((id) => currentImageIds.includes(id))) {
        throw new AppError(400, 'Dữ liệu không hợp lệ', { removeImageIds: 'Có ảnh cần xóa không thuộc phòng này' });
      }
      if (currentImageIds.length - removeImageIds.length + newImageUrls.length > ROOM_IMAGE_MAX_COUNT) {
        throw new AppError(400, 'Dữ liệu không hợp lệ', { images: `Tối đa ${ROOM_IMAGE_MAX_COUNT} ảnh mỗi phòng` });
      }
      await this.checkAmenities(amenityIds);

      // UC-19: chuyển phòng sang nhà trọ khác của chính chủ trọ (đổi vị trí). Phòng đang có hợp đồng thì không chuyển.
      const moving = fields.propertyId !== undefined && fields.propertyId !== room.propertyId;
      if (moving) {
        const target = assertFound(await this.propertyRepository.findById(fields.propertyId), 'Không tìm thấy nhà trọ');
        assertOwner(target.ownerId, ownerId, 'Bạn không có quyền chuyển phòng sang nhà trọ này');
        if ((await this.roomRepository.countActiveContracts(room.id)) > 0) {
          throw new AppError(409, 'Phòng đang có hợp đồng hiệu lực, không thể chuyển sang nhà trọ khác');
        }
      } else {
        delete fields.propertyId;
      }
      const propertyId = moving ? fields.propertyId : room.propertyId;
      if (moving || fields.code !== room.code) await this.checkCodeAvailable(propertyId, fields.code, room.id);

      // Nội dung hiển thị công khai đổi thì tin đã duyệt phải duyệt lại; giá, cọc, số người thì không
      const currentAmenityIds = room.amenities.map((item) => item.amenityId);
      const resetApprovedPosts =
        moving ||
        fields.code !== room.code ||
        fields.area !== room.area ||
        fields.description !== room.description ||
        !sameIds(amenityIds, currentAmenityIds) ||
        removeImageIds.length > 0 ||
        newImageUrls.length > 0;

      const updated = await this.roomRepository.updateWithRelations(room.id, {
        fields,
        amenityIds,
        removeImageIds,
        newImageUrls,
        resetApprovedPosts,
      });
      await removeFiles(room.images.filter((image) => removeImageIds.includes(image.id)).map((image) => image.url));
      return toRoomView(updated);
    } catch (err) {
      await removeFiles(newImageUrls);
      throw toConflictError(err);
    }
  }

  // UC-16: đổi trạng thái phòng còn trống / đã thuê
  async updateStatus(rawId, ownerId, data) {
    const room = await this.getOwnedRoom(rawId, ownerId);
    const status = data?.status;
    if (!ROOM_STATUSES.includes(status)) {
      throw new AppError(400, 'Dữ liệu không hợp lệ', { status: 'Trạng thái chỉ được là AVAILABLE hoặc RENTED' });
    }
    if (status === 'AVAILABLE' && (await this.roomRepository.countActiveContracts(room.id)) > 0) {
      throw new AppError(409, 'Phòng đang có hợp đồng hiệu lực, không thể chuyển sang còn trống');
    }
    return toRoomView(await this.roomRepository.updateStatus(room.id, status));
  }

  async deleteRoom(rawId, ownerId) {
    const room = await this.getOwnedRoom(rawId, ownerId);
    if ((await this.roomRepository.countActiveContracts(room.id)) > 0) {
      throw new AppError(409, 'Phòng đang có hợp đồng hiệu lực, không thể xóa');
    }
    if (await this.roomRepository.hasHistory(room.id)) {
      throw new AppError(409, 'Phòng đã có lịch sử thuê (hợp đồng hoặc yêu cầu thuê), không thể xóa');
    }
    const reviewImageUrls = await this.roomRepository.findReviewImageUrls(room.id);
    await this.roomRepository.deleteWithPosts(room.id);
    await removeFiles([...room.images.map((image) => image.url), ...reviewImageUrls]);
  }

  // Đọc tiêu chí tìm kiếm từ query string. Ô bỏ trống = không lọc theo tiêu chí đó;
  // khoảng giá/diện tích chỉ có một đầu thì lọc một phía. Sai kiểu hoặc min > max -> 400.
  parseSearchQuery(query) {
    const location = (raw, label) => parseText(raw, label, { required: false, max: LOCATION_MAX_LENGTH });
    const { values, errors } = collect({
      province: location(query.province, 'Tỉnh/thành phố'),
      district: location(query.district, 'Quận/huyện'),
      ward: location(query.ward, 'Phường/xã'),
      minPrice: parseOptionalNonNegative(query.minPrice, 'Giá từ', { integer: true }),
      maxPrice: parseOptionalNonNegative(query.maxPrice, 'Giá đến', { integer: true }),
      minArea: parseOptionalNonNegative(query.minArea, 'Diện tích từ'),
      maxArea: parseOptionalNonNegative(query.maxArea, 'Diện tích đến'),
      amenityIds: parseIdList(query.amenityIds, 'Tiện ích'),
      // Số người sẽ ở: chỉ lấy phòng cho phép ở từ chừng ấy người trở lên (cột maxOccupants)
      minOccupants: query.minOccupants === undefined || query.minOccupants === '' ? { value: undefined } : parseInteger(query.minOccupants, 'Số người ở', 1),
      page: query.page === undefined ? { value: 1 } : parseInteger(query.page, 'Trang', 1),
      limit: query.limit === undefined ? { value: SEARCH_DEFAULT_LIMIT } : parseInteger(query.limit, 'Số phòng mỗi trang', 1),
    });
    const sort = query.sort === undefined || query.sort === '' ? 'newest' : query.sort;
    if (!SEARCH_SORTS.includes(sort)) errors.sort = 'Cách sắp xếp chỉ được là newest, price_asc hoặc price_desc';

    const bothSet = (min, max) => values[min] !== undefined && values[max] !== undefined;
    if (!errors.maxPrice && bothSet('minPrice', 'maxPrice') && values.minPrice > values.maxPrice) {
      errors.maxPrice = 'Giá đến phải lớn hơn hoặc bằng giá từ';
    }
    if (!errors.maxArea && bothSet('minArea', 'maxArea') && values.minArea > values.maxArea) {
      errors.maxArea = 'Diện tích đến phải lớn hơn hoặc bằng diện tích từ';
    }
    if (Object.keys(errors).length > 0) throw new AppError(400, 'Tiêu chí tìm kiếm không hợp lệ', errors);

    const { page, limit, ...filter } = values;
    return { filter, sort, page, limit: Math.min(limit, SEARCH_MAX_LIMIT) };
  }

  // true nếu lượt xem này được tính; cùng người xem cùng tin trong 30 phút chỉ tính 1 lần
  shouldCountView(postId, viewerKey, now = Date.now()) {
    const key = `${postId}|${viewerKey}`;
    const last = this.recentViews.get(key);
    if (last !== undefined && now - last < VIEW_DEDUP_MS) return false;
    this.recentViews.set(key, now);
    // Dọn các mục đã hết hạn để bộ nhớ không phình mãi
    if (this.recentViews.size > VIEW_CACHE_MAX) {
      for (const [entryKey, time] of this.recentViews) {
        if (now - time >= VIEW_DEDUP_MS) this.recentViews.delete(entryKey);
      }
    }
    return true;
  }

  // UC-12: chi tiết phòng (công khai). Không có phòng, phòng chưa có tin đã duyệt
  // hoặc chủ trọ đang bị khóa -> 404. viewerKey: IP người xem, dùng để chống đếm trùng.
  async getRoomDetail(rawId, viewerKey) {
    const room = await this.roomRepository.findDetail(parseId(rawId, NOT_FOUND));
    const post = room?.posts[0];
    if (!post || room.property.owner.status !== 'ACTIVE') throw new AppError(404, NOT_FOUND);

    let { viewCount } = post;
    if (this.shouldCountView(post.id, viewerKey)) {
      ({ viewCount } = await this.roomRepository.incrementViewCount(post.id));
    }
    return toRoomDetail(room, post, viewCount);
  }

  // UC-20: danh sách phòng của chủ trọ để biết phòng nào còn trống, phòng nào đã có người thuê.
  // summary: tổng phòng, còn trống, đã thuê, còn trống nhưng chưa hiện trên trang tìm phòng (chưa có tin đã duyệt).
  async listMyRooms(ownerId) {
    const rooms = await this.roomRepository.findByOwnerWithOccupancy(ownerId);
    const items = rooms.map((room) => {
      const post = room.posts[0] ?? null;
      const contract = room.contracts[0] ?? null;
      return {
        id: room.id,
        code: room.code,
        area: room.area,
        price: room.price,
        maxOccupants: room.maxOccupants,
        status: room.status,
        coverImage: room.images[0]?.url ?? null,
        property: room.property,
        post,
        contract,
        // Hiện trên trang tìm phòng (UC-11) khi còn trống và có tin đã duyệt
        listed: room.status === 'AVAILABLE' && post?.status === 'APPROVED',
      };
    });
    const count = (test) => items.filter(test).length;
    return {
      summary: {
        total: items.length,
        available: count((room) => room.status === 'AVAILABLE'),
        rented: count((room) => room.status === 'RENTED'),
        unlisted: count((room) => room.status === 'AVAILABLE' && !room.listed),
      },
      items,
    };
  }

  // UC-11: tỉnh/thành và phường/xã đang có phòng tìm được, kèm số phòng, để người tìm chọn thay vì gõ tay.
  // Trả [{ name, roomCount, wards: [{ name, roomCount }] }], xếp theo tên (bỏ chữ "Thành phố", "Tỉnh",
  // "Phường", "Xã" ở đầu khi so). Nhà trọ còn lưu địa chỉ kiểu cũ (trước 07/2025) hiện đúng tên đang lưu.
  // Tìm kiếm không phân biệt hoa thường, nên các cách viết hoa khác nhau ("cẩm lệ", "Cẩm lệ") gộp làm một,
  // hiện cách viết có chữ hoa.
  async listSearchLocations() {
    const properties = await this.roomRepository.findSearchLocations();
    const provinces = new Map();
    for (const { province, ward, _count: count } of properties) {
      const provinceKey = caseKey(province);
      if (!provinces.has(provinceKey)) provinces.set(provinceKey, { name: province, roomCount: 0, wards: new Map() });
      const entry = provinces.get(provinceKey);
      entry.name = displayName(entry.name, province);
      entry.roomCount += count.rooms;
      const wardKey = caseKey(ward);
      const wardEntry = entry.wards.get(wardKey) ?? { name: ward, roomCount: 0 };
      wardEntry.name = displayName(wardEntry.name, ward);
      wardEntry.roomCount += count.rooms;
      entry.wards.set(wardKey, wardEntry);
    }
    const byName = (a, b) => sortKey(a.name).localeCompare(sortKey(b.name), 'vi') || a.name.localeCompare(b.name, 'vi');
    return [...provinces.values()]
      .map((entry) => ({
        name: entry.name,
        roomCount: entry.roomCount,
        wards: [...entry.wards.values()].sort(byName),
      }))
      .sort(byName);
  }

  // UC-11: tìm phòng còn trống thuộc tin đã duyệt (công khai, không cần đăng nhập)
  async searchRooms(query = {}) {
    const { filter, sort, page, limit } = this.parseSearchQuery(query);
    const [posts, total] = await Promise.all([
      this.roomRepository.findByFilter(filter, { sort, skip: (page - 1) * limit, take: limit }),
      this.roomRepository.countByFilter(filter),
    ]);
    // UC-21: kèm điểm sao trung bình và số đánh giá của từng phòng (chưa có đánh giá -> null)
    const ratings = posts.length > 0 ? await this.roomRepository.ratingSummaryByRooms(posts.map((post) => post.room.id)) : [];
    const ratingOf = new Map(
      ratings.map((row) => [row.roomId, { average: Math.round(row._avg.rating * 10) / 10, count: row._count.rating }]),
    );
    return {
      items: posts.map((post) => ({ ...toSearchResult(post), rating: ratingOf.get(post.room.id) ?? null })),
      pagination: { page, limit, total, totalPages: Math.ceil(total / limit) },
    };
  }
}

module.exports = new RoomService(roomRepository, propertyRepository);
