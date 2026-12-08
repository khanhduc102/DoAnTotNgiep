# DUCHOME — Website cho thuê phòng trọ, căn hộ

![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=white)
![Express](https://img.shields.io/badge/Express-5-000000?logo=express&logoColor=white)
![Prisma](https://img.shields.io/badge/Prisma-6.19-2D3748?logo=prisma&logoColor=white)
![MySQL](https://img.shields.io/badge/MySQL-8-4479A1?logo=mysql&logoColor=white)
![Docker](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)

DUCHOME là đồ án tốt nghiệp: một website cho thuê phòng trọ dùng chung cho 3 vai trò.

- **Người thuê** tìm phòng theo khu vực, giá, diện tích, tiện ích hoặc gõ một câu cho trợ lý.
- Họ gửi yêu cầu thuê, rồi xem hợp đồng và hóa đơn ngay trên web.
- **Chủ trọ** đăng tin và duyệt yêu cầu. Hệ thống tự tạo hợp đồng.
- Chủ trọ lập hóa đơn điện nước hằng tháng và theo dõi công nợ.
- **Quản trị viên** kiểm duyệt tin đăng và quản lý tài khoản.

## Ảnh giao diện

| Trang chủ | Tìm phòng với bộ lọc |
|---|---|
| ![Trang chủ](docs/screenshots/trang-chu-moi/trang-chu-1440.png) | ![Tìm phòng](docs/screenshots/bo-loc/tim-phong-bo-loc-1280.jpg) |
| **Chi tiết phòng** | **Phòng của tôi (chủ trọ)** |
| ![Chi tiết phòng](docs/screenshots/ui/after/chi-tiet-phong-1280.jpg) | ![Phòng của tôi](docs/screenshots/uc20/phong-cua-toi-1280.jpg) |
| **Thống kê kinh doanh** | **Bình luận và đánh giá** |
| ![Thống kê](docs/screenshots/ui/after/thong-ke-chu-tro-1280.jpg) | ![Bình luận](docs/screenshots/uc21/binh-luan-tra-loi-1280.jpg) |

Ảnh chụp bằng dữ liệu kiểm thử; tên, số điện thoại và địa chỉ trong ảnh là dữ liệu giả.

## Tính năng

Hệ thống có 23 use case (UC-01 → UC-23).

**Mọi người dùng**
- Đăng ký (UC-01).
- Đăng nhập (UC-02).
- Quên mật khẩu (UC-17): nhận liên kết đặt lại qua email.
- Đổi mật khẩu (UC-22).
- Cập nhật hồ sơ (UC-10).

**Khách và người thuê (TENANT)**
- Tìm phòng (UC-11): lọc theo tỉnh, phường, giá, diện tích, số người ở và tiện ích. Danh mục địa giới dùng 34 tỉnh/thành sau sáp nhập 01/07/2025.
- Trợ lý tìm phòng (UC-23), không bắt buộc: gõ một câu như "phòng dưới 3 triệu ở Hải Châu, có máy lạnh". Trợ lý đổi câu đó thành bộ lọc và chỉ trả về phòng có thật. Cần `ANTHROPIC_API_KEY`, xem [mục 5](#5-biến-môi-trường).
- Xem chi tiết phòng (UC-12).
- Gửi yêu cầu thuê (UC-03) và theo dõi yêu cầu (UC-13).
- Xem hợp đồng, hóa đơn và công nợ (UC-14).
- Bình luận và hỏi đáp về phòng (UC-21). Chỉ người đã thuê phòng mới chấm sao và gửi ảnh được; chủ trọ trả lời bình luận.

**Chủ trọ (OWNER)**
- Đăng tin (UC-15): tạo nhà trọ, phòng và ảnh.
- Quản lý tin đăng (UC-16).
- Sửa thông tin nhà trọ (UC-19).
- Phòng của tôi (UC-20): xem phòng trống, phòng đã thuê và người thuê.
- Duyệt yêu cầu thuê (UC-04): hệ thống tự tạo hợp đồng.
- Kết thúc hợp đồng (UC-18). Người thuê cũng làm được việc này.
- Nhập chỉ số điện nước và lập hóa đơn (UC-05).
- Ghi nhận thanh toán (UC-06).
- Thống kê doanh thu, công nợ và tỷ lệ lấp đầy (UC-09).

**Quản trị viên (ADMIN)**
- Kiểm duyệt tin đăng (UC-07).
- Quản lý tài khoản (UC-08): khóa và mở khóa.
- Thống kê toàn hệ thống (UC-09).

Báo cáo kiểm thử và bảng truy vết nằm trong [docs/testing](docs/testing).

## Kiến trúc

```mermaid
flowchart LR
  FE["Frontend<br/>React + Ant Design"] -->|REST /api, JWT| R[Route]
  R --> C[Controller] --> S[Service] --> Repo[Repository] --> P[Prisma] --> DB[(MySQL)]
  S -. trợ lý tìm phòng .-> AI[Claude API]
```

Mỗi tầng ở backend có một việc:
- **Route** định nghĩa endpoint và phân quyền theo vai trò.
- **Controller** nhận request và trả response.
- **Service** giữ nghiệp vụ và kiểm tra dữ liệu.
- **Repository** truy vấn database qua Prisma.

Khi chạy bằng Docker, nginx phục vụ frontend và chuyển `/api` sang backend.

## Khởi động nhanh

```bash
git clone https://github.com/khanhduc102/DoAnTotNgiep.git duchome
cd duchome
cp .env.docker.example .env      # sửa JWT_SECRET, mật khẩu MySQL, email tài khoản demo
docker compose up -d --build
```

Sau khi chạy xong, mở http://localhost:8080 và đăng nhập bằng [tài khoản demo](#4-tài-khoản-demo). Các bước chi tiết nằm ở [mục 2](#2-chạy-nhanh-bằng-docker-khuyên-dùng).

## Mục lục
- [Ảnh giao diện](#ảnh-giao-diện) · [Tính năng](#tính-năng) · [Kiến trúc](#kiến-trúc) · [Khởi động nhanh](#khởi-động-nhanh) · [Tác giả](#tác-giả)

1. [Công nghệ](#1-công-nghệ)
2. [Chạy nhanh bằng Docker (khuyên dùng)](#2-chạy-nhanh-bằng-docker-khuyên-dùng)
3. [Chạy môi trường phát triển (không Docker)](#3-chạy-môi-trường-phát-triển-không-docker)
4. [Tài khoản demo](#4-tài-khoản-demo)
5. [Biến môi trường](#5-biến-môi-trường)
6. [Chạy kiểm thử](#6-chạy-kiểm-thử)
7. [Danh sách API](#7-danh-sách-api)
8. [Cấu trúc thư mục](#8-cấu-trúc-thư-mục)
9. [Build production](#9-build-production)
10. [Bảo mật](#10-bảo-mật)
11. [Triển khai lên máy chủ thuê (VPS)](#11-triển-khai-lên-máy-chủ-thuê-vps)
12. [Xử lý sự cố](#12-xử-lý-sự-cố)

## 1. Công nghệ

| Phần | Công nghệ |
|---|---|
| Frontend | React 19, Vite 8, Ant Design 6, React Router 7, Recharts 3 (biểu đồ), dayjs |
| Backend | Node.js 24, Express 5, Prisma 6.19 (ORM), JWT (jsonwebtoken), bcryptjs, multer (upload ảnh), nodemailer (email), helmet, express-rate-limit |
| Database | MySQL 8 |
| Kiểm thử | Jest 30 + Supertest 7 (database kiểm thử riêng `<tên>_test`) |
| Đóng gói | Docker Compose: MySQL + backend + nginx phục vụ frontend |

Kiến trúc backend: **Route → Controller → Service → Repository** (thư mục `backend/src`).

## 2. Chạy nhanh bằng Docker (khuyên dùng)

**Yêu cầu:** [Docker Desktop](https://www.docker.com/products/docker-desktop/) (Windows/macOS) hoặc Docker Engine + Compose v2 (Linux), Git. Không cần cài Node.js hay MySQL.

```bash
git clone https://github.com/khanhduc102/DoAnTotNgiep.git duchome
cd duchome
```

1. Tạo file cấu hình từ file mẫu:
   ```bash
   cp .env.docker.example .env
   ```
   (Windows PowerShell: `Copy-Item .env.docker.example .env`)
2. Mở `.env` và sửa:
   - `JWT_SECRET`: dán một chuỗi ngẫu nhiên **ít nhất 32 ký tự**. Có thể sinh bằng `openssl rand -hex 48`, hoặc nếu máy có Node.js: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`.
   - `MYSQL_ROOT_PASSWORD`, `MYSQL_PASSWORD`: đặt mật khẩu riêng, chỉ dùng chữ, số, `-`, `_`.
   - Email 3 tài khoản demo `SEED_ADMIN_EMAIL`, `SEED_OWNER_EMAIL`, `SEED_TENANT_EMAIL`: thay `ten-ban` bằng Gmail của bạn (xem [mục 4](#4-tài-khoản-demo)).
   - Mật khẩu demo `SEED_ADMIN_PASSWORD`, `SEED_DEMO_PASSWORD`: nên đổi.
   - (Tùy chọn) `SMTP_*` để gửi email quên mật khẩu thật (xem [mục 4.1](#41-quên-mật-khẩu-và-gửi-email-qua-gmail)).
3. Bật Docker Desktop, rồi dựng và chạy:
   ```bash
   docker compose up -d --build
   ```
   Lần đầu mất vài phút để tải image và cài thư viện. Backend tự áp migration và tạo dữ liệu mẫu (admin, 2 tài khoản demo, 10 tiện ích).
4. Mở **http://localhost:8080** và đăng nhập bằng [tài khoản demo](#4-tài-khoản-demo).

Lệnh thường dùng:

| Việc | Lệnh |
|---|---|
| Xem trạng thái | `docker compose ps` |
| Xem log backend | `docker compose logs -f backend` |
| Dừng (giữ dữ liệu) | `docker compose down` |
| Dừng và **xóa toàn bộ dữ liệu** (MySQL, ảnh) | `docker compose down -v` |
| Cập nhật sau khi sửa code | `docker compose up -d --build` |

## 3. Chạy môi trường phát triển (không Docker)

**Yêu cầu:** Node.js **24** trở lên (kèm npm), MySQL **8**, Git.

### 3.1. Backend (cổng 5000)
```bash
cd backend
npm ci
cp .env.example .env
```
Mở `backend/.env` và điền:
- `DATABASE_URL`: tài khoản MySQL và tên database. Database chưa có sẽ được tạo ở bước migrate; tài khoản cần quyền tạo database.
- `JWT_SECRET`: chuỗi ngẫu nhiên dài.
- `SEED_ADMIN_EMAIL`, `SEED_OWNER_EMAIL`, `SEED_TENANT_EMAIL`: email 3 tài khoản demo (Gmail của bạn, xem mục 4).
- `SEED_ADMIN_PASSWORD`, `SEED_DEMO_PASSWORD`: mật khẩu demo, ít nhất 8 ký tự.
- (Tùy chọn) `SMTP_*`: gửi email quên mật khẩu; bỏ trống thì liên kết đặt lại được in ra terminal của backend.

Xem [bảng biến môi trường](#5-biến-môi-trường). Sau đó chạy:
```bash
npx prisma migrate deploy   # tạo bảng theo các migration có sẵn
npm run prisma:seed         # admin, tài khoản demo, tiện ích (chạy lại không bị trùng)
npm run dev                 # http://localhost:5000/api — tự khởi động lại khi sửa code
```
Kiểm tra: mở http://localhost:5000/api/health, kết quả phải là `{"data":{"server":"ok","db":"ok"}}`.

### 3.2. Frontend (cổng 5173)
Mở một terminal khác:
```bash
cd frontend
npm ci
cp .env.example .env        # VITE_API_URL=http://localhost:5000/api
npm run dev                 # http://localhost:5173
```
Frontend phải chạy ở cổng 5173, vì backend chỉ cho phép CORS từ `CLIENT_URL=http://localhost:5173`.

## 4. Tài khoản demo

Seed tạo sẵn 3 tài khoản. **Email và mật khẩu đều lấy từ file `.env`.**

| Vai trò | Email (biến trong `.env`) | Mật khẩu (biến trong `.env`) | Mặc định trong file mẫu Docker |
|---|---|---|---|
| ADMIN | `SEED_ADMIN_EMAIL` | `SEED_ADMIN_PASSWORD` | `Admin-Demo-2026` |
| OWNER | `SEED_OWNER_EMAIL` | `SEED_DEMO_PASSWORD` | `Demo-Duchome-2026` |
| TENANT | `SEED_TENANT_EMAIL` | `SEED_DEMO_PASSWORD` | `Demo-Duchome-2026` |

**Nên dùng Gmail của chính bạn** để nhận được thư quên mật khẩu. Gmail bỏ qua phần sau dấu `+`, nên một hộp thư dùng được cho cả 3 tài khoản, ví dụ với hộp thư `tengmail@gmail.com`:
`tengmail+admin@gmail.com`, `tengmail+owner@gmail.com`, `tengmail+tenant@gmail.com`. Không dùng địa chỉ của người khác, vì hệ thống sẽ gửi thư thật tới địa chỉ đó.

> Database tạo từ bản cũ có tài khoản `admin@duchome.local`, `owner@duchome.local`, `tenant@duchome.local`: chỉ cần điền email mới vào `.env` rồi chạy lại seed (`npm run prisma:seed` hoặc `docker compose up -d`). Seed sẽ **đổi email** của các tài khoản đó, giữ nguyên mật khẩu và dữ liệu.

**Đổi mật khẩu demo khi tài khoản đã được tạo:**
1. Sửa `SEED_ADMIN_PASSWORD` / `SEED_DEMO_PASSWORD`.
2. Chạy seed với `SEED_RESET_PASSWORDS=true`:
   - Docker: đặt `SEED_RESET_PASSWORDS=true` trong `.env` rồi chạy `docker compose up -d`.
   - Dev: chạy `SEED_RESET_PASSWORDS=true npm run prisma:seed` (PowerShell: `$env:SEED_RESET_PASSWORDS='true'; npm run prisma:seed`).
3. Đổi xong thì đặt lại `SEED_RESET_PASSWORDS=false`.

Tài khoản TENANT/OWNER khác thì tự đăng ký trên trang `/register`.

### 4.1. Quên mật khẩu và gửi email qua Gmail

Trên trang **Đăng nhập** hoặc **Đăng ký**, bấm **"Quên mật khẩu?"**, rồi nhập email:
- Hệ thống luôn trả về cùng một thông báo, không cho biết email có tồn tại hay không.
- Thư gửi tới chứa liên kết `/reset-password?token=…`, **hiệu lực 15 phút và chỉ dùng được 1 lần**. Tài khoản đang bị khóa không nhận được thư.
- Đặt mật khẩu mới (≥ 8 ký tự) xong, **mọi phiên đăng nhập cũ của tài khoản đó bị đăng xuất**.

**Chưa cấu hình SMTP** (`SMTP_HOST` bỏ trống): hệ thống **không gửi thư tới bất kỳ email nào**, kể cả Gmail đã đăng ký, mà chỉ **in liên kết ra log backend** để vẫn thử được. Trang web vẫn báo "Đã gửi yêu cầu" (thông báo luôn giống nhau, cố ý không cho biết email có tồn tại hay không). Khi khởi động, backend in cảnh báo `[Mail] Chưa cấu hình SMTP …`. Xem liên kết ở:
- dev: terminal chạy `npm run dev`
- Docker: `docker compose logs backend`

**Gửi thư thật qua Gmail:**
1. Bật **Xác minh 2 bước** cho tài khoản Google gửi thư.
2. Vào https://myaccount.google.com/apppasswords, tạo App Password (16 ký tự).
3. Điền vào `.env` (`backend/.env` hoặc `.env` ở gốc cho Docker), rồi khởi động lại backend:
   ```
   SMTP_HOST=smtp.gmail.com
   SMTP_PORT=465
   SMTP_USER=tengmail@gmail.com
   SMTP_PASS=<App Password 16 ký tự>
   MAIL_FROM="DUCHOME <tengmail@gmail.com>"
   ```
   App Password dán liền hoặc giữ dấu cách như Google hiển thị đều được.
4. Kiểm tra: khi khởi động backend phải in `[Mail] Đã đăng nhập máy chủ thư smtp.gmail.com:465 …`. Gửi thư thử tới hộp thư của bạn:
   ```bash
   cd backend && npm run mail:test -- tengmail@gmail.com          # máy cá nhân
   docker compose exec backend npm run mail:test -- tengmail@gmail.com   # Docker / VPS
   ```

**Đọc lỗi gửi thư** (dòng `[Mail] …` trong log backend hoặc kết quả `mail:test`):

| Mã lỗi | Nguyên nhân | Cách xử lý |
|---|---|---|
| `EAUTH`, `535 … not accepted` | Sai `SMTP_USER`/`SMTP_PASS` | Gmail phải dùng App Password, không dùng mật khẩu đăng nhập Gmail |
| `ETIMEDOUT`, `ECONNECTION` | Mạng hoặc nhà cung cấp VPS chặn cổng gửi thư | Thử `SMTP_PORT=587`; vẫn lỗi thì nhờ nhà cung cấp mở cổng 465/587 |
| `EDNS`, `ENOTFOUND` | Sai `SMTP_HOST` | Kiểm tra lại tên máy chủ thư |
| Không có lỗi nhưng không thấy thư | Thư vào mục Thư rác, hoặc email chưa đăng ký / tài khoản đang bị khóa (hệ thống không gửi) | Xem Thư rác; thử với email đã đăng ký |

## 5. Biến môi trường

**`backend/.env`** (mẫu: `backend/.env.example`):

| Biến | Bắt buộc | Ý nghĩa |
|---|---|---|
| `PORT` | | Cổng API (mặc định 5000) |
| `CLIENT_URL` | Có khi production | Địa chỉ frontend được phép gọi API (CORS); nhiều địa chỉ thì phân tách bằng dấu phẩy |
| `DATABASE_URL` | Có | `mysql://<user>:<mật khẩu>@<host>:<port>/<database>` |
| `JWT_SECRET` | Có | Bí mật ký token; **production bắt buộc ≥ 32 ký tự**, nếu không server từ chối khởi động |
| `JWT_EXPIRES_IN` | Có | Thời hạn token, ví dụ `1d` |
| `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD` | Có (khi seed) | Tài khoản ADMIN |
| `SEED_OWNER_EMAIL`, `SEED_TENANT_EMAIL` | Có (khi seed) | Email tài khoản OWNER, TENANT mẫu |
| `SEED_DEMO_PASSWORD` | Có (khi seed) | Mật khẩu chung của tài khoản OWNER, TENANT mẫu (≥ 8 ký tự) |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | | Gửi email quên mật khẩu (Gmail: mục 4.1); bỏ trống `SMTP_HOST` thì liên kết in ra log |
| `NODE_ENV` | | `production` để bật các kiểm tra production |
| `LOGIN_RATE_LIMIT` | | Số lần đăng nhập **sai** / 15 phút / (IP + email), mặc định 10 |
| `REGISTER_RATE_LIMIT` | | Số lần đăng ký / giờ / IP, mặc định 20 |
| `FORGOT_PASSWORD_RATE_LIMIT` | | Số lần yêu cầu quên mật khẩu / giờ / (IP + email), mặc định 5 |
| `CHANGE_PASSWORD_RATE_LIMIT` | | Số lần nhập **sai** mật khẩu hiện tại khi đổi mật khẩu / 15 phút / tài khoản (UC-22), mặc định 5 |
| `REVIEW_RATE_LIMIT` | | Số lần gửi / sửa bình luận / giờ / tài khoản (UC-21), mặc định 30 |
| `ANTHROPIC_API_KEY` | | Key Claude API cho trợ lý tìm phòng (UC-23); bỏ trống thì trợ lý tắt, bộ lọc thường vẫn chạy |
| `ASSISTANT_MODEL` | | Model của trợ lý, mặc định `claude-haiku-5-5` |
| `ASSISTANT_RATE_LIMIT` | | Số câu hỏi trợ lý / giờ / IP, mặc định 20 |
| `TRUST_PROXY` | | Số reverse proxy đứng trước server (nginx: `1`), để lấy đúng IP |
| `UPLOAD_DIR` | | Thư mục lưu ảnh (mặc định `backend/uploads`) |
| `SEED_RESET_PASSWORDS` | | `true`: seed đặt lại mật khẩu admin/demo theo `.env` |
| `TEST_DATABASE_URL` | | Database cho `npm test`; bỏ trống thì dùng `<tên database>_test` |

**`frontend/.env`** (mẫu: `frontend/.env.example`):

| Biến | Ý nghĩa |
|---|---|
| `VITE_API_URL` | Địa chỉ API: `http://localhost:5000/api` khi dev; `/api` khi frontend và API cùng một máy chủ (bản Docker) |

**`.env` ở thư mục gốc** (chỉ dùng cho Docker, mẫu `.env.docker.example`): `WEB_PORT`, `PUBLIC_URL`, `MYSQL_ROOT_PASSWORD`, `MYSQL_PASSWORD`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `SEED_*`, `SMTP_*`, `MAIL_FROM`, `LOGIN_RATE_LIMIT`, `REGISTER_RATE_LIMIT`, `FORGOT_PASSWORD_RATE_LIMIT`, `ANTHROPIC_API_KEY`, `ASSISTANT_MODEL`, `ASSISTANT_RATE_LIMIT`.

**Trợ lý tìm phòng (UC-23).** Trang Tìm phòng có khung trợ lý: người dùng gõ một câu ("phòng dưới 3 triệu ở Cầu Giấy, có máy lạnh, cho 2 người"), Claude chỉ đổi câu đó thành bộ lọc; backend đối chiếu với khu vực, tiện ích có thật rồi tìm bằng đúng API tìm phòng, nên chỉ trả về phòng thật. Để bật: tạo key tại https://platform.claude.com/settings/keys, điền `ANTHROPIC_API_KEY` vào `.env` rồi khởi động lại backend; log khởi động có dòng `[Trợ lý] Đã bật …`. Chỉ câu hỏi, bộ lọc, tên khu vực và tên tiện ích được gửi đi, không gửi thông tin cá nhân. Bộ test không bao giờ gọi Claude thật.

> Không commit các file `.env`; `.gitignore` đã chặn sẵn. Chỉ commit `*.example`.

## 6. Chạy kiểm thử

```bash
cd backend
npm test
```

- Chạy khoảng 487 ca: API theo 23 use case, kịch bản xuyên suốt, ma trận phân quyền 62 endpoint, danh mục địa giới, bảo mật, seed. Mất khoảng 1 phút.
- Tài khoản seed trong database kiểm thử dùng miền `.local` (không nhận được thư), và thư chỉ giữ trong bộ nhớ: **bộ test không bao giờ gửi email thật**.
- Bộ test **dùng database riêng `<tên database>_test`** (ví dụ `duchome_test`). Mỗi lần chạy, nó tự tạo database, áp migration, xóa sạch dữ liệu và seed lại; **không đụng database thật**. Nếu tên database không kết thúc bằng `_test`, bộ test dừng ngay.
- Tài khoản MySQL trong `DATABASE_URL` cần quyền tạo database. Muốn dùng database khác thì đặt `TEST_DATABASE_URL`.

Kiểm tra code frontend: `cd frontend && npm run lint && npm run build`.

## 7. Danh sách API

- Mọi API có tiền tố `/api` và trả JSON:
  - thành công: `{ "data": ... }`
  - lỗi: `{ "message": "...", "errors": { "<trường>": "..." } }`
- Gửi token trong header `Authorization: Bearer <token>`.
- Mã lỗi:
  - 400: dữ liệu sai
  - 401: chưa đăng nhập hoặc token sai
  - 403: không đủ quyền hoặc tài khoản bị khóa
  - 404: không tồn tại
  - 409: xung đột trạng thái
  - 429: vượt giới hạn số lần

| UC | Method | Đường dẫn | Chức năng | Ai được gọi |
|---|---|---|---|---|
| — | `GET` | `/api/health` | Kiểm tra server và kết nối database | Công khai |
| UC-01 | `POST` | `/api/auth/register` | Đăng ký tài khoản TENANT/OWNER | Công khai |
| UC-02 | `POST` | `/api/auth/login` | Đăng nhập, nhận JWT | Công khai |
| UC-02 | `GET` | `/api/auth/me` | Người dùng hiện tại | Đã đăng nhập |
| UC-02 | `GET` | `/api/auth/admin-ping` | Kiểm tra quyền ADMIN | ADMIN |
| UC-17 | `POST` | `/api/auth/forgot-password` | Gửi thư chứa liên kết đặt lại mật khẩu (luôn cùng một thông báo) | Công khai |
| UC-17 | `POST` | `/api/auth/reset-password` | Đặt mật khẩu mới bằng token trong liên kết | Công khai |
| UC-10 | `GET` | `/api/users/me` | Xem hồ sơ | Đã đăng nhập |
| UC-10 | `PUT` | `/api/users/me` | Sửa họ tên, SĐT, ảnh đại diện (multipart); giới tính, ngày sinh, giới thiệu; nghề nghiệp, thói quen sinh hoạt (người thuê); giờ nhận liên hệ (chủ trọ) | Đã đăng nhập |
| UC-10 | `GET` | `/api/users/me/preferences` | Xem nhu cầu thuê (ngân sách, khu vực, diện tích, tiện ích, ngày muốn vào ở) | Người thuê |
| UC-10 | `PUT` | `/api/users/me/preferences` | Lưu nhu cầu thuê (thay toàn bộ) | Người thuê |
| UC-11 | `GET` | `/api/rooms` | Tìm phòng: khu vực (khớp đúng tên tỉnh/phường), giá, diện tích, số người ở (`minOccupants`), tiện ích, sắp xếp, phân trang | Công khai |
| UC-23 | `POST` | `/api/assistant/room-search` | Trợ lý tìm phòng: `{ message, currentFilter? }` → câu trả lời, bộ lọc, tổng số và 3 phòng đầu; chưa bật trợ lý hoặc Claude lỗi → 503; quá giới hạn → 429 | Công khai |
| UC-11 | `GET` | `/api/rooms/locations` | Tỉnh/thành, phường/xã đang có phòng cho thuê kèm số phòng (ô chọn khu vực ở bộ lọc) | Công khai |
| UC-11 | `GET` | `/api/amenities` | Danh sách tiện ích | Công khai |
| UC-15 | `GET` | `/api/locations/provinces` | 34 tỉnh/thành theo địa giới sau sáp nhập 01/07/2025 (ô chọn địa chỉ nhà trọ) | Công khai |
| UC-15 | `GET` | `/api/locations/provinces/:id/wards` | Phường/xã của tỉnh có mã `:id`; mã sai → 404 | Công khai |
| UC-12 | `GET` | `/api/rooms/:id` | Chi tiết phòng (tăng lượt xem) | Công khai |
| UC-15 | `POST` | `/api/properties` | Tạo nhà trọ kèm phí dịch vụ | OWNER |
| UC-15 | `GET` | `/api/properties` | Nhà trọ của tôi | OWNER |
| UC-21 | `GET` | `/api/rooms/:id/reviews` | Bình luận, đánh giá của phòng: điểm trung bình, phân bố sao, trang bình luận kèm trả lời; gửi kèm token thì có thêm `viewer` (quyền của người đang xem) | Công khai |
| UC-21 | `POST` | `/api/rooms/:id/reviews` | Bình luận (người thuê); chấm sao + tối đa 5 ảnh ở trường `photos` (chỉ người đã thuê phòng); trả lời (`parentId`, kể cả chủ của phòng) | TENANT, OWNER |
| UC-21 | `PUT` / `DELETE` | `/api/reviews/:id` | Người viết sửa / xóa bình luận của mình | TENANT, OWNER |
| UC-21 | `GET` | `/api/admin/reviews` | Danh sách bình luận để kiểm duyệt (`status=VISIBLE\|HIDDEN`) | ADMIN |
| UC-21 | `PATCH` | `/api/admin/reviews/:id/status` | Ẩn / hiện bình luận vi phạm | ADMIN |
| UC-20 | `GET` | `/api/rooms/mine` | Phòng của tôi: số phòng trống / đã thuê, tin đăng và người thuê của từng phòng | OWNER |
| UC-19 | `PUT` | `/api/properties/:id` | Sửa nhà trọ (địa chỉ, giá điện nước, phí dịch vụ); đổi địa chỉ thì tin đã duyệt về chờ duyệt | OWNER |
| UC-15 | `POST` | `/api/rooms` | Tạo phòng kèm ảnh (multipart) | OWNER |
| UC-16 | `PUT` | `/api/rooms/:id` | Sửa phòng, ảnh; kèm `propertyId` để chuyển phòng sang nhà trọ khác (UC-19) | OWNER |
| UC-16 | `PATCH` | `/api/rooms/:id/status` | Đổi trạng thái phòng | OWNER |
| UC-16 | `DELETE` | `/api/rooms/:id` | Xóa phòng chưa có lịch sử | OWNER |
| UC-15 | `POST` | `/api/posts` | Đăng tin (chờ duyệt) | OWNER |
| UC-16 | `GET` | `/api/posts/mine` | Tin của tôi | OWNER |
| UC-16 | `PUT` | `/api/posts/:id` | Sửa tin | OWNER |
| UC-16 | `DELETE` | `/api/posts/:id` | Xóa tin | OWNER |
| UC-07 | `GET` | `/api/admin/posts` | Hàng đợi kiểm duyệt | ADMIN |
| UC-07 | `GET` | `/api/admin/posts/:id` | Chi tiết tin cần duyệt | ADMIN |
| UC-07 | `PATCH` | `/api/admin/posts/:id/approve` | Duyệt tin | ADMIN |
| UC-07 | `PATCH` | `/api/admin/posts/:id/reject` | Từ chối tin (bắt buộc lý do) | ADMIN |
| UC-08 | `GET` | `/api/admin/users` | Danh sách, tìm, lọc tài khoản | ADMIN |
| UC-08 | `PATCH` | `/api/admin/users/:id/lock` | Khóa tài khoản | ADMIN |
| UC-08 | `PATCH` | `/api/admin/users/:id/unlock` | Mở khóa tài khoản | ADMIN |
| UC-03 | `POST` | `/api/rental-requests` | Gửi yêu cầu thuê | TENANT |
| UC-13 | `GET` | `/api/rental-requests/mine` | Yêu cầu của tôi | TENANT |
| UC-13 | `DELETE` | `/api/rental-requests/:id` | Hủy yêu cầu đang chờ | TENANT |
| UC-04 | `GET` | `/api/rental-requests/received` | Yêu cầu gửi đến phòng của tôi | OWNER |
| UC-04 | `PATCH` | `/api/rental-requests/:id/approve` | Duyệt, tự tạo hợp đồng | OWNER |
| UC-04 | `PATCH` | `/api/rental-requests/:id/reject` | Từ chối (bắt buộc phản hồi) | OWNER |
| UC-05 | `GET` | `/api/contracts/active` | Hợp đồng hiệu lực kèm chỉ số gần nhất | OWNER |
| UC-05 | `POST` | `/api/invoices` | Nhập chỉ số, lập hóa đơn | OWNER |
| UC-05 | `PUT` | `/api/invoices/:id` | Sửa hóa đơn mới nhất chưa thanh toán | OWNER |
| UC-06 | `GET` | `/api/invoices` | Hóa đơn của các phòng của tôi | OWNER |
| UC-06 | `PATCH` | `/api/invoices/:id/pay` | Ghi nhận đã thanh toán | OWNER |
| UC-14 | `GET` | `/api/contracts/mine` | Hợp đồng của tôi | TENANT, OWNER |
| UC-14 | `GET` | `/api/contracts/:id` | Chi tiết hợp đồng (người trong hợp đồng) | Đã đăng nhập |
| UC-14 | `GET` | `/api/invoices/mine` | Hóa đơn của tôi, tổng nợ | TENANT |
| UC-14 | `GET` | `/api/invoices/:id` | Chi tiết hóa đơn (người trong hợp đồng) | Đã đăng nhập |
| UC-18 | `PATCH` | `/api/contracts/:id/terminate` | Kết thúc hợp đồng (trả phòng), bắt buộc lý do; phòng về còn trống | TENANT, OWNER (người trong hợp đồng) |
| UC-09 | `GET` | `/api/statistics/owner` | Doanh thu, công nợ, lấp đầy, yêu cầu thuê | OWNER |
| UC-09 | `GET` | `/api/statistics/admin` | Số liệu toàn hệ thống | ADMIN |

"Đã đăng nhập" ở chi tiết hợp đồng/hóa đơn nghĩa là chỉ người thuê và chủ trọ của hợp đồng đó xem được; người khác nhận 404. Ma trận phân quyền đầy đủ (kèm kết quả kiểm thử) ở [docs/testing/bao-cao-kiem-thu.md](docs/testing/bao-cao-kiem-thu.md).

## 8. Cấu trúc thư mục

```
duchome/
├── docker-compose.yml          # MySQL + backend + web (nginx)
├── .env.docker.example         # mẫu cấu hình cho Docker
├── backend/
│   ├── Dockerfile
│   ├── prisma/
│   │   ├── schema.prisma       # mô hình dữ liệu
│   │   ├── migrations/         # các migration (không sửa/xóa)
│   │   └── seed.js             # admin, tài khoản demo, tiện ích
│   ├── src/
│   │   ├── server.js           # khởi động server (kiểm tra biến môi trường)
│   │   ├── app.js              # Express: helmet, CORS, routes, xử lý lỗi
│   │   ├── config/             # Prisma client, kiểm tra .env
│   │   ├── routes/             # định nghĩa endpoint + phân quyền
│   │   ├── controllers/        # nhận request, trả response
│   │   ├── services/           # nghiệp vụ, kiểm tra dữ liệu
│   │   ├── repositories/       # truy vấn database (Prisma)
│   │   ├── data/               # danh mục địa giới hành chính sau 01/07/2025 (34 tỉnh, 3.321 phường/xã)
│   │   ├── middlewares/        # xác thực JWT, upload, giới hạn tốc độ, lỗi
│   │   └── utils/              # ngày giờ, lỗi, lưu file, transaction
│   └── tests/                  # Jest + Supertest (setup/, e2e/, ma trận phân quyền)
├── frontend/
│   ├── Dockerfile, nginx.conf  # build và phục vụ bằng nginx
│   └── src/
│       ├── pages/              # trang theo vai trò: tenant/, owner/, admin/
│       ├── components/         # thành phần dùng chung theo chức năng
│       ├── services/           # gọi API (httpClient.js)
│       ├── context/, routes/   # đăng nhập, phân quyền trang
│       ├── layouts/, hooks/, config/, utils/
└── docs/
    ├── testing/                # báo cáo kiểm thử, bảng truy vết, checklist giao diện
    └── screenshots/            # ảnh chụp màn hình
```

## 9. Build production

- **Docker** (mục 2) là bản production hoàn chỉnh:
  - Backend chạy `NODE_ENV=production`, sau nginx với `TRUST_PROXY=1` (bản máy chủ thêm Caddy nên là 2, xem mục 11).
  - Frontend là bản build tối ưu, phục vụ bằng nginx.
  - MySQL không mở cổng ra ngoài.
- **Không dùng Docker:**
  - **Frontend:** đặt `VITE_API_URL` là địa chỉ API thật, chạy `npm run build`, rồi phục vụ thư mục `frontend/dist` bằng web server bất kỳ. Cần cấu hình mọi đường dẫn trả về `index.html` (xem `frontend/nginx.conf`).
  - **Backend:** đặt `NODE_ENV=production`, `CLIENT_URL` đúng địa chỉ frontend, `JWT_SECRET` mạnh (≥ 32 ký tự). Sau đó chạy `npx prisma migrate deploy`, `npm run prisma:seed`, `npm start`.

## 10. Bảo mật

| Hạng mục | Cách làm | Kiểm chứng |
|---|---|---|
| Không commit bí mật | `.gitignore` chặn `.env`, `.env.*` (trừ `*.example`); chỉ commit file mẫu | `git ls-files \| grep -E "\.env$"` không ra gì; `git grep` không thấy mật khẩu/secret thật |
| JWT_SECRET mạnh | Production bắt buộc ≥ 32 ký tự, server từ chối khởi động nếu ngắn; Docker bắt buộc tự sinh | Test `security.test.js` |
| Mật khẩu demo đổi được | Lấy từ `.env`; `SEED_RESET_PASSWORDS=true` để đặt lại | Mục 4 |
| Mật khẩu người dùng | Băm bằng bcrypt, không bao giờ trả về trong API | Test `auth.test.js` |
| Giới hạn upload | Ảnh đại diện ≤ 2 MB; ảnh phòng ≤ 5 MB, tối đa 10 ảnh, chỉ JPG/PNG/WEBP; JSON ≤ 100 KB | Test `posts.test.js`, `users.test.js` |
| Header bảo mật | `helmet` (ẩn `X-Powered-By`, `nosniff`, `X-Frame-Options`, HSTS, CSP); nginx thêm header cho trang web | Test `security.test.js` |
| Chống dò mật khẩu | Đăng nhập sai quá 10 lần / 15 phút / (IP + email) → 429; đăng ký quá 20 lần / giờ / IP → 429; quên mật khẩu quá 5 lần / giờ / (IP + email) → 429 | Test `security.test.js` |
| Quên mật khẩu | Không tiết lộ email đã đăng ký; liên kết 15 phút, dùng 1 lần (ký bằng bí mật gắn với mật khẩu hiện tại); đổi xong hủy mọi phiên cũ | Test `passwordReset.test.js` |
| CORS | Chỉ cho phép `CLIENT_URL`; bản Docker dùng chung origin qua nginx | — |
| Phân quyền | JWT + kiểm tra vai trò từng endpoint; tài khoản bị khóa bị chặn ngay | Ma trận phân quyền 44 endpoint |
| Lỗi máy chủ | Chỉ trả "Lỗi máy chủ", không lộ stack hay câu lệnh SQL | — |

## 11. Triển khai lên máy chủ thuê (VPS)

Cho người thuê và chủ trọ dùng thật trên điện thoại, máy tính ở bất cứ đâu, qua `https://<tên-miền>`. Máy chủ chạy đúng bản Docker ở mục 2, thêm **Caddy** đứng trước để có HTTPS (tự xin và gia hạn chứng chỉ Let's Encrypt):

```
Điện thoại / máy tính ──HTTPS──▶ caddy (cổng 80, 443) ──▶ web (nginx: React, /api, /uploads) ──▶ backend ──▶ db (MySQL)
```

| File | Vai trò |
|---|---|
| `docker-compose.prod.yml` | Chạy chồng lên `docker-compose.yml`: thêm Caddy, bỏ cổng 8080, đặt `TRUST_PROXY=2`, `CLIENT_URL=https://DOMAIN` |
| `deploy/Caddyfile` | Tên miền, HTTPS, nén, header HSTS, chuyển tiếp vào `web` |
| `deploy/backup.sh`, `deploy/restore.sh` | Sao lưu và khôi phục database + ảnh |
| `deploy/vibe-proxy/` | Trạm chuyển tiếp chạy trên ZCloudViet Vibe Hosting khi dùng tên miền của họ (11.9) |

Chỉ cổng 22 (SSH), 80, 443 mở ra Internet. MySQL, backend, nginx chỉ nằm trong mạng nội bộ của Docker.

### 11.1. Chuẩn bị
- **VPS:** Ubuntu 24.04, **ít nhất 2 GB RAM** (MySQL và bước build cần), 1–2 CPU, ổ khoảng 25 GB; nên đặt ở Việt Nam hoặc Singapore cho nhanh. Đăng nhập bằng SSH key thay cho mật khẩu nếu nhà cung cấp cho chọn.
- **Tên miền:** tạo bản ghi **A** trỏ tên miền (vd `duchome.vn`, hoặc tên miền phụ `thue.duchome.vn`) về IP của VPS. Kiểm tra: `nslookup duchome.vn` trả đúng IP (có thể mất vài phút đến vài giờ). Chưa có tên miền: dùng tạm `<IP-VPS>.sslip.io` (tự trỏ về IP đó, không cần cấu hình DNS, Caddy vẫn lấy được HTTPS); chỉ có tên miền do nhà cung cấp hosting quản lý (không tạo được bản ghi A): xem 11.9.
- Không cần cài Node.js hay MySQL trên VPS.

### 11.2. Cài Docker và tường lửa (trên VPS)
```bash
ssh root@<IP-VPS>
curl -fsSL https://get.docker.com | sh          # Docker Engine + Compose (cần Compose 2.24 trở lên)
docker compose version
ufw allow OpenSSH && ufw allow 80/tcp && ufw allow 443/tcp && ufw allow 443/udp
ufw enable
```

### 11.3. Đưa code lên VPS
Trên máy Windows của bạn, ở thư mục dự án (chỉ đóng gói các file đã commit, không lẫn `.env`, ảnh thử, `node_modules`):
```powershell
git archive --format=tar.gz -o duchome.tar.gz HEAD
scp duchome.tar.gz root@<IP-VPS>:~
```
Trên VPS:
```bash
mkdir -p ~/duchome && tar -xzf ~/duchome.tar.gz -C ~/duchome && cd ~/duchome
```

### 11.4. Cấu hình `.env` (trên VPS)
```bash
cp .env.docker.example .env
openssl rand -hex 48          # chép kết quả làm JWT_SECRET
nano .env
```
Sửa trong `.env`:
- `DOMAIN=duchome.vn` (tên miền ở 11.1, không ghi `https://`) và bỏ dấu `#` ở dòng `COMPOSE_FILE=docker-compose.yml:docker-compose.prod.yml` để mọi lệnh `docker compose` luôn chạy kèm Caddy.
- `MYSQL_ROOT_PASSWORD`, `MYSQL_PASSWORD`: mật khẩu dài, chỉ chữ, số, `-`, `_`.
- `JWT_SECRET`: chuỗi vừa sinh.
- `SEED_ADMIN_EMAIL`, `SEED_ADMIN_PASSWORD`: tài khoản quản trị thật của bạn, mật khẩu mạnh. `SEED_OWNER_EMAIL`, `SEED_TENANT_EMAIL`, `SEED_DEMO_PASSWORD`: hai tài khoản demo (đặt mật khẩu mạnh, hoặc khóa chúng ở trang Admin sau khi chạy).
- `SMTP_*`, `MAIL_FROM` (nên có): để người dùng tự đặt lại mật khẩu qua email (mục 5).
- `ANTHROPIC_API_KEY` (tùy chọn): bật trợ lý tìm phòng (mục 5). Bỏ trống thì trang Tìm phòng vẫn chạy, trợ lý báo chưa bật.

`chmod 600 .env` để chỉ chủ máy đọc được.

### 11.5. Chạy
```bash
docker compose up -d --build      # lần đầu mất vài phút (tải image, build)
docker compose ps                  # db, backend, web, caddy đều "running"/"healthy"
docker compose logs -f caddy       # thấy "certificate obtained successfully" là có HTTPS
```
Mở `https://<tên-miền>` trên điện thoại. Đăng nhập Admin, vào **Hồ sơ cá nhân → Đổi mật khẩu** nếu muốn đổi mật khẩu khác với `.env`. Người thuê, chủ trọ tự đăng ký tài khoản.

Mỗi lần khởi động, backend tự áp migration và chạy seed (không tạo trùng). Database bắt đầu trống (chỉ có tài khoản seed và danh mục tiện nghi).

### 11.6. Cập nhật phiên bản mới
1. Sao lưu trước: `sh deploy/backup.sh` (11.7).
2. Trên máy bạn: commit, tạo lại `duchome.tar.gz` và `scp` như 11.3.
3. Trên VPS:
   ```bash
   cd ~/duchome && tar -xzf ~/duchome.tar.gz -C ~/duchome
   docker compose up -d --build
   ```
   `.env`, database, ảnh và chứng chỉ được giữ nguyên (nằm trong `.env` và các volume Docker). File đã xóa khỏi code vẫn còn trên VPS nhưng không ảnh hưởng; muốn sạch hẳn thì giải nén vào thư mục mới rồi chép `.env` sang.

### 11.7. Sao lưu và khôi phục
| Việc | Lệnh (trên VPS, trong `~/duchome`) |
|---|---|
| Sao lưu ngay | `sh deploy/backup.sh` → `backups/duchome-<ngày>-<giờ>.tar.gz` (database + ảnh), giữ 14 bản mới nhất |
| Sao lưu tự động 2h30 mỗi đêm | `crontab -e`, thêm dòng `30 2 * * * cd ~/duchome && sh deploy/backup.sh >> backups/backup.log 2>&1` |
| Chép bản sao lưu về máy bạn | Trên máy bạn: `scp root@<IP-VPS>:~/duchome/backups/duchome-<ngày>-<giờ>.tar.gz .` |
| Khôi phục (**ghi đè** dữ liệu hiện tại) | `sh deploy/restore.sh backups/duchome-<ngày>-<giờ>.tar.gz`, gõ `dong-y` khi được hỏi |

Bản sao lưu chứa dữ liệu người dùng: không chia sẻ, nên giữ thêm một bản ngoài VPS (phòng khi mất VPS).

### 11.8. Sự cố thường gặp khi triển khai
| Hiện tượng | Cách xử lý |
|---|---|
| `docker compose up` báo `Thiếu DOMAIN…` | Chưa điền `DOMAIN` trong `.env` (11.4) |
| Báo lỗi ở dòng `ports: !reset []` | Docker Compose cũ: cài lại Docker theo 11.2 (cần Compose 2.24 trở lên) |
| Log caddy báo không lấy được chứng chỉ | Tên miền chưa trỏ đúng IP (`nslookup`), hoặc cổng 80/443 chưa mở (`ufw status`, tường lửa của nhà cung cấp VPS) |
| Trang báo 502 ngay sau khi chạy | Backend còn đang áp migration, seed: chờ vài chục giây, xem `docker compose logs backend` |
| Build bị dừng giữa chừng, `Killed` | VPS thiếu RAM: thêm swap 2 GB (`fallocate -l 2G /swapfile && chmod 600 /swapfile && mkswap /swapfile && swapon /swapfile`) rồi chạy lại |
| Quên mật khẩu không gửi được thư | Xem dòng `[Mail]` trong `docker compose logs backend`; chưa cấu hình `SMTP_*` thì điền vào `.env` rồi `docker compose up -d backend`; thử bằng `docker compose exec backend npm run mail:test -- <email>` (mục 4.1) |
| Tìm theo khu vực hoặc trợ lý tìm phòng bỏ sót phòng của nhà trọ nhập trước khi có danh mục hành chính (tên kiểu "Đà Nẵng", "cẩm lệ") | Xem trước danh sách sẽ đổi: `docker compose exec backend npm run data:normalize-locations`; đúng thì ghi: `docker compose exec backend npm run data:normalize-locations -- --apply`. Chỉ đổi tên tỉnh/thành, phường/xã về tên chính thức; tên không đoán được thì in ra để chủ trọ sửa tay |

### 11.9. Dùng tên miền của ZCloudViet Vibe Hosting (`duchome.zcloudviet.xyz`)
Tên miền `*.zcloudviet.xyz` do ZCloudViet quản lý và chỉ trỏ vào hạ tầng Vibe Hosting của họ, không tạo được bản ghi A về VPS. Gói Vibe Starter (512 MB RAM, không có database) cũng không chạy được cả hệ thống. Cách dùng: app `web` trên Vibe chỉ làm **trạm chuyển tiếp** sang VPS, mọi dữ liệu vẫn nằm trên VPS:
```
Điện thoại ──HTTPS──▶ duchome.zcloudviet.xyz (Vibe: deploy/vibe-proxy) ──HTTPS──▶ <IP-VPS>.sslip.io (VPS: caddy → web → backend → db)
```
1. **VPS:** chạy như 11.4–11.5 với `DOMAIN=<IP-VPS>.sslip.io`, thêm vào `.env`:
   ```
   SITE_URL=https://duchome.zcloudviet.xyz,https://<IP-VPS>.sslip.io
   REGISTER_RATE_LIMIT=60
   ```
   rồi `docker compose up -d`. `SITE_URL` (địa chỉ đầu) dùng cho liên kết trong email quên mật khẩu. `REGISTER_RATE_LIMIT` nâng lên vì người vào qua Vibe đều mang IP của máy Vibe, giới hạn đăng ký theo IP thành giới hạn chung (giới hạn đăng nhập, quên mật khẩu vẫn tính theo từng email).
2. **Vibe** (trang dự án, hoặc công cụ MCP `zcloudviet`): app `web` đặt kiểu build `dockerfile`, biến `UPSTREAM=<IP-VPS>.sslip.io`, tải lên **chỉ** 2 file trong `deploy/vibe-proxy/` (Dockerfile, Caddyfile):
   ```powershell
   tar.exe -a -cf "$env:TEMP\zcv-proxy.zip" -C deploy\vibe-proxy Dockerfile Caddyfile
   ```
   Đổi IP VPS sau này: chỉ sửa `UPSTREAM` rồi redeploy app `web`. Cập nhật DUCHOME vẫn làm trên VPS (11.6), không cần deploy lại Vibe.
3. Kiểm tra: `https://duchome.zcloudviet.xyz/api/health` trả `{"data":{"server":"ok","db":"ok"}}`. Trang báo 502: website trên VPS chưa chạy (xem log app `web` trên Vibe: `connection refused`) hoặc `UPSTREAM` sai.

Lưu ý: chậm hơn một chút vì đi qua thêm một trạm; gói Vibe hết hạn thì `duchome.zcloudviet.xyz` ngừng chạy nhưng `https://<IP-VPS>.sslip.io` vẫn dùng được.

> **Gói miễn phí (không khuyên dùng):** có thể ghép Aiven (MySQL) + Render (backend) + Vercel (frontend, `VITE_API_URL=https://<backend>.onrender.com/api`), nhưng Render ngủ sau 15 phút không dùng (lần gọi đầu chậm khoảng 50 giây) và **xóa ảnh tải lên mỗi lần deploy**.

## 12. Xử lý sự cố

| Hiện tượng | Cách xử lý |
|---|---|
| `docker compose up` báo `Thiếu JWT_SECRET…` | Chưa điền biến bắt buộc trong `.env` ở thư mục gốc (mục 2, bước 2) |
| Cổng 8080 đã bị dùng | Đổi `WEB_PORT` (và `PUBLIC_URL`) trong `.env`, chạy lại `docker compose up -d` |
| Docker báo không kết nối được daemon | Chưa mở Docker Desktop |
| Trang web báo "Không kết nối được máy chủ" | Backend chưa chạy xong: xem `docker compose logs backend`; bản dev thì kiểm tra `npm run dev` ở `backend` |
| Đăng nhập báo "đăng nhập sai quá nhiều lần" | Chờ 15 phút, hoặc khởi động lại backend (bộ đếm nằm trong bộ nhớ) |
| Không nhận được thư quên mật khẩu | Chưa cấu hình `SMTP_*` thì hệ thống không gửi thư (liên kết nằm trong log backend); đã cấu hình thì chạy `npm run mail:test -- <email>` và đọc bảng lỗi ở mục 4.1 |
| Seed báo `Thiếu hoặc sai SEED_OWNER_EMAIL` | Bản mới cần thêm `SEED_OWNER_EMAIL`, `SEED_TENANT_EMAIL` vào `.env` (xem file `.env.example`) |
| Sau khi cập nhật bị đăng xuất | Bình thường: token đăng nhập nay gắn với mật khẩu, mọi người đăng nhập lại một lần |
| Dev: `npm run dev` của frontend báo cổng 5173 đã bị dùng | Tắt tiến trình đang chiếm cổng 5173 (frontend cố định cổng này để khớp CORS) |
| `npm test` báo không tạo được database | Tài khoản MySQL cần quyền `CREATE`, hoặc đặt `TEST_DATABASE_URL` tới một database `..._test` có sẵn |

## Tác giả

- **Sinh viên thực hiện:** Phan Khánh Đức
- **Giảng viên hướng dẫn:** TS. Lê Văn Minh
- **Đơn vị:** Đồ án tốt nghiệp ngành Công nghệ thông tin, Trường Đại học Kiến trúc Đà Nẵng, năm 2026
