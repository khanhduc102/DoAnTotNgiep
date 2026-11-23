const fs = require('fs');
const path = require('path');

// Ảnh lưu tại backend/uploads, phục vụ tĩnh ở /uploads (xem app.js).
// UPLOAD_DIR đổi thư mục lưu (bộ kiểm thử dùng backend/uploads-test để không lẫn ảnh thật).
const UPLOAD_ROOT = process.env.UPLOAD_DIR ? path.resolve(process.env.UPLOAD_DIR) : path.join(__dirname, '..', '..', 'uploads');
const AVATAR_DIR = path.join(UPLOAD_ROOT, 'avatars');
const AVATAR_URL_PREFIX = '/uploads/avatars/';
const ROOM_IMAGE_DIR = path.join(UPLOAD_ROOT, 'rooms');
const ROOM_IMAGE_URL_PREFIX = '/uploads/rooms/';
// Số ảnh tối đa của một phòng (uploadMiddleware và RoomService cùng dùng)
const ROOM_IMAGE_MAX_COUNT = 10;
// UC-21: ảnh thực tế kèm đánh giá phòng
const REVIEW_IMAGE_DIR = path.join(UPLOAD_ROOT, 'reviews');
const REVIEW_IMAGE_URL_PREFIX = '/uploads/reviews/';
const REVIEW_IMAGE_MAX_COUNT = 5;

// Đường dẫn lưu trong DB -> thư mục chứa file
const FOLDERS = [
  [AVATAR_URL_PREFIX, AVATAR_DIR],
  [ROOM_IMAGE_URL_PREFIX, ROOM_IMAGE_DIR],
  [REVIEW_IMAGE_URL_PREFIX, REVIEW_IMAGE_DIR],
];

for (const [, dir] of FOLDERS) fs.mkdirSync(dir, { recursive: true });

// Xóa file ảnh theo đường dẫn lưu trong DB, bỏ qua nếu không phải ảnh do server lưu
async function removeUploadedFile(fileUrl) {
  if (!fileUrl) return;
  const folder = FOLDERS.find(([prefix]) => fileUrl.startsWith(prefix));
  if (!folder) return;
  await fs.promises.unlink(path.join(folder[1], path.basename(fileUrl))).catch(() => {});
}

module.exports = {
  UPLOAD_ROOT,
  AVATAR_DIR,
  AVATAR_URL_PREFIX,
  ROOM_IMAGE_DIR,
  ROOM_IMAGE_URL_PREFIX,
  ROOM_IMAGE_MAX_COUNT,
  REVIEW_IMAGE_DIR,
  REVIEW_IMAGE_URL_PREFIX,
  REVIEW_IMAGE_MAX_COUNT,
  removeUploadedFile,
  // Tên cũ, UserService (UC-10) đang dùng
  removeAvatarFile: removeUploadedFile,
};
