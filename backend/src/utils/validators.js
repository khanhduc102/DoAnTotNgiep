// Quy tắc kiểm tra dùng chung cho các Service.
// Nhóm 1 (UC-01, UC-10): mỗi hàm trả về thông báo lỗi, hoặc null nếu hợp lệ.
// Nhóm 2 (UC-15, UC-16): đọc giá trị từ JSON hoặc form multipart (luôn là chuỗi),
// trả về { value } nếu hợp lệ hoặc { error } nếu sai.
const PHONE_REGEX = /^0\d{9}$/;
const FULL_NAME_MAX_LENGTH = 100;
const TEXT_MAX_LENGTH = 191;
const LONG_TEXT_MAX_LENGTH = 5000;

function fullNameError(value) {
  if (typeof value !== 'string' || !value.trim()) return 'Họ tên không được để trống';
  if (value.trim().length > FULL_NAME_MAX_LENGTH) return `Họ tên tối đa ${FULL_NAME_MAX_LENGTH} ký tự`;
  return null;
}

function phoneError(value) {
  if (typeof value !== 'string' || !PHONE_REGEX.test(value.trim())) {
    return 'Số điện thoại phải gồm 10 chữ số và bắt đầu bằng 0';
  }
  return null;
}

const isBlank = (raw) => raw === undefined || raw === null || (typeof raw === 'string' && !raw.trim());

// Chuỗi đã trim; required = false thì cho phép bỏ trống (trả về null)
function parseText(raw, label, { required = true, max = TEXT_MAX_LENGTH } = {}) {
  if (isBlank(raw)) return required ? { error: `${label} không được để trống` } : { value: null };
  if (typeof raw !== 'string') return { error: `${label} không hợp lệ` };
  const value = raw.trim();
  if (value.length > max) return { error: `${label} tối đa ${max} ký tự` };
  return { value };
}

// Số nguyên >= min (min = 1: số dương, min = 0: không âm)
function parseInteger(raw, label, min) {
  if (isBlank(raw)) return { error: `${label} không được để trống` };
  const text = typeof raw === 'string' ? raw.trim() : raw;
  const value = typeof text === 'number' ? text : /^-?\d+$/.test(text) ? Number(text) : NaN;
  if (!Number.isSafeInteger(value)) return { error: `${label} phải là số nguyên` };
  if (value < min) return { error: min > 0 ? `${label} phải là số dương` : `${label} không được âm` };
  return { value };
}

// Số thực dương (vd diện tích 25.5)
function parsePositiveNumber(raw, label) {
  if (isBlank(raw)) return { error: `${label} không được để trống` };
  const text = typeof raw === 'string' ? raw.trim() : raw;
  const value = typeof text === 'number' ? text : /^-?\d+(\.\d+)?$/.test(text) ? Number(text) : NaN;
  if (!Number.isFinite(value)) return { error: `${label} phải là số` };
  if (value <= 0) return { error: `${label} phải là số dương` };
  return { value };
}

// Số không âm tùy chọn (tham số lọc trên URL): bỏ trống -> { value: undefined } nghĩa là không giới hạn
function parseOptionalNonNegative(raw, label, { integer = false } = {}) {
  if (isBlank(raw)) return { value: undefined };
  const text = typeof raw === 'string' ? raw.trim() : raw;
  const pattern = integer ? /^\d+$/ : /^\d+(\.\d+)?$/;
  if (typeof text !== 'string' || !pattern.test(text)) {
    return { error: integer ? `${label} phải là số nguyên không âm` : `${label} phải là số không âm` };
  }
  const value = Number(text);
  if (!Number.isFinite(value) || (integer && !Number.isSafeInteger(value))) return { error: `${label} quá lớn` };
  return { value };
}

// Danh sách id: mảng [1, 2], chuỗi JSON "[1,2]", chuỗi "1,2" hoặc trường lặp lại trong form
function parseIdList(raw, label) {
  if (isBlank(raw)) return { value: [] };
  let items = raw;
  if (typeof raw === 'string') {
    const text = raw.trim();
    try {
      items = text.startsWith('[') ? JSON.parse(text) : text.split(',');
    } catch {
      return { error: `${label} không hợp lệ` };
    }
  }
  if (!Array.isArray(items)) return { error: `${label} không hợp lệ` };
  const ids = [];
  for (const item of items) {
    const parsed = parseInteger(item, label, 1);
    if (parsed.error) return { error: `${label} chỉ gồm các id là số nguyên dương` };
    if (!ids.includes(parsed.value)) ids.push(parsed.value);
  }
  return { value: ids };
}

// Ngày dạng "YYYY-MM-DD" (vd ngày dự kiến vào ở, UC-03); phải là ngày có thật. Trả về chính chuỗi đó.
function parseDateOnly(raw, label) {
  if (isBlank(raw)) return { error: `${label} không được để trống` };
  if (typeof raw !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(raw.trim())) {
    return { error: `${label} phải có dạng YYYY-MM-DD` };
  }
  const text = raw.trim();
  const [year, month, day] = text.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return { error: `${label} không phải ngày hợp lệ` };
  }
  return { value: text };
}

// Gom kết quả của các hàm parse*: { values, errors }
function collect(results) {
  const values = {};
  const errors = {};
  for (const [field, result] of Object.entries(results)) {
    if (result.error) errors[field] = result.error;
    else values[field] = result.value;
  }
  return { values, errors };
}

module.exports = {
  fullNameError,
  phoneError,
  parseText,
  parseInteger,
  parsePositiveNumber,
  parseOptionalNonNegative,
  parseIdList,
  parseDateOnly,
  collect,
  LONG_TEXT_MAX_LENGTH,
};
