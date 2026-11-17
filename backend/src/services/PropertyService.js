const propertyRepository = require('../repositories/PropertyRepository');
const AppError = require('../utils/AppError');
const { toRoomView } = require('../utils/roomView');
const { parseText, parseInteger, collect, LONG_TEXT_MAX_LENGTH } = require('../utils/validators');

const SERVICE_FEE_MAX_COUNT = 20;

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

  // Trả về dữ liệu đã chuẩn hóa; sai thì ném AppError 400 kèm lỗi theo từng trường
  validateProperty(data) {
    const { values, errors } = collect({
      name: parseText(data.name, 'Tên nhà trọ'),
      address: parseText(data.address, 'Địa chỉ'),
      province: parseText(data.province, 'Tỉnh/thành phố'),
      district: parseText(data.district, 'Quận/huyện'),
      ward: parseText(data.ward, 'Phường/xã'),
      description: parseText(data.description, 'Mô tả', { required: false, max: LONG_TEXT_MAX_LENGTH }),
      electricPrice: parseInteger(data.electricPrice, 'Giá điện', 0),
      waterPrice: parseInteger(data.waterPrice, 'Giá nước', 0),
      serviceFees: this.parseServiceFees(data.serviceFees),
    });
    if (Object.keys(errors).length > 0) throw new AppError(400, 'Dữ liệu không hợp lệ', errors);
    return values;
  }

  async createProperty(ownerId, data) {
    const { serviceFees, ...property } = this.validateProperty(data || {});
    return this.propertyRepository.create(ownerId, property, serviceFees);
  }

  async listByOwner(ownerId) {
    const properties = await this.propertyRepository.findByOwner(ownerId);
    return properties.map((property) => ({ ...property, rooms: property.rooms.map(toRoomView) }));
  }
}

module.exports = new PropertyService(propertyRepository);
