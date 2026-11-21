const units = require('../data/vn-units-2025.json');

// Truy cập danh mục địa giới hành chính Việt Nam sau sáp nhập 01/07/2025 (34 tỉnh/thành -> 3.321 phường/xã).
// Dữ liệu tĩnh trong src/data/vn-units-2025.json (nguồn và ngày tải ghi trong file), nạp một lần vào bộ nhớ.
class LocationRepository {
  constructor(data) {
    this.provinces = data.provinces;
    this.byCode = new Map(this.provinces.map((province) => [province.code, province]));
    this.byName = new Map(this.provinces.map((province) => [province.name, province]));
  }

  // Danh sách tỉnh/thành (không kèm phường/xã), theo thứ tự trong dữ liệu gốc (Bắc -> Nam)
  findProvinces() {
    return this.provinces.map(({ code, name }) => ({ code, name }));
  }

  findProvinceByCode(code) {
    return this.byCode.get(code) ?? null;
  }

  findProvinceByName(name) {
    return this.byName.get(name) ?? null;
  }
}

module.exports = new LocationRepository(units);
