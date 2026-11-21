const propertyRepository = require('../repositories/PropertyRepository');
const locationService = require('./LocationService');
const AppError = require('../utils/AppError');
const { toRoomView } = require('../utils/roomView');
const { parseId, assertFound, assertOwner } = require('../utils/ownership');
const { parseText, parseInteger, collect, LONG_TEXT_MAX_LENGTH } = require('../utils/validators');

const SERVICE_FEE_MAX_COUNT = 20;
const NOT_FOUND = 'Không tìm thấy nhà trọ';
// Các trường địa chỉ: đổi thì tin đã duyệt phải duyệt lại, và không được đổi khi đang có hợp đồng
const LOCATION_FIELDS = ['address', 'ward', 'district', 'province'];

// Nghiệp vụ nhà trọ của người cho thuê (tạo nhà trọ trước khi thêm phòng, đăng tin)
class PropertyService {
  constructor(propertyRepo) {
    this.propertyRepository = propertyRepo;
  }

  // Kiểm tra từng phí dịch vụ { name, price, unit }; trả về { value } hoặc { error }
  parseServiceFees(raw) {
    if (raw === undefined || raw === null) return { value: [] };
    if (!Array.isArray(raw)) return { error: 'Phí dịch vụ phải là danh sách' };
    if (raw.length > SERVICE_FEE_MAX_COUNT) return { error: `Tối đa ${SERVICE_FEE_MAX_COUNT} phí dịch vụ` };
    const fees = [];
    for (const [index, fee] of raw.entries()) {
      const { values, errors } = collect({
        name: parseText(fee?.name, 'Tên phí'),
        price: parseInteger(fee?.price, 'Giá phí', 0),
        unit: parseText(fee?.unit, 'Đơn vị tính'),
      });
      const firstError = Object.values(errors)[0];
      if (firstError) return { error: `Phí dịch vụ thứ ${index + 1}: ${firstError}` };
      fees.push(values);
    }
    return { value: fees };
  }

  // Trả về dữ liệu đã chuẩn hóa; sai thì ném AppError 400 kèm lỗi theo từng trường.
  // current: nhà trọ đang sửa. Địa chỉ lưu theo đơn vị hành chính cũ (trước 07/2025) mà chủ trọ giữ nguyên
  // tỉnh/phường thì không bắt chọn lại, để vẫn sửa được giá điện nước khi đang có hợp đồng hiệu lực.
  validateProperty(data, current = null) {
    const { values, errors } = collect({
      name: parseText(data.name, 'Tên nhà trọ'),
      address: parseText(data.address, 'Địa chỉ'),
      province: parseText(data.province, 'Tỉnh/thành phố'),
      // Địa giới sau sáp nhập 01/07/2025 không còn quận/huyện: bỏ trống (chỉ địa chỉ cũ mới có)
      district: parseText(data.district, 'Quận/huyện', { required: false, max: 100 }),
      ward: parseText(data.ward, 'Phường/xã'),
      description: parseText(data.description, 'Mô tả', { required: false, max: LONG_TEXT_MAX_LENGTH }),
      electricPrice: parseInteger(data.electricPrice, 'Giá điện', 0),
      waterPrice: parseInteger(data.waterPrice, 'Giá nước', 0),
      serviceFees: this.parseServiceFees(data.serviceFees),
    });
    // Tỉnh và phường phải có trong danh mục địa giới hiện hành, phường thuộc đúng tỉnh
    const keepsAddress = current && values.province === current.province && values.ward === current.ward;
    if (!errors.province && !errors.ward && !keepsAddress) {
      const address = locationService.checkAddress(values.province, values.ward);
      if (address.province) errors.province = address.province;
      if (address.ward) errors.ward = address.ward;
    }
    if (Object.keys(errors).length > 0) throw new AppError(400, 'Dữ liệu không hợp lệ', errors);
    return values;
  }

  async createProperty(ownerId, data) {
    const { serviceFees, ...property } = this.validateProperty(data || {});
    return this.propertyRepository.create(ownerId, property, serviceFees);
  }

  // UC-19: sửa nhà trọ (tên, địa chỉ, giá điện nước, mô tả, phí dịch vụ).
  // Đổi địa chỉ: chặn nếu nhà trọ đang có hợp đồng hiệu lực (trang hợp đồng hiển thị địa chỉ hiện tại);
  // nếu được đổi thì tin đã duyệt của các phòng trong nhà trọ quay về chờ duyệt.
  // Giá điện nước, phí dịch vụ đổi thì áp dụng cho các hóa đơn lập sau đó.
  async updateProperty(rawId, ownerId, data) {
    const property = assertFound(await this.propertyRepository.findById(parseId(rawId, NOT_FOUND)), NOT_FOUND);
    assertOwner(property.ownerId, ownerId, 'Bạn không có quyền sửa nhà trọ này');
    const { serviceFees, ...fields } = this.validateProperty(data || {}, property);

    const locationChanged = LOCATION_FIELDS.some((field) => fields[field] !== property[field]);
    if (locationChanged && (await this.propertyRepository.countActiveContracts(property.id)) > 0) {
      throw new AppError(409, 'Nhà trọ đang có hợp đồng hiệu lực, không thể đổi địa chỉ. Hãy kết thúc hợp đồng trước.');
    }
    return this.propertyRepository.update(property.id, fields, serviceFees, { resetApprovedPosts: locationChanged });
  }

  async listByOwner(ownerId) {
    const properties = await this.propertyRepository.findByOwner(ownerId);
    return properties.map((property) => ({ ...property, rooms: property.rooms.map(toRoomView) }));
  }
}

module.exports = new PropertyService(propertyRepository);
