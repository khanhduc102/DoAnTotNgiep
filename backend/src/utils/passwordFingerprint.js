const crypto = require('crypto');

// "Dấu vân tay" ngắn của hash mật khẩu, gắn vào token đăng nhập (claim pwd).
// Đổi mật khẩu (quên mật khẩu, UC-17) -> hash đổi -> dấu vân tay đổi -> mọi token cũ bị từ chối.
// Không lộ mật khẩu hay hash: chỉ là 16 ký tự đầu của SHA-256(hash).
function passwordFingerprint(passwordHash) {
  return crypto.createHash('sha256').update(String(passwordHash)).digest('hex').slice(0, 16);
}

module.exports = passwordFingerprint;
