const userRepository = require('../repositories/UserRepository');
const locationService = require('./LocationService');
const AppError = require('../utils/AppError');
const toPublicUser = require('../utils/publicUser');
const { parseId, assertFound } = require('../utils/ownership');
const {
  fullNameError,
  phoneError,
  parseText,
  parseInteger,
  parseOptionalNonNegative,
  parseIdList,
  parseDateOnly,
  collect,
} = require('../utils/validators');
const { todayInVietnam, toDay } = require('../utils/dates');
const { removeAvatarFile, AVATAR_URL_PREFIX } = require('../utils/fileStorage');

// Các trường không được đổi qua API hồ sơ
const LOCKED_FIELDS = {
  email: 'Không được thay đổi email',
  role: 'Không được thay đổi vai trò',
  status: 'Không được thay đổi trạng thái tài khoản',
  password: 'Không đổi mật khẩu tại trang hồ sơ',
  avatar: 'Ảnh đại diện phải được tải lên dạng tệp',
};

// Hồ sơ cá nhân (UC-10): các mục thêm, đều không bắt buộc. Gửi chuỗi rỗng để xóa, không gửi thì giữ nguyên.
const GENDERS = ['MALE', 'FEMALE', 'OTHER', 'UNDISCLOSED'];
const OCCUPATIONS = ['STUDENT', 'EMPLOYEE', 'FREELANCER', 'OTHER'];
const HABITS = ['NON_SMOKER', 'HAS_PET', 'LATE_NIGHT', 'COOKS'];
const BIO_MAX_LENGTH = 300;
const MIN_AGE = 15;
const MAX_AGE = 100;
// Giờ nhận liên hệ của chủ trọ: "HH:MM-HH:MM" trong cùng một ngày
const CONTACT_HOURS_REGEX = /^([01]\d|2[0-3]):([0-5]\d)\s*-\s*([01]\d|2[0-3]):([0-5]\d)$/;
// Nhu cầu thuê: chặn trên để không vượt cột INT và không nhập nhầm
const PREFERENCE_PRICE_MAX = 1000000000;
const PREFERENCE_AREA_MAX = 1000;
const PREFERENCE_LOCATION_MAX_LENGTH = 100;

// Quản lý tài khoản (UC-08)
const USER_ROLES = ['TENANT', 'OWNER', 'ADMIN'];
const USER_STATUSES = ['ACTIVE', 'LOCKED'];
const LIST_DEFAULT_LIMIT = 10;
const LIST_MAX_LIMIT = 50;
const NOT_FOUND = 'Không tìm thấy tài khoản';

const isBlank = (raw) => raw === undefined || raw === null || (typeof raw === 'string' && !raw.trim());

// Một giá trị trong danh sách cố định; bỏ trống -> null
function parseOptionalEnum(raw, allowed, message) {
  if (isBlank(raw)) return { value: null };
  const value = typeof raw === 'string' ? raw.trim() : raw;
  return allowed.includes(value) ? { value } : { error: message };
}

// Danh sách giá trị cố định: mảng, chuỗi JSON '["A","B"]', chuỗi "A,B" hoặc trường lặp lại trong form; bỏ trống -> []
function parseEnumList(raw, allowed, message) {
  if (isBlank(raw)) return { value: [] };
  let items = raw;
  if (typeof raw === 'string') {
    const text = raw.trim();
    try {
      items = text.startsWith('[') ? JSON.parse(text) : text.split(',');
    } catch {
      return { error: message };
    }
  }
  if (!Array.isArray(items)) return { error: message };
  const values = [];
  for (const item of items) {
    const value = typeof item === 'string' ? item.trim() : item;
    if (!allowed.includes(value)) return { error: message };
    if (!values.includes(value)) values.push(value);
  }
  return { value: values };
}

// "YYYY-MM-DD" cộng thêm số năm (có thể âm)
function shiftYears(day, years) {
  const [year, month, date] = day.split('-').map(Number);
  return new Date(Date.UTC(year + years, month - 1, date)).toISOString().slice(0, 10);
}

// Ngày sinh: bỏ trống -> null; tuổi phải từ MIN_AGE đến MAX_AGE
function parseBirthDate(raw, today) {
  if (isBlank(raw)) return { value: null };
  const parsed = parseDateOnly(raw, 'Ngày sinh');
  if (parsed.error) return parsed;
  if (parsed.value > shiftYears(today, -MIN_AGE)) return { error: `Bạn phải đủ ${MIN_AGE} tuổi` };
  if (parsed.value <= shiftYears(today, -MAX_AGE - 1)) return { error: 'Ngày sinh không hợp lệ' };
  return { value: new Date(`${parsed.value}T00:00:00.000Z`) };
}

// Giờ nhận liên hệ: bỏ trống -> null; giờ bắt đầu phải trước giờ kết thúc. Lưu dạng "08:00-21:00"
function parseContactHours(raw) {
  if (isBlank(raw)) return { value: null };
  const match = typeof raw === 'string' ? CONTACT_HOURS_REGEX.exec(raw.trim()) : null;
  if (!match) return { error: 'Giờ nhận liên hệ phải có dạng 08:00-21:00' };
  const from = `${match[1]}:${match[2]}`;
  const to = `${match[3]}:${match[4]}`;
  if (from >= to) return { error: 'Giờ bắt đầu phải trước giờ kết thúc' };
  return { value: `${from}-${to}` };
}

// Nhu cầu thuê trả về client: chưa lưu lần nào thì mọi mục là null
function toPreferenceView(preference) {
  return {
    minPrice: preference?.minPrice ?? null,
    maxPrice: preference?.maxPrice ?? null,
    province: preference?.province ?? null,
    ward: preference?.ward ?? null,
    minArea: preference?.minArea ?? null,
    amenityIds: preference ? preference.amenities.map((item) => item.amenityId) : [],
    moveInDate: toDay(preference?.moveInDate ?? null),
    updatedAt: preference?.updatedAt ?? null,
  };
}

// Nghiệp vụ hồ sơ cá nhân (sơ đồ lớp UC-10) và quản lý tài khoản của Admin (UC-08)
class UserService {
  constructor(userRepo) {
    this.userRepository = userRepo;
  }

  // UC-10 bước 2-5: lấy thông tin hồ sơ (kèm thói quen sinh hoạt)
  async getProfile(userId) {
    const user = await this.userRepository.findProfile(userId);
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

  // Gom lỗi theo từng trường; có lỗi thì ném AppError 400.
  // Trả về { changes, habits }: các cột cần đổi và danh sách thói quen mới (undefined = không đổi).
  // Nghề nghiệp, thói quen chỉ người thuê có; giờ nhận liên hệ chỉ chủ trọ có.
  validateProfile(data, role) {
    const errors = {};
    for (const [field, message] of Object.entries(LOCKED_FIELDS)) {
      if (field in data) errors[field] = message;
    }
    const nameError = fullNameError(data.fullName);
    if (nameError) errors.fullName = nameError;
    const phoneErr = phoneError(data.phone);
    if (phoneErr) errors.phone = phoneErr;

    const onlyFor = (field, allowedRole, message) => {
      if (field in data && role !== allowedRole) errors[field] = message;
      return field in data && role === allowedRole;
    };
    const results = {};
    if ('gender' in data) {
      results.gender = parseOptionalEnum(data.gender, GENDERS, 'Giới tính chỉ được là MALE, FEMALE, OTHER hoặc UNDISCLOSED');
    }
    if ('birthDate' in data) results.birthDate = parseBirthDate(data.birthDate, todayInVietnam());
    if ('bio' in data) results.bio = parseText(data.bio, 'Giới thiệu', { required: false, max: BIO_MAX_LENGTH });
    if (onlyFor('occupation', 'TENANT', 'Chỉ người thuê có mục nghề nghiệp')) {
      results.occupation = parseOptionalEnum(data.occupation, OCCUPATIONS, 'Nghề nghiệp chỉ được là STUDENT, EMPLOYEE, FREELANCER hoặc OTHER');
    }
    if (onlyFor('habits', 'TENANT', 'Chỉ người thuê có mục thói quen sinh hoạt')) {
      results.habits = parseEnumList(data.habits, HABITS, 'Thói quen sinh hoạt chỉ gồm NON_SMOKER, HAS_PET, LATE_NIGHT, COOKS');
    }
    if (onlyFor('contactHours', 'OWNER', 'Chỉ chủ trọ có mục giờ nhận liên hệ')) {
      results.contactHours = parseContactHours(data.contactHours);
    }
    const { values, errors: fieldErrors } = collect(results);
    Object.assign(errors, fieldErrors);

    if (Object.keys(errors).length > 0) throw new AppError(400, 'Dữ liệu không hợp lệ', errors);
    const { habits, ...extra } = values;
    return { changes: { fullName: data.fullName.trim(), phone: data.phone.trim(), ...extra }, habits };
  }

  // UC-10 bước 7-11: cập nhật họ tên, số điện thoại, các mục cá nhân hóa và (tùy chọn) ảnh đại diện vừa tải lên
  async updateProfile(userId, data, avatarFile) {
    try {
      const current = await this.userRepository.findById(userId);
      if (!current) throw new AppError(404, 'Không tìm thấy tài khoản');
      const { changes, habits } = this.validateProfile(data || {}, current.role);

      if (avatarFile) changes.avatar = AVATAR_URL_PREFIX + avatarFile.filename;
      const updated = await this.userRepository.updateProfile(userId, changes, habits);

      // Có ảnh mới thì xóa file ảnh cũ
      if (avatarFile) await removeAvatarFile(current.avatar);
      return toPublicUser(updated);
    } catch (err) {
      // Cập nhật thất bại thì xóa file vừa tải lên để không để lại rác
      if (avatarFile) await removeAvatarFile(AVATAR_URL_PREFIX + avatarFile.filename);
      throw err;
    }
  }

  // Nhu cầu thuê (chỉ người thuê): chưa lưu lần nào thì trả về các mục trống
  async getPreferences(userId) {
    return toPreferenceView(await this.userRepository.findPreference(userId));
  }

  // Kiểm tra nhu cầu thuê, gom lỗi theo từng trường. Mọi mục không bắt buộc; bỏ trống -> null.
  // Khu vực theo danh mục địa giới hiện hành (tỉnh/thành -> phường/xã).
  async validatePreferences(data) {
    const location = (raw, label) => parseText(raw, label, { required: false, max: PREFERENCE_LOCATION_MAX_LENGTH });
    // JSON gửi số (1500000) hoặc chuỗi ("1500000"); hàm parse đọc dạng chuỗi
    const asText = (raw) => (typeof raw === 'number' ? String(raw) : raw);
    const price = (raw, label) => parseOptionalNonNegative(asText(raw), label, { integer: true });
    const { values, errors } = collect({
      minPrice: price(data.minPrice, 'Ngân sách từ'),
      maxPrice: price(data.maxPrice, 'Ngân sách đến'),
      province: location(data.province, 'Tỉnh/thành phố'),
      ward: location(data.ward, 'Phường/xã'),
      minArea: parseOptionalNonNegative(asText(data.minArea), 'Diện tích tối thiểu'),
      amenityIds: parseIdList(data.amenityIds, 'Tiện ích'),
      moveInDate: isBlank(data.moveInDate) ? { value: null } : parseDateOnly(data.moveInDate, 'Ngày muốn vào ở'),
    });

    for (const field of ['minPrice', 'maxPrice']) {
      if (!errors[field] && values[field] > PREFERENCE_PRICE_MAX) errors[field] = 'Ngân sách tối đa 1 tỷ đồng';
    }
    if (!errors.minArea && values.minArea > PREFERENCE_AREA_MAX) errors.minArea = `Diện tích tối đa ${PREFERENCE_AREA_MAX} m²`;
    const bothSet = values.minPrice != null && values.maxPrice != null;
    if (!errors.minPrice && !errors.maxPrice && bothSet && values.minPrice > values.maxPrice) {
      errors.maxPrice = 'Ngân sách đến phải lớn hơn hoặc bằng ngân sách từ';
    }

    if (!errors.province && !errors.ward) {
      if (values.ward && !values.province) {
        errors.province = 'Chọn tỉnh/thành phố trước khi chọn phường/xã';
      } else if (values.province) {
        const address = locationService.checkAddress(values.province, values.ward);
        if (address.province) errors.province = address.province;
        else if (values.ward && address.ward) errors.ward = address.ward;
      }
    }

    if (!errors.moveInDate && values.moveInDate) {
      const today = todayInVietnam();
      if (values.moveInDate < today) errors.moveInDate = 'Ngày muốn vào ở không được ở trong quá khứ';
      else if (values.moveInDate > shiftYears(today, 1)) errors.moveInDate = 'Ngày muốn vào ở tối đa 1 năm kể từ hôm nay';
    }

    if (!errors.amenityIds && values.amenityIds.length > 0) {
      const found = await this.userRepository.findAmenityIds(values.amenityIds);
      if (found.length !== values.amenityIds.length) errors.amenityIds = 'Có tiện ích không tồn tại';
    }

    if (Object.keys(errors).length > 0) throw new AppError(400, 'Dữ liệu không hợp lệ', errors);
    return {
      ...values,
      minPrice: values.minPrice ?? null,
      maxPrice: values.maxPrice ?? null,
      minArea: values.minArea ?? null,
      moveInDate: values.moveInDate ? new Date(`${values.moveInDate}T00:00:00.000Z`) : null,
    };
  }

  // Lưu (tạo hoặc thay toàn bộ) nhu cầu thuê
  async updatePreferences(userId, data) {
    const { amenityIds, ...fields } = await this.validatePreferences(data || {});
    return toPreferenceView(await this.userRepository.savePreference(userId, fields, amenityIds));
  }
}

module.exports = new UserService(userRepository);
