// Bỏ mật khẩu trước khi trả user về client
function toPublicUser(user) {
  const { password, ...rest } = user;
  return rest;
}

module.exports = toPublicUser;
