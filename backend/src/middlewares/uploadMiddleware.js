const fs = require('fs');
const multer = require('multer');
const AppError = require('../utils/AppError');
const { AVATAR_DIR, ROOM_IMAGE_DIR, ROOM_IMAGE_MAX_COUNT, REVIEW_IMAGE_DIR, REVIEW_IMAGE_MAX_COUNT } = require('../utils/fileStorage');

// Kiểu file được nhận -> đuôi file khi lưu
const IMAGE_TYPES = { 'image/jpeg': '.jpg', 'image/png': '.png', 'image/webp': '.webp' };

const AVATAR_MAX_SIZE = 2 * 1024 * 1024;
const ROOM_IMAGE_MAX_SIZE = 5 * 1024 * 1024;

// Câu báo khi file không phải ảnh JPG/PNG/WEBP, theo trường upload
const TYPE_MESSAGES = {
  avatar: 'Ảnh đại diện chỉ nhận JPG, PNG hoặc WEBP',
  images: 'Ảnh phòng chỉ nhận JPG, PNG hoặc WEBP',
  photos: 'Ảnh thực tế chỉ nhận JPG, PNG hoặc WEBP',
};

const badImage = (field) => new AppError(400, TYPE_MESSAGES[field], { [field]: TYPE_MESSAGES[field] });

// Bước 1 (trước khi lưu): loại file trình duyệt khai báo phải là JPG/PNG/WEBP
function imageFilter(field) {
  return (req, file, cb) => (IMAGE_TYPES[file.mimetype] ? cb(null, true) : cb(badImage(field)));
}

// Vài byte đầu của file ảnh thật: PNG, JPEG, WebP ("RIFF" .... "WEBP")
const PNG_SIGNATURE = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
function isImageContent(head) {
  if (head.subarray(0, 8).equals(PNG_SIGNATURE)) return true;
  if (head.length >= 3 && head[0] === 0xff && head[1] === 0xd8 && head[2] === 0xff) return true;
  return head.length >= 12 && head.toString('latin1', 0, 4) === 'RIFF' && head.toString('latin1', 8, 12) === 'WEBP';
}

async function readHead(filePath) {
  const handle = await fs.promises.open(filePath, 'r');
  try {
    const buffer = Buffer.alloc(12);
    const { bytesRead } = await handle.read(buffer, 0, 12, 0);
    return buffer.subarray(0, bytesRead);
  } finally {
    await handle.close();
  }
}

// Bước 2 (sau khi multer lưu): nội dung file phải đúng là ảnh, không chỉ tin loại file khai báo.
// Chỉ cần là một trong 3 loại ảnh (ảnh WebP bị đặt đuôi .jpg vẫn nhận, trình duyệt vẫn hiện đúng).
// Có file không phải ảnh thì xóa mọi file của request rồi báo lỗi 400 ở đúng trường.
function withContentCheck(upload, field) {
  return (req, res, next) => {
    upload(req, res, async (err) => {
      if (err) return next(err);
      const files = req.file ? [req.file] : Array.isArray(req.files) ? req.files : [];
      try {
        const heads = await Promise.all(files.map((file) => readHead(file.path)));
        if (heads.every(isImageContent)) return next();
        await Promise.all(files.map((file) => fs.promises.unlink(file.path).catch(() => {})));
        return next(badImage(field));
      } catch (error) {
        return next(error);
      }
    });
  };
}

// Nhận 1 file ở trường "avatar" của form multipart; request JSON thì bỏ qua
const uploadAvatar = withContentCheck(multer({
  storage: multer.diskStorage({
    destination: AVATAR_DIR,
    filename: (req, file, cb) => cb(null, `avatar-${req.user.id}-${Date.now()}${IMAGE_TYPES[file.mimetype]}`),
  }),
  limits: { fileSize: AVATAR_MAX_SIZE, files: 1 },
  fileFilter: imageFilter('avatar'),
}).single('avatar'), 'avatar');

// Nhận tối đa 10 ảnh phòng ở trường "images" (UC-15); tên file gồm id chủ trọ, thời điểm và số ngẫu nhiên
const uploadRoomImages = withContentCheck(multer({
  storage: multer.diskStorage({
    destination: ROOM_IMAGE_DIR,
    filename: (req, file, cb) => {
      const random = Math.floor(Math.random() * 1e6);
      cb(null, `room-${req.user.id}-${Date.now()}-${random}${IMAGE_TYPES[file.mimetype]}`);
    },
  }),
  limits: { fileSize: ROOM_IMAGE_MAX_SIZE, files: ROOM_IMAGE_MAX_COUNT },
  fileFilter: imageFilter('images'),
}).array('images', ROOM_IMAGE_MAX_COUNT), 'images');

// UC-21: tối đa 5 ảnh thực tế ở trường "photos" khi đánh giá phòng (khác tên trường với ảnh phòng để báo lỗi đúng)
const uploadReviewPhotos = withContentCheck(multer({
  storage: multer.diskStorage({
    destination: REVIEW_IMAGE_DIR,
    filename: (req, file, cb) => {
      const random = Math.floor(Math.random() * 1e6);
      cb(null, `review-${req.user.id}-${Date.now()}-${random}${IMAGE_TYPES[file.mimetype]}`);
    },
  }),
  limits: { fileSize: ROOM_IMAGE_MAX_SIZE, files: REVIEW_IMAGE_MAX_COUNT },
  fileFilter: imageFilter('photos'),
}).array('photos', REVIEW_IMAGE_MAX_COUNT), 'photos');

// Thông báo cho lỗi của multer theo từng trường upload (errorHandler dùng)
const UPLOAD_LIMIT_MESSAGES = {
  avatar: { size: 'Ảnh đại diện tối đa 2 MB', count: 'Chỉ được tải lên 1 ảnh đại diện' },
  images: { size: 'Mỗi ảnh phòng tối đa 5 MB', count: `Tối đa ${ROOM_IMAGE_MAX_COUNT} ảnh mỗi phòng` },
  photos: { size: 'Mỗi ảnh thực tế tối đa 5 MB', count: `Tối đa ${REVIEW_IMAGE_MAX_COUNT} ảnh mỗi đánh giá` },
};

module.exports = { uploadAvatar, uploadRoomImages, uploadReviewPhotos, UPLOAD_LIMIT_MESSAGES };
