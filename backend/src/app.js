const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const routes = require('./routes');
const { notFound, errorHandler } = require('./middlewares/errorHandler');
const { UPLOAD_ROOT } = require('./utils/fileStorage');

const app = express();

// Chạy sau reverse proxy (nginx trong Docker): TRUST_PROXY = số proxy đứng trước, để lấy đúng IP người dùng
// (giới hạn số lần đăng nhập tính theo IP). Không đặt = gọi thẳng, không tin header X-Forwarded-For.
const proxyHops = Number(process.env.TRUST_PROXY);
if (Number.isInteger(proxyHops) && proxyHops > 0) app.set('trust proxy', proxyHops);

// Header bảo mật (ẩn X-Powered-By, nosniff, HSTS...). Ảnh /uploads được trang frontend ở origin khác
// (vd localhost:5173 khi dev) nhúng vào nên cho phép tải chéo origin.
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

// CLIENT_URL: một hoặc nhiều địa chỉ frontend, phân tách bằng dấu phẩy
const allowedOrigins = (process.env.CLIENT_URL || '')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean);
app.use(cors({ origin: allowedOrigins.length > 0 ? allowedOrigins : '*' }));
app.use(express.json());

// Ảnh đã tải lên (ảnh đại diện, ảnh phòng)
app.use('/uploads', express.static(UPLOAD_ROOT));
app.use('/api', routes);

app.use(notFound);
app.use(errorHandler);

module.exports = app;
