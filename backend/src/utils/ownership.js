const AppError = require('./AppError');

// Kiểm tra tài nguyên theo id trên URL và quyền sở hữu (dùng ở tầng Service):
// id sai hoặc không tìm thấy -> 404, không phải của người đang đăng nhập -> 403

function parseId(raw, notFoundMessage) {
  const id = Number(raw);
  if (!Number.isSafeInteger(id) || id < 1) throw new AppError(404, notFoundMessage);
  return id;
}

function assertFound(resource, notFoundMessage) {
  if (!resource) throw new AppError(404, notFoundMessage);
  return resource;
}

function assertOwner(ownerId, userId, message) {
  if (ownerId !== userId) throw new AppError(403, message);
}

module.exports = { parseId, assertFound, assertOwner };
