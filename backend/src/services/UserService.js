const userRepository = require('../repositories/UserRepository');
const AppError = require('../utils/AppError');
const toPublicUser = require('../utils/publicUser');
const { parseId, assertFound } = require('../utils/ownership');
const { fullNameError, phoneError, parseText, parseInteger } = require('../utils/validators');
const { removeAvatarFile, AVATAR_URL_PREFIX } = require('../utils/fileStorage');

// Các trường không được đổi qua API hồ sơ
const LOCKED_FIELDS = {
  email: 'Không được thay đổi email',
  role: 'Không được thay đổi vai trò',
  status: 'Không được thay đổi trạng thái tài khoản',
  password: 'Không đổi mật khẩu tại trang hồ sơ',
  avatar: 'Ảnh đại diện phải được tải lên dạng tệp',
};

// Quản lý tài khoản (UC-08)
const USER_ROLES = ['TENANT', 'OWNER', 'ADMIN'];
const USER_STATUSES = ['ACTIVE', 'LOCKED'];
const LIST_DEFAULT_LIMIT = 10;
const LIST_MAX_LIMIT = 50;
const NOT_FOUND = 'Không tìm thấy tài khoản';

// Nghiệp vụ hồ sơ cá nhân (sơ đồ lớp UC-10) và quản lý tài khoản của Admin (UC-08)
class UserService {
  constructor(userRepo) {
    this.userRepository = userRepo;
  }

  // UC-10 bước 2-5: lấy thông tin hồ sơ
  async getProfile(userId) {
    const user = await this.userRepository.findById(userId);
    if (!user) throw new AppError(404, 'Không tìm thấy tài khoản');
    return toPublicUser(user);
  }

  // Đọc ?role=&status=&q=&page=&limit= ; sai thì 400, limit lớn hơn 50 thì hạ về 50
  parseListQuery(query) {
    const errors = {};
    const pickEnum = (raw, allowed, field, message) => {
      if (raw === undefined || raw === '') return undefined;
      if (allowed.includes(raw)) return raw;
      errors[field] = message;
      return undefined;
    };
    const role = pickEnum(query.role, USER_ROLES, 'role', 'Vai trò chỉ được là TENANT, OWNER hoặc ADMIN');
    const status = pickEnum(query.status, USER_STATUSES, 'status', 'Trạng thái chỉ được là ACTIVE hoặc LOCKED');
    const q = parseText(query.q, 'Từ khóa', { required: false, max: 100 });
    const page = query.page === undefined ? { value: 1 } : parseInteger(query.page, 'Trang', 1);
    const limit = query.limit === undefined ? { value: LIST_DEFAULT_LIMIT } : parseInteger(query.limit, 'Số dòng mỗi trang', 1);
    if (q.error) errors.q = q.error;
    if (page.error) errors.page = page.error;
    if (limit.error) errors.limit = limit.error;
    if (Object.keys(errors).length > 0) throw new AppError(400, 'Tham số không hợp lệ', errors);
    return { filter: { role, status, q: q.value }, page: page.value, limit: Math.min(limit.value, LIST_MAX_LIMIT) };
  }

  // UC-08 bước 1-3: danh sách tài khoản có lọc, tìm kiếm, phân trang
  async listUsers(query = {}) {
    const { filter, page, limit } = this.parseListQuery(query);
    const [items, total] = await Promise.all([
      this.userRepository.findAll(filter, { skip: (page - 1) * limit, take: limit }),
      this.userRepository.countAll(filter),
    ]);
    return { items, pagination: { page, limit, total, totalPages: Math.ceil(total / limit) } };
  }

  // Đổi trạng thái fromStatus -> toStatus; trạng thái hiện tại không đúng (kể cả do Admin khác vừa đổi) -> 409
  async changeStatus(user, fromStatus, toStatus, conflictMessage) {
    if (user.status !== fromStatus || !(await this.userRepository.updateStatus(user.id, fromStatus, toStatus))) {
      throw new AppError(409, conflictMessage);
    }
    return toPublicUser(await this.userRepository.findById(user.id));
  }

  // UC-08 bước 4-7: khóa tài khoản. Không khóa chính mình hoặc Admin khác.
  // Tài khoản bị khóa không đăng nhập được và token cũ bị chặn ở authenticate.
  async lock(rawId, adminId) {
    const user = assertFound(await this.userRepository.findById(parseId(rawId, NOT_FOUND)), NOT_FOUND);
    if (user.id === adminId) throw new AppError(403, 'Không thể tự khóa tài khoản của mình');
    if (user.role === 'ADMIN') throw new AppError(403, 'Không thể khóa tài khoản quản trị viên');
    return this.changeStatus(user, 'ACTIVE', 'LOCKED', 'Tài khoản đã bị khóa từ trước');
  }

  // UC-08: mở khóa tài khoản
  async unlock(rawId) {
    const user = assertFound(await this.userRepository.findById(parseId(rawId, NOT_FOUND)), NOT_FOUND);
    return this.changeStatus(user, 'LOCKED', 'ACTIVE', 'Tài khoản đang hoạt động, không cần mở khóa');
  }

  // Gom lỗi theo từng trường; có lỗi thì ném AppError 400
  validateProfile(data) {
    const errors = {};
    for (const [field, message] of Object.entries(LOCKED_FIELDS)) {
      if (field in data) errors[field] = message;
    }
    const nameError = fullNameError(data.fullName);
    if (nameError) errors.fullName = nameError;
    const phoneErr = phoneError(data.phone);
    if (phoneErr) errors.phone = phoneErr;

    if (Object.keys(errors).length > 0) throw new AppError(400, 'Dữ liệu không hợp lệ', errors);
    return true;
  }

  // UC-10 bước 7-11: cập nhật họ tên, số điện thoại và (tùy chọn) ảnh đại diện vừa tải lên
  async updateProfile(userId, data, avatarFile) {
    try {
      this.validateProfile(data || {});
      const current = await this.userRepository.findById(userId);
      if (!current) throw new AppError(404, 'Không tìm thấy tài khoản');

      const changes = { fullName: data.fullName.trim(), phone: data.phone.trim() };
      if (avatarFile) changes.avatar = AVATAR_URL_PREFIX + avatarFile.filename;
      const updated = await this.userRepository.update(userId, changes);

      // Có ảnh mới thì xóa file ảnh cũ
      if (avatarFile) await removeAvatarFile(current.avatar);
      return toPublicUser(updated);
    } catch (err) {
      // Cập nhật thất bại thì xóa file vừa tải lên để không để lại rác
      if (avatarFile) await removeAvatarFile(AVATAR_URL_PREFIX + avatarFile.filename);
      throw err;
    }
  }
}

module.exports = new UserService(userRepository);
