const multer = require('multer');
const AppError = require('../utils/AppError');
const { AVATAR_DIR, ROOM_IMAGE_DIR, ROOM_IMAGE_MAX_COUNT, REVIEW_IMAGE_DIR, REVIEW_IMAGE_MAX_COUNT } = require('../utils/fileStorage');

// Kiểu file được nhận -> đuôi file khi lưu
const IMAGE_TYPES = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

const AVATAR_MAX_SIZE = 2 * 1024 * 1024;
const ROOM_IMAGE_MAX_SIZE = 5 * 1024 * 1024;

// Chỉ nhận ảnh JPG/PNG/WEBP; sai kiểu thì báo lỗi 400 ở đúng trường
function imageFilter(field, message) {
  return (req, file, cb) => {
    if (IMAGE_TYPES[file.mimetype]) return cb(null, true);
    return cb(new AppError(400, message, { [field]: message }));
  };
}

// Nhận 1 file ở trường "avatar" của form multipart; request JSON thì bỏ qua
const uploadAvatar = multer({
  storage: multer.diskStorage({
    destination: AVATAR_DIR,
    filename: (req, file, cb) => cb(null, `avatar-${req.user.id}-${Date.now()}${IMAGE_TYPES[file.mimetype]}`),
  }),
  limits: { fileSize: AVATAR_MAX_SIZE, files: 1 },
  fileFilter: imageFilter('avatar', 'Ảnh đại diện chỉ nhận JPG, PNG hoặc WEBP'),
}).single('avatar');

// Nhận tối đa 10 ảnh phòng ở trường "images" (UC-15); tên file gồm id chủ trọ, thời điểm và số ngẫu nhiên
const uploadRoomImages = multer({
  storage: multer.diskStorage({
    destination: ROOM_IMAGE_DIR,
    filename: (req, file, cb) => {
      const random = Math.floor(Math.random() * 1e6);
      cb(null, `room-${req.user.id}-${Date.now()}-${random}${IMAGE_TYPES[file.mimetype]}`);
    },
  }),
  limits: { fileSize: ROOM_IMAGE_MAX_SIZE, files: ROOM_IMAGE_MAX_COUNT },
  fileFilter: imageFilter('images', 'Ảnh phòng chỉ nhận JPG, PNG hoặc WEBP'),
}).array('images', ROOM_IMAGE_MAX_COUNT);

// UC-21: tối đa 5 ảnh thực tế ở trường "photos" khi đánh giá phòng (khác tên trường với ảnh phòng để báo lỗi đúng)
const uploadReviewPhotos = multer({
  storage: multer.diskStorage({
    destination: REVIEW_IMAGE_DIR,
    filename: (req, file, cb) => {
      const random = Math.floor(Math.random() * 1e6);
      cb(null, `review-${req.user.id}-${Date.now()}-${random}${IMAGE_TYPES[file.mimetype]}`);
    },
  }),
  limits: { fileSize: ROOM_IMAGE_MAX_SIZE, files: REVIEW_IMAGE_MAX_COUNT },
  fileFilter: imageFilter('photos', 'Ảnh thực tế chỉ nhận JPG, PNG hoặc WEBP'),
}).array('photos', REVIEW_IMAGE_MAX_COUNT);

// Thông báo cho lỗi của multer theo từng trường upload (errorHandler dùng)
const UPLOAD_LIMIT_MESSAGES = {
  avatar: { size: 'Ảnh đại diện tối đa 2 MB', count: 'Chỉ được tải lên 1 ảnh đại diện' },
  images: { size: 'Mỗi ảnh phòng tối đa 5 MB', count: `Tối đa ${ROOM_IMAGE_MAX_COUNT} ảnh mỗi phòng` },
  photos: { size: 'Mỗi ảnh thực tế tối đa 5 MB', count: `Tối đa ${REVIEW_IMAGE_MAX_COUNT} ảnh mỗi đánh giá` },
};

module.exports = { uploadAvatar, uploadRoomImages, uploadReviewPhotos, UPLOAD_LIMIT_MESSAGES };
