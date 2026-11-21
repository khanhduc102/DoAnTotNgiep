const locationRepository = require('../repositories/LocationRepository');
const AppError = require('../utils/AppError');

const PROVINCE_NOT_FOUND = 'Không tìm thấy tỉnh/thành phố';

// Nghiệp vụ địa giới hành chính (sau sáp nhập 01/07/2025: tỉnh/thành -> phường/xã, không còn quận/huyện).
// Dùng cho ô chọn địa chỉ khi tạo / sửa nhà trọ và kiểm tra địa chỉ hợp lệ.
class LocationService {
  constructor(locationRepo) {
    this.locationRepository = locationRepo;
  }

  listProvinces() {
    return this.locationRepository.findProvinces();
  }

  // Phường/xã của một tỉnh theo mã; mã sai hoặc không có -> 404
  listWards(rawCode) {
    const code = Number(rawCode);
    const province = Number.isSafeInteger(code) ? this.locationRepository.findProvinceByCode(code) : null;
    if (!province) throw new AppError(404, PROVINCE_NOT_FOUND);
    return province.wards.map(({ code: wardCode, name }) => ({ code: wardCode, name }));
  }

  // Kiểm tra tên tỉnh và phường (đã trim) có trong danh mục và phường thuộc đúng tỉnh.
  // Trả về { province, ward } (lỗi theo từng trường, null nếu đúng) để ghép vào lỗi của form.
  checkAddress(provinceName, wardName) {
    const errors = { province: null, ward: null };
    const province = this.locationRepository.findProvinceByName(provinceName);
    if (!province) {
      errors.province = 'Tỉnh/thành phố không có trong danh sách đơn vị hành chính hiện hành';
      return errors;
    }
    if (!province.wards.some((ward) => ward.name === wardName)) {
      errors.ward = `Phường/xã không thuộc ${province.name}`;
    }
    return errors;
  }
}

module.exports = new LocationService(locationRepository);
