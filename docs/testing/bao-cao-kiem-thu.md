# Báo cáo kiểm thử — DUCHOME

- **Ngày:** 17/11/2026, cập nhật 18/11/2026 (Task #21: thêm UC-17 Quên mật khẩu, sửa lỗi tồn đọng), 21/11/2026 (thêm UC-18 Kết thúc hợp đồng, UC-19 Sửa thông tin nhà trọ; địa chỉ nhà trọ chọn theo danh mục địa giới sau sáp nhập 01/07/2025; bộ lọc tìm phòng chọn khu vực và mốc giá/diện tích), 23/11/2026 (thêm UC-20 Phòng của tôi, UC-21 Bình luận và đánh giá phòng), 25/11/2026 (thêm UC-22 Đổi mật khẩu; cá nhân hóa hồ sơ UC-10: giới tính, ngày sinh, giới thiệu, nghề nghiệp, thói quen sinh hoạt, giờ nhận liên hệ, nhu cầu thuê).
- **Phạm vi:** 22 use case (UC-01 → UC-22), 61 endpoint REST.
- **Kết quả chung:**
  - Bộ kiểm thử API tự động **408/408 đạt**, gồm kịch bản xuyên suốt (15/15 bước), ma trận phân quyền (61/61 endpoint), quên mật khẩu, đổi mật khẩu, cá nhân hóa hồ sơ và nhu cầu thuê, kết thúc hợp đồng, sửa nhà trọ, danh mục địa giới, bảo mật, seed.
  - Kiểm thử giao diện **98/98 bước đạt**.
  - **0 lỗi nghiêm trọng, 0 lỗi trung bình.** Các lỗi nhẹ L-1, U-1, L-2 đã sửa. Còn D-1 (chờ bản vá của thư viện) và T-1 (cần xác nhận trên trình duyệt thường).

## 1. Cấu hình kiểm thử

| Thành phần | Lựa chọn |
|---|---|
| Bộ chạy | Jest 30.5.2, chạy tuần tự `--runInBand` (các file không chạy song song, tránh deadlock MySQL giữa các file) |
| Gọi API | Supertest 7.3.1 gọi thẳng `app` Express, không mở cổng (file mới); các file cũ dùng `fetch` trên cổng ngẫu nhiên |
| Kiểm tra | `node:assert/strict` |
| Database | **`duchome_test`** riêng, tách khỏi database thật `duchome` |
| Ảnh tải lên | `backend/uploads-test` (biến `UPLOAD_DIR`), không lẫn với `backend/uploads` |
| Lệnh chạy | `cd backend && npm test` (khoảng 30 giây) |
| Email | Thư chỉ giữ trong bộ nhớ (`MAIL_TRANSPORT=memory`); tài khoản seed trong DB kiểm thử dùng miền `.local` (không nhận được thư): **không bao giờ gửi email thật** |

### Cô lập database kiểm thử
Trước toàn bộ bộ test, `tests/setup/globalSetup.js` lần lượt:
1. Lấy URL database kiểm thử:
   - Có `TEST_DATABASE_URL` thì dùng biến này.
   - Không có thì đổi tên database trong `DATABASE_URL` thành `<tên>_test`. Không cần chép mật khẩu ra file khác.
2. **Kiểm tra chốt an toàn:** tên database phải kết thúc bằng `_test`, nếu không thì dừng ngay. Có test riêng: `testDatabaseGuard.test.js`.
3. Tạo database nếu chưa có, chạy `prisma migrate deploy` (chỉ áp migration có sẵn, không đổi schema).
4. Xóa sạch dữ liệu các bảng của `duchome_test`, chạy `prisma/seed.js` (admin, tài khoản mẫu, tiện nghi), làm trống `uploads-test`.

`tests/setup/env.js` trỏ `DATABASE_URL` sang database kiểm thử trước khi mỗi file test nạp Prisma.

**Đã kiểm tra sau khi chạy:** `duchome` vẫn 5 tài khoản, không có dữ liệu test; `backend/uploads/rooms` không có file mới.

## 2. Kết quả theo file test

| File | Nội dung | Số ca | Đạt |
|---|---|---|---|
| `auth.test.js` | UC-01 đăng ký, UC-02 đăng nhập, token, khóa tài khoản | 27 | 27 |
| `users.test.js` | UC-10 hồ sơ, ảnh đại diện | 12 | 12 |
| `profilePersonalization.test.js` | **UC-10 cá nhân hóa hồ sơ**: các mục giới thiệu, nhu cầu thuê, chủ trọ thấy hồ sơ người thuê, trang phòng có giờ nhận liên hệ | 17 | 17 |
| `search.test.js` | UC-11 tìm phòng, lọc, sắp xếp, phân trang, tham số sai; khu vực đang có phòng, khớp đúng tên khu vực | 22 | 22 |
| `amenities.test.js` | Danh sách tiện ích (UC-11, UC-15) | 2 | 2 |
| `locations.test.js` | **Danh mục địa giới** sau sáp nhập: 34 tỉnh/thành, 3.321 phường/xã, mã tỉnh sai (UC-15) | 3 | 3 |
| `roomDetail.test.js` | UC-12 chi tiết phòng, lượt xem | 13 | 13 |
| `posts.test.js` | UC-15 đăng tin (nhà, phòng, ảnh, tin), UC-16 quản lý tin; địa chỉ phải đúng danh mục | 31 | 31 |
| `adminPosts.test.js` | UC-07 kiểm duyệt tin | 15 | 15 |
| `adminUsers.test.js` | UC-08 quản lý tài khoản | 13 | 13 |
| `rentalRequests.test.js` | UC-03 gửi yêu cầu, UC-13 theo dõi, hủy | 22 | 22 |
| `rentalApproval.test.js` | UC-04 duyệt/từ chối, tạo hợp đồng, đồng thời | 21 | 21 |
| `invoices.test.js` | UC-05 chỉ số điện nước, lập/sửa hóa đơn | 23 | 23 |
| `invoicePayments.test.js` | UC-06 danh sách hóa đơn, ghi nhận thanh toán | 10 | 10 |
| `contracts.test.js` | UC-14 hợp đồng, hóa đơn của tôi | 8 | 8 |
| `contractTermination.test.js` | **UC-18 Kết thúc hợp đồng** | 6 | 6 |
| `propertyUpdate.test.js` | **UC-19 Sửa thông tin nhà trọ**, chuyển phòng sang nhà trọ khác, địa chỉ kiểu cũ | 9 | 9 |
| `myRooms.test.js` | **UC-20 Phòng của tôi**: số phòng trống/đã thuê/chưa hiển thị, tin mới nhất, hợp đồng hiệu lực, phân quyền | 3 | 3 |
| `reviews.test.js` | **UC-21 Bình luận và đánh giá phòng**: quyền theo vai trò, chấm sao + ảnh chỉ người đã thuê, trả lời, sửa, xóa, Admin ẩn/hiện, sao ở trang tìm phòng, xóa phòng kéo theo bình luận, quyền người đang xem | 12 | 12 |
| `statistics.test.js` | UC-09 thống kê chủ trọ | 12 | 12 |
| `statisticsAdmin.test.js` | UC-09 thống kê Admin | 14 | 14 |
| `transactionRetry.test.js` | Thử lại transaction khi deadlock | 4 | 4 |
| `passwordReset.test.js` | **UC-17 Quên mật khẩu** | 10 | 10 |
| `changePassword.test.js` | **UC-22 Đổi mật khẩu** | 7 | 7 |
| `security.test.js` | Header bảo mật, giới hạn đăng nhập / đăng ký / quên mật khẩu / đổi mật khẩu sai, kiểm tra `.env` production | 10 | 10 |
| `seed.test.js` | Seed lấy email từ `.env`, tự đổi email `@duchome.local` cũ | 3 | 3 |
| `e2e/fullFlow.test.js` | **Kịch bản xuyên suốt** | 15 | 15 |
| `permissions.test.js` | **Ma trận phân quyền** (61 endpoint + kiểm tra không sót route) | 62 | 62 |
| `testDatabaseGuard.test.js` | Chốt an toàn database kiểm thử | 2 | 2 |
| **Tổng** | | **408** | **408** |

Mỗi use case có **ít nhất một ca đúng và một ca ngoại lệ**: dữ liệu sai (400), sai quyền (403), không tồn tại (404), xung đột trạng thái hoặc trùng (409). Danh sách ca ở mục 4.

> **Nguồn ca ngoại lệ:** lấy theo đặc tả trong các task đã thực hiện (luồng chính, luồng ngoại lệ, quy tắc nghiệp vụ của từng use case). Báo cáo phân tích thiết kế (docx/pdf) không có trong repo nên chưa đối chiếu được từng bước; nếu có file báo cáo, nên rà lại cột "Ca ngoại lệ" ở mục 4.

## 3. Kịch bản xuyên suốt (`tests/e2e/fullFlow.test.js`)

Chạy bằng API, mọi bước nối tiếp nhau. Số liệu tính tay:
- Phòng 2.500.000 đ.
- Điện 50 kWh × 3.500 đ = 175.000 đ.
- Nước 4 m³ × 15.000 đ = 60.000 đ.
- Phí dịch vụ Wifi 100.000 đ + Rác 20.000 đ = 120.000 đ.
- **Tổng 2.855.000 đ.**

| Bước | UC | Hành động và kiểm tra | KQ |
|---|---|---|---|
| 1 | UC-01 | OWNER đăng ký, nhận token, vai trò OWNER | Đạt |
| 2 | UC-15 | Tạo nhà trọ kèm giá điện nước, 2 phí dịch vụ | Đạt |
| 3 | UC-15 | Tạo phòng có 2 ảnh PNG và 2 tiện nghi | Đạt |
| 4 | UC-15, UC-11 | Đăng tin → chờ duyệt; tìm theo quận chưa thấy phòng | Đạt |
| 5 | UC-07 | ADMIN thấy tin trong hàng đợi, duyệt → APPROVED | Đạt |
| 6 | UC-01, UC-02, UC-11 | TENANT đăng ký, đăng nhập lại; tìm theo quận thấy đúng 1 phòng | Đạt |
| 7 | UC-12 | Chi tiết: 2 ảnh, giá, 2 phí dịch vụ, lượt xem = 1 | Đạt |
| 8 | UC-03, UC-13 | Gửi yêu cầu (vào ở sau 3 ngày); "Yêu cầu của tôi" ở trạng thái chờ | Đạt |
| 9 | UC-04 | OWNER thấy yêu cầu, duyệt → hợp đồng `HD-YYYYMM-nnnn`, giá 2.500.000 đ; phòng RENTED, mất khỏi tìm kiếm | Đạt |
| 10 | UC-14 | TENANT thấy đúng 1 hợp đồng ACTIVE | Đạt |
| 11 | UC-05 | Nhập chỉ số tháng này → hóa đơn đúng từng khoản, tổng 2.855.000 đ, chưa thanh toán | Đạt |
| 12 | UC-14 | TENANT thấy hóa đơn, tổng nợ 2.855.000 đ | Đạt |
| 13 | UC-06, UC-14 | Ghi nhận thanh toán → PAID; ghi nhận lại → 409; TENANT hết nợ | Đạt |
| 14 | UC-09 | Thống kê OWNER: doanh thu 2.855.000 đ, phân rã đúng, công nợ 0, lấp đầy 100%, 1 yêu cầu đã duyệt | Đạt |
| 15 | UC-09 | Thống kê ADMIN tăng đúng: +2.855.000 đ, +1 hóa đơn, +1 OWNER, +1 TENANT, +1 tin duyệt, +1 hợp đồng | Đạt |

## 4. Bảng truy vết use case → endpoint → kiểm thử

| UC | Tên | Endpoint | Test tự động (ca đúng / ngoại lệ tiêu biểu) | Xuyên suốt | Giao diện (checklist) | KQ |
|---|---|---|---|---|---|---|
| UC-01 | Đăng ký | `POST /auth/register` | `auth` (27): TENANT/OWNER đăng ký 201 / thiếu họ tên, email sai, mật khẩu < 8, SĐT sai, vai trò ADMIN → 400; trùng email → 409 | B1, B6 | #6, #7 | Đạt |
| UC-02 | Đăng nhập | `POST /auth/login`, `GET /auth/me`, `GET /auth/admin-ping` | `auth`: đăng nhập 200, token chỉ có id + role / sai mật khẩu 401, bị khóa 403, token sai/hết hạn 401 | B6 | #10, #11 | Đạt |
| UC-03 | Gửi yêu cầu thuê | `POST /rental-requests` | `rentalRequests` (22): 201 / ngày quá khứ, quá 1 năm, sai định dạng → 400; gửi trùng, phòng đã thuê → 409; tin chưa duyệt, chủ trọ bị khóa → 404; 3 lệnh đồng thời chỉ 1 thành công | B8 | #28, #29 | Đạt |
| UC-04 | Duyệt yêu cầu, tạo hợp đồng | `GET /rental-requests/received`, `PATCH …/:id/approve`, `PATCH …/:id/reject` | `rentalApproval` (21): duyệt → hợp đồng, phòng RENTED, yêu cầu khác tự từ chối / ngày sai, cọc âm → 400; duyệt lại → 409; OWNER khác → 403; duyệt đồng thời chỉ 1 hợp đồng; lỗi giữa transaction → rollback | B9 | #16, #17 | Đạt |
| UC-05 | Nhập chỉ số, lập hóa đơn | `GET /contracts/active`, `POST /invoices`, `PUT /invoices/:id` | `invoices` (23): tính tiền đúng, chỉ số cũ tự lấy / chỉ số mới < cũ, tháng ngoài hợp đồng, tháng tương lai → 400; trùng tháng → 409; hợp đồng đã kết thúc → 409 | B11 | #18, #19 | Đạt |
| UC-06 | Ghi nhận thanh toán | `GET /invoices`, `PATCH /invoices/:id/pay` | `invoicePayments` (10): PAID, lọc, tổng thu / ngày tương lai, trước tháng hóa đơn → 400; ghi nhận lại → 409; 2 lệnh đồng thời chỉ 1 thành công | B13 | #20–#22 | Đạt |
| UC-07 | Kiểm duyệt tin | `GET /admin/posts`, `GET /admin/posts/:id`, `PATCH …/approve`, `PATCH …/reject` | `adminPosts` (15): duyệt, từ chối có lý do / thiếu lý do → 400; duyệt lại → 409; không tồn tại → 404; duyệt đồng thời | B5 | #32–#35 | Đạt |
| UC-08 | Quản lý tài khoản | `GET /admin/users`, `PATCH …/lock`, `PATCH …/unlock` | `adminUsers` (13): tìm, lọc, khóa/mở khóa / tham số sai → 400; khóa lại → 409; khóa ADMIN → 403; 2 Admin khóa cùng lúc | — | #36, #37 | Đạt |
| UC-09 | Thống kê | `GET /statistics/owner`, `GET /statistics/admin` | `statistics` (12), `statisticsAdmin` (14): khớp số tính tay, ranh giới giờ Việt Nam / khoảng tháng sai, > 24 tháng → 400; sai vai trò → 403 | B14, B15 | #25, #38 | Đạt |
| UC-10 | Hồ sơ cá nhân | `GET /users/me`, `PUT /users/me`, `GET/PUT /users/me/preferences` | `users` (12): cập nhật, đổi ảnh đại diện / họ tên trống, SĐT sai, sửa email/role → 400; ảnh sai loại, > 2 MB → 400. `profilePersonalization` (17): lưu giới tính, ngày sinh, giới thiệu, nghề nghiệp, thói quen (JSON và multipart); không gửi thì giữ, chuỗi rỗng thì xóa; chủ trọ thấy tuổi (không thấy ngày sinh), nghề nghiệp, thói quen trong yêu cầu thuê; trang phòng có giới thiệu, giờ nhận liên hệ của chủ trọ; lưu, thay toàn bộ nhu cầu thuê / giá trị sai, chưa đủ 15 tuổi, ngày sinh tương lai, giờ liên hệ sai dạng hoặc đảo ngược, nghề nghiệp của chủ trọ, giờ liên hệ của người thuê, ngân sách từ > đến, phường không thuộc tỉnh, tiện ích không tồn tại, ngày vào ở đã qua → 400; chủ trọ, Admin gọi nhu cầu thuê → 403. API nhu cầu thuê giữ lại để chatbot dùng, trang hồ sơ không còn khối này | — | #8, #9, #153–#158 | Đạt |
| UC-11 | Tìm phòng | `GET /rooms`, `GET /rooms/locations`, `GET /amenities` | `search` (22), `amenities` (2): lọc khu vực khớp đúng tên (không phân biệt hoa thường, dấu), giá, diện tích, tiện ích, sắp xếp; khu vực đang có phòng chỉ đếm phòng còn trống có tin đã duyệt của chủ trọ không bị khóa, số phòng ở danh sách bằng số kết quả tìm / giá từ > giá đến, giá âm, trang 0 → 400 | B4, B6, B9 | #1–#3, #67–#72 | Đạt |
| UC-12 | Xem chi tiết phòng | `GET /rooms/:id` | `roomDetail` (13): đủ thông tin, lượt xem không tính trùng / id sai, tin chưa duyệt/bị từ chối, chủ trọ bị khóa → 404 | B7 | #4, #5, #26 | Đạt |
| UC-13 | Theo dõi yêu cầu thuê | `GET /rental-requests/mine`, `DELETE /rental-requests/:id` | `rentalRequests`: danh sách của mình, lọc, hủy / hủy yêu cầu đã duyệt → 409; của người khác → 403 | B8 | #27 | Đạt |
| UC-14 | Xem hợp đồng, hóa đơn | `GET /contracts/mine`, `GET /contracts/:id`, `GET /invoices/mine`, `GET /invoices/:id` | `contracts` (8) và một phần `invoices`: hợp đồng, công nợ, hóa đơn / người ngoài hợp đồng → 404; sai vai trò → 403 | B10, B12, B13 | #23, #24, #30 | Đạt |
| UC-15 | Đăng tin | `POST /properties`, `GET /properties`, `POST /rooms`, `POST /posts`, `GET /locations/provinces[/:id/wards]` | `posts` (31), `locations` (3): tỉnh/phường phải có trong danh mục địa giới mới, phường thuộc đúng tỉnh (sai → 400), quận/huyện không bắt buộc; danh mục 34 tỉnh / 3.321 phường, mã tỉnh sai → 404; tạo nhà, phòng có ảnh, tin chờ duyệt / giá 0, thiếu trường, ảnh sai loại hoặc > 5 MB → 400; trùng mã phòng, phòng đã có tin → 409 | B2–B4 | #12–#14, #61–#62 | Đạt |
| UC-17 | Quên mật khẩu | `POST /auth/forgot-password`, `POST /auth/reset-password` | `passwordReset` (10), `security` (giới hạn): gửi thư đúng người, liên kết 15 phút, đổi xong đăng nhập bằng mật khẩu mới, phiên cũ bị hủy / email chưa đăng ký → cùng thông báo, không gửi thư; tài khoản bị khóa không nhận thư; email sai → 400; liên kết đã dùng, hết hạn, bị sửa, sai mục đích → 400; mật khẩu < 8 → 400; bấm 2 lần cùng lúc chỉ 1 thành công; quá 5 lần / giờ → 429 | — | #39–#46 | Đạt |
| UC-22 | Đổi mật khẩu (đã đăng nhập) | `POST /auth/change-password` | `changePassword` (7), `security` (giới hạn): đúng mật khẩu hiện tại → 200 kèm token mới, token cũ và phiên ở thiết bị khác → 401, đăng nhập bằng mật khẩu mới, gửi thư báo kèm liên kết Quên mật khẩu (không chứa mật khẩu) / chưa đăng nhập → 401; sai mật khẩu hiện tại → 400 (không phải 401, phiên vẫn còn, không gửi thư); mật khẩu mới trùng cũ, dưới 8 ký tự, thiếu trường, sai kiểu → 400; bấm 2 lần cùng lúc chỉ 1 thành công; sai quá 5 lần / 15 phút / tài khoản → 429 | — | #149–#152 (giao diện) | Đạt |
| UC-18 | Kết thúc hợp đồng (trả phòng) | `PATCH /contracts/:id/terminate` | `contractTermination` (6): người thuê hoặc chủ trọ kết thúc, ghi ai kết thúc và lý do, phòng về còn trống và hiện lại trên trang tìm phòng, hóa đơn còn nợ vẫn giữ / thiếu lý do hoặc quá 160 ký tự → 400; người ngoài hợp đồng → 404; ADMIN → 403; đã kết thúc → 409; không lập được hóa đơn mới → 409; hai bên bấm cùng lúc chỉ 1 thành công | — | #50–#55 | Đạt |
| UC-19 | Sửa thông tin nhà trọ (đổi vị trí) | `PUT /properties/:id`, `PUT /rooms/:id` kèm `propertyId` | `propertyUpdate` (7): sửa tên, giá điện nước, thay phí dịch vụ (tin giữ nguyên); đổi địa chỉ thì tin đã duyệt của mọi phòng về chờ duyệt và báo số tin; chuyển phòng sang nhà trọ khác của mình thì tin về chờ duyệt / đang có hợp đồng thì không đổi được địa chỉ (409) nhưng vẫn đổi được giá; dữ liệu sai → 400; OWNER khác, TENANT → 403; không tồn tại → 404; chuyển sang nhà trọ người khác → 403; trùng mã phòng ở nhà trọ mới → 409; phòng đang có hợp đồng không chuyển được → 409; nhà trọ lưu địa chỉ kiểu cũ giữ nguyên tỉnh/phường thì vẫn sửa được (kể cả khi có hợp đồng), đổi sang địa chỉ cũ khác → 400 | — | #56–#60, #63–#65 | Đạt |
| UC-20 | Phòng của tôi (chủ trọ) | `GET /rooms/mine` | `myRooms` (3): đếm tổng / còn trống / đã thuê / trống mà chưa có tin đã duyệt; mỗi phòng có nhà trọ, ảnh bìa, tin mới nhất (tin bị từ chối rồi gửi lại thì lấy tin mới), hợp đồng hiệu lực kèm người thuê (không lấy hợp đồng đã kết thúc, không lộ email) / chủ trọ khác chỉ thấy phòng của mình; TENANT → 403; chưa đăng nhập → 401 | — | #73–#77 | Đạt |
| UC-21 | Bình luận và đánh giá phòng | `GET/POST /rooms/:id/reviews`, `PUT/DELETE /reviews/:id`, `GET /admin/reviews`, `PATCH /admin/reviews/:id/status` | `reviews` (11): công khai xem tổng hợp (trung bình, phân bố 1–5, số bình luận); người chưa thuê bình luận được nhưng chấm sao / gửi ảnh → 403 (ảnh vừa tải bị xóa); người đã thuê (hợp đồng kết thúc hoặc đang hiệu lực) chấm sao + tối đa 5 ảnh, lần 2 → 409, nội dung trống / quá 1000 ký tự / sao ngoài 1–5 / quá 5 ảnh → 400; chủ của phòng chỉ trả lời (bình luận gốc → 403), chủ trọ khác → 403, trả lời kèm sao → 400, trả lời câu trả lời → 404; phòng chưa có tin đã duyệt → 404; sửa (chỉ người viết, bỏ ảnh thì xóa file); Admin ẩn → không còn công khai, lọc được, hiện lại, trạng thái sai → 400; xóa bình luận gốc xóa cả trả lời và file; sao trung bình hiện ở trang tìm phòng; xóa phòng xóa luôn bình luận; có token thì trả quyền người đang xem (đã thuê, chủ phòng, đánh giá đã có kể cả ở trang sau), token sai coi như khách | — | #78–#86, #93 | Đạt |
| UC-16 | Quản lý tin đăng | `GET /posts/mine`, `PUT/DELETE /posts/:id`, `PUT/DELETE /rooms/:id`, `PATCH /rooms/:id/status` | `posts`: sửa tin quay về chờ duyệt, xóa, đổi trạng thái phòng, phân trang / OWNER khác → 403; phòng có hợp đồng không xóa được → 409 | — | #15 | Đạt |

Ngoài ra, **mọi endpoint của 22 use case đều nằm trong ma trận phân quyền** (mục 5). Kiểm thử tự động đảm bảo ma trận khớp đúng danh sách route trong `src/routes`.

## 5. Ma trận phân quyền (`tests/permissions.test.js`)

Cách kiểm thử: mỗi endpoint được gọi với id không tồn tại và body rỗng.
- **✓** (vai trò được phép): không bao giờ nhận 401/403; nhận 200, hoặc 400/404 do dữ liệu kiểm thử rỗng.
- **403** (vai trò không được phép): bị chặn.
- Cột "Bị khóa": tài khoản TENANT đã bị Admin khóa, dùng token còn hạn.

`/contracts/:id` và `/invoices/:id` cho phép mọi vai trò đã đăng nhập, nhưng người không thuộc hợp đồng nhận **404** (không lộ sự tồn tại). Phần này kiểm thử trong `contracts.test.js` và `invoices.test.js`.

| # | UC | Endpoint | Khách | Token sai | Bị khóa | TENANT | OWNER | ADMIN | KQ |
|---|---|---|---|---|---|---|---|---|---|
| 1 | — | `GET /api/health` | ✓ | — | — | ✓ | ✓ | ✓ | Đạt |
| 2 | UC-01 | `POST /api/auth/register` | ✓ | — | — | ✓ | ✓ | ✓ | Đạt |
| 3 | UC-02 | `POST /api/auth/login` | ✓ | — | — | ✓ | ✓ | ✓ | Đạt |
| 4 | UC-02 | `GET /api/auth/me` | 401 | 401 | 403 | ✓ | ✓ | ✓ | Đạt |
| 5 | UC-02 | `GET /api/auth/admin-ping` | 401 | 401 | 403 | 403 | 403 | ✓ | Đạt |
| 6 | UC-17 | `POST /api/auth/forgot-password` | ✓ | — | — | ✓ | ✓ | ✓ | Đạt |
| 7 | UC-17 | `POST /api/auth/reset-password` | ✓ | — | — | ✓ | ✓ | ✓ | Đạt |
| 8 | UC-10 | `GET /api/users/me` | 401 | 401 | 403 | ✓ | ✓ | ✓ | Đạt |
| 9 | UC-10 | `PUT /api/users/me` | 401 | 401 | 403 | ✓ | ✓ | ✓ | Đạt |
| 10 | UC-11 | `GET /api/rooms` | ✓ | — | — | ✓ | ✓ | ✓ | Đạt |
| 11 | UC-11 | `GET /api/amenities` | ✓ | — | — | ✓ | ✓ | ✓ | Đạt |
| 51 | UC-11 | `GET /api/rooms/locations` | ✓ | — | — | ✓ | ✓ | ✓ | Đạt |
| 52 | UC-20 | `GET /api/rooms/mine` | 401 | 401 | 403 | 403 | ✓ | 403 | Đạt |
| 53 | UC-21 | `GET /api/rooms/:id/reviews` | ✓ | — | — | ✓ | ✓ | ✓ | Đạt |
| 54 | UC-21 | `POST /api/rooms/:id/reviews` | 401 | 401 | 403 | ✓ | ✓ | 403 | Đạt |
| 55 | UC-21 | `PUT /api/reviews/:id` | 401 | 401 | 403 | ✓ | ✓ | 403 | Đạt |
| 56 | UC-21 | `DELETE /api/reviews/:id` | 401 | 401 | 403 | ✓ | ✓ | 403 | Đạt |
| 57 | UC-21 | `GET /api/admin/reviews` | 401 | 401 | 403 | 403 | 403 | ✓ | Đạt |
| 58 | UC-21 | `PATCH /api/admin/reviews/:id/status` | 401 | 401 | 403 | 403 | 403 | ✓ | Đạt |
| 59 | UC-22 | `POST /api/auth/change-password` | 401 | 401 | 403 | ✓ | ✓ | ✓ | Đạt |
| 60 | UC-10 | `GET /api/users/me/preferences` | 401 | 401 | 403 | ✓ | 403 | 403 | Đạt |
| 61 | UC-10 | `PUT /api/users/me/preferences` | 401 | 401 | 403 | ✓ | 403 | 403 | Đạt |
| 12 | UC-12 | `GET /api/rooms/:id` | ✓ | — | — | ✓ | ✓ | ✓ | Đạt |
| 13 | UC-15 | `POST /api/properties` | 401 | 401 | 403 | 403 | ✓ | 403 | Đạt |
| 14 | UC-15 | `GET /api/properties` | 401 | 401 | 403 | 403 | ✓ | 403 | Đạt |
| 15 | UC-15 | `POST /api/rooms` | 401 | 401 | 403 | 403 | ✓ | 403 | Đạt |
| 16 | UC-16 | `PUT /api/rooms/:id` | 401 | 401 | 403 | 403 | ✓ | 403 | Đạt |
| 17 | UC-16 | `PATCH /api/rooms/:id/status` | 401 | 401 | 403 | 403 | ✓ | 403 | Đạt |
| 18 | UC-16 | `DELETE /api/rooms/:id` | 401 | 401 | 403 | 403 | ✓ | 403 | Đạt |
| 19 | UC-15 | `POST /api/posts` | 401 | 401 | 403 | 403 | ✓ | 403 | Đạt |
| 20 | UC-16 | `GET /api/posts/mine` | 401 | 401 | 403 | 403 | ✓ | 403 | Đạt |
| 21 | UC-16 | `PUT /api/posts/:id` | 401 | 401 | 403 | 403 | ✓ | 403 | Đạt |
| 22 | UC-16 | `DELETE /api/posts/:id` | 401 | 401 | 403 | 403 | ✓ | 403 | Đạt |
| 23 | UC-07 | `GET /api/admin/posts` | 401 | 401 | 403 | 403 | 403 | ✓ | Đạt |
| 24 | UC-07 | `GET /api/admin/posts/:id` | 401 | 401 | 403 | 403 | 403 | ✓ | Đạt |
| 25 | UC-07 | `PATCH /api/admin/posts/:id/approve` | 401 | 401 | 403 | 403 | 403 | ✓ | Đạt |
| 26 | UC-07 | `PATCH /api/admin/posts/:id/reject` | 401 | 401 | 403 | 403 | 403 | ✓ | Đạt |
| 27 | UC-08 | `GET /api/admin/users` | 401 | 401 | 403 | 403 | 403 | ✓ | Đạt |
| 28 | UC-08 | `PATCH /api/admin/users/:id/lock` | 401 | 401 | 403 | 403 | 403 | ✓ | Đạt |
| 29 | UC-08 | `PATCH /api/admin/users/:id/unlock` | 401 | 401 | 403 | 403 | 403 | ✓ | Đạt |
| 30 | UC-03 | `POST /api/rental-requests` | 401 | 401 | 403 | ✓ | 403 | 403 | Đạt |
| 31 | UC-13 | `GET /api/rental-requests/mine` | 401 | 401 | 403 | ✓ | 403 | 403 | Đạt |
| 32 | UC-13 | `DELETE /api/rental-requests/:id` | 401 | 401 | 403 | ✓ | 403 | 403 | Đạt |
| 33 | UC-04 | `GET /api/rental-requests/received` | 401 | 401 | 403 | 403 | ✓ | 403 | Đạt |
| 34 | UC-04 | `PATCH /api/rental-requests/:id/approve` | 401 | 401 | 403 | 403 | ✓ | 403 | Đạt |
| 35 | UC-04 | `PATCH /api/rental-requests/:id/reject` | 401 | 401 | 403 | 403 | ✓ | 403 | Đạt |
| 36 | UC-05 | `GET /api/contracts/active` | 401 | 401 | 403 | 403 | ✓ | 403 | Đạt |
| 37 | UC-05 | `POST /api/invoices` | 401 | 401 | 403 | 403 | ✓ | 403 | Đạt |
| 38 | UC-05 | `PUT /api/invoices/:id` | 401 | 401 | 403 | 403 | ✓ | 403 | Đạt |
| 39 | UC-06 | `GET /api/invoices` | 401 | 401 | 403 | 403 | ✓ | 403 | Đạt |
| 40 | UC-06 | `PATCH /api/invoices/:id/pay` | 401 | 401 | 403 | 403 | ✓ | 403 | Đạt |
| 41 | UC-14 | `GET /api/contracts/mine` | 401 | 401 | 403 | ✓ | ✓ | 403 | Đạt |
| 42 | UC-14 | `GET /api/contracts/:id` | 401 | 401 | 403 | ✓ | ✓ | ✓ | Đạt |
| 43 | UC-14 | `GET /api/invoices/mine` | 401 | 401 | 403 | ✓ | 403 | 403 | Đạt |
| 44 | UC-14 | `GET /api/invoices/:id` | 401 | 401 | 403 | ✓ | ✓ | ✓ | Đạt |
| 45 | UC-09 | `GET /api/statistics/owner` | 401 | 401 | 403 | 403 | ✓ | 403 | Đạt |
| 46 | UC-09 | `GET /api/statistics/admin` | 401 | 401 | 403 | 403 | 403 | ✓ | Đạt |
| 47 | UC-18 | `PATCH /api/contracts/:id/terminate` | 401 | 401 | 403 | ✓ | ✓ | 403 | Đạt |
| 48 | UC-19 | `PUT /api/properties/:id` | 401 | 401 | 403 | 403 | ✓ | 403 | Đạt |
| 49 | UC-15 | `GET /api/locations/provinces` | ✓ | — | — | ✓ | ✓ | ✓ | Đạt |
| 50 | UC-15 | `GET /api/locations/provinces/:id/wards` | ✓ | — | — | ✓ | ✓ | ✓ | Đạt |

**61/61 endpoint đúng ma trận, không ô nào sai.** (Dòng 51–56 đặt cạnh các endpoint phòng.)

## 6. Kiểm thử giao diện

Chi tiết ở [checklist-giao-dien.md](checklist-giao-dien.md).
- 38 bước, phủ đủ 16 use case và cả 3 vai trò cộng với khách. **38/38 đạt.**
- Số liệu trên giao diện được đối chiếu với API và với số tính tay.
- Dữ liệu kiểm thử (`@e2e.test.duchome.local`) đã xóa sau khi chạy.
- Bổ sung 23–24/11/2026 (làm mới giao diện trang chủ và các trang đăng nhập, đăng ký): bước 87–111 trong checklist (gồm vá hiệu năng: ảnh có kích thước, tách gói JS 1505 → 895 KB, font 12 → 4 file), **đạt hết**; trang chủ và trang đăng nhập kiểm thêm bằng bộ kiểm tra của skill taste-skill trên bản build production.

## 7. Danh sách lỗi và phân loại

**Mức độ:**
- **Nghiêm trọng:** sai tiền, lộ quyền, mất dữ liệu, sập. Sửa ngay.
- **Trung bình:** sai chức năng nhưng có cách khác để làm. Sửa nếu không phải đổi kiến trúc.
- **Nhẹ:** hiển thị hoặc trải nghiệm. Ghi vào danh sách tồn đọng.

### 7.1. Lỗi phát hiện trong đợt kiểm thử

| Mã | Mức | Mô tả | Xử lý |
|---|---|---|---|
| — | Nghiêm trọng | Không có | — |
| — | Trung bình | Không có | — |
| L-1 | Nhẹ | Yêu cầu thuê không có `expectedMoveIn` thì giao diện hiện "Ngày dự kiến vào ở: ." với ngày trống. Chỉ gặp với dữ liệu chèn thẳng vào DB, vì API luôn bắt buộc trường này. | **Đã sửa (Task #21):** `formatDay` trả "—"; trang chi tiết phòng ẩn dòng này |
| L-2 | Nhẹ | Trang Tổng quan người thuê vẫn là khung tạm "Chức năng sắp có" | **Đã sửa (Task #21):** thẻ số yêu cầu đang chờ, hợp đồng hiệu lực, tổng nợ, kèm liên kết đi nhanh |
| D-1 | Nhẹ | `npm audit` đầy đủ: 38 lỗ hổng (34 high) đều trong chuỗi dependency của Jest (`picomatch`, `glob`, `minimatch`), chỉ dùng khi chạy test. **Dependency chạy thật: 0 lỗ hổng.** | Chấp nhận rủi ro: `picomatch` chưa có bản vá (mọi bản ≤ 4.0.7); `glob`/`minimatch` chỉ vá ở major mới, ép `overrides` dễ làm hỏng Jest. Theo dõi bản vá |
| U-1 | Nhẹ | Biểu tượng "×" xóa chữ (12px) và nút "…" khi tab bị tràn (31px) nhỏ hơn mức 40px nên có trên điện thoại | **Đã sửa (Task #21):** CSS dưới 768px; "×" có vùng chạm 32×32 nằm trong ô cao 40px, nút "…" tối thiểu 40×40 |
| T-1 | Cần xác nhận | Trong Browser pane, hiệu ứng đóng modal của antd có lúc đứng ở khung đầu nên lớp phủ chặn click. Nghi do môi trường: pane không vẽ khung hình cho hiệu ứng (`Animation.currentTime` = 0). | Mở trên Chrome/Edge thường: tạo nhà trọ trong trang Đăng tin rồi bấm ngay vào ô "Mã phòng" |

### 7.2. Vấn đề của bộ kiểm thử, đã sửa (không phải lỗi ứng dụng)

| Vấn đề | Cách sửa |
|---|---|
| Khi chuyển sang Jest, 11 ca so sánh mảng lỗi "Compared values have no visual difference": `fetch().json()` tạo mảng ngoài vm của Jest, nên `assert.deepStrictEqual` coi prototype là khác | Đọc JSON trong vm của test: `JSON.parse(await res.text())` (6 file) |

### 7.3. Lỗi đã sửa ở các task trước (để đối chiếu)

- Task #13: test chập chờn do deadlock MySQL. Đã thêm `withDeadlockRetry` và chạy file tuần tự.
- Task #16: lỗi `ONLY_FULL_GROUP_BY` do bí danh `month` trùng tên cột.
- Task #18b: mất kết nối máy chủ lúc mở app làm đăng xuất người dùng. Nay giữ phiên và hiện nút "Thử lại".

## 8. Danh sách tồn đọng

| Mã | Mức | Việc cần làm | Ước lượng |
|---|---|---|---|
| D-1 | Nhẹ | Theo dõi bản vá `picomatch` / bản Jest mới rồi cập nhật | — |
| T-1 | Cần xác nhận | Thử đóng modal "Tạo nhà trọ mới" trên trình duyệt thường | 5 phút |
| M-1 | Cần cấu hình | Gửi email quên mật khẩu **thật** qua Gmail chưa kiểm chứng (cần App Password của chủ dự án); đã kiểm chứng luồng bằng chế độ in liên kết ra log | 10 phút |
