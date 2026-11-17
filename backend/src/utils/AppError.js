// Lỗi nghiệp vụ có kèm HTTP status, Service ném ra để errorHandler trả về client.
// errors (tùy chọn): lỗi theo từng trường, vd { phone: 'Số điện thoại không hợp lệ' }
class AppError extends Error {
  constructor(statusCode, message, errors) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
  }
}

module.exports = AppError;
