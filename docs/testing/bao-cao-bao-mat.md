# Báo cáo kiểm tra bảo mật — DUCHOME

- **Ngày:** 26/11/2026; cùng ngày đã xử lý cả 4 phát hiện BM-01 → BM-04 (mục 3).
- **Phạm vi:** backend API (61 endpoint), giao diện React (3 vai trò), thư viện npm của backend và frontend.
- **Cách làm:** thử tấn công như người dùng xấu: token giả, xem/sửa dữ liệu của người khác, gửi thêm trường để leo quyền, chèn mã SQL/script, dữ liệu quá lớn hoặc sai kiểu, ảnh giả, dò thông tin.
- **Kết quả chung:**
  - Bộ test mới `backend/tests/securityAudit.test.js`: **48/48 đạt**. Lần chạy đầu 42/44 đạt, 2 ca lộ ra 2 lỗi mức thấp (BM-01, BM-02); đã sửa, thêm 4 ca upload.
  - Thử XSS trên giao diện: **19 chỗ nhập liệu × 21 trang, không đoạn mã nào chạy.**
  - `npm audit` sau khi vá: frontend **0 lỗ hổng**; backend **0 lỗ hổng mức cao**, thư viện chạy thật 0 lỗ hổng, còn 18 mức vừa trong chuỗi `jest` (chỉ khi chạy test, D-1 của `bao-cao-kiem-thu.md`).
  - **0 lỗi nghiêm trọng, 0 lỗi trung bình.** BM-01, BM-02 đã sửa mã; BM-03, BM-04 đã vá thư viện (không đổi phiên bản Prisma).
  - Toàn bộ bộ test backend: **456/456 đạt** (30 file).

Đã có từ trước, không làm lại ở đợt này (xem `bao-cao-kiem-thu.md`, `tests/security.test.js`, `tests/permissions.test.js`): header bảo mật (helmet, ẩn X-Powered-By, nosniff, HSTS), giới hạn số lần đăng nhập / đăng ký / quên mật khẩu / đổi mật khẩu, kiểm tra biến môi trường khi chạy production, ma trận phân quyền theo vai trò cho cả 61 endpoint.

## 1. Cấu hình

| Thành phần | Lựa chọn |
|---|---|
| Test API | Jest + Supertest trên database kiểm thử `duchome_test`, ảnh vào `uploads-test`; tài khoản thử miền `@secaudit.test.duchome.local`, xóa sạch trước và sau khi chạy |
| Dữ liệu dựng sẵn | 2 chủ trọ (A, B), 2 người thuê (A, B), Admin seed. Chủ trọ A: 1 nhà, 2 phòng có tin đã duyệt; người thuê A thuê phòng 1 (hợp đồng, hóa đơn tháng này, bình luận 5 sao); người thuê B gửi yêu cầu thuê phòng 2 (đang chờ); chủ trọ B có nhà riêng |
| Thử XSS giao diện | Backend 5001 + frontend 5174 trên database dev, 2 tài khoản `@e2e.test.duchome.local` tạo riêng rồi xóa sạch; Admin thật chỉ mở xem, không bấm duyệt/khóa/ẩn |
| Lệnh chạy | `cd backend && npm test -- securityAudit` (khoảng 5 giây) |

## 2. Kết quả theo nhóm

| # | Nhóm | Thử những gì | Kết quả |
|---|---|---|---|
| 1 | Token giả | Sửa payload giữ chữ ký cũ (đổi id, role ADMIN); token `alg: none`; ký bằng khóa khác; token đúng khóa nhưng hết hạn; đúng khóa nhưng thiếu dấu vân tay mật khẩu (`pwd`); header sai dạng (thiếu `Bearer`, `Basic`, rỗng, chuỗi rác); token đúng khóa ghi `role: ADMIN` cho người thuê | **7/7 đạt.** Mọi token giả trả 401. Quyền luôn lấy từ database, role ghi trong token không có tác dụng (403 ở trang Admin) |
| 2 | Xem / sửa dữ liệu của người khác (IDOR) | Chủ trọ B gọi sửa nhà, sửa / đổi trạng thái / xóa phòng, sửa / xóa tin của A; tạo phòng trong nhà A, đăng tin cho phòng A; duyệt / từ chối yêu cầu thuê gửi A; xem / kết thúc hợp đồng, xem / lập / sửa / ghi nhận thu hóa đơn của A. Người thuê B xem / kết thúc hợp đồng, xem hóa đơn của A; người thuê A hủy yêu cầu của B; 3 người khác sửa / xóa bình luận của người thuê A; người thuê B chấm sao phòng chưa thuê. Danh sách của B có lẫn dữ liệu A không | **10/10 đạt.** Mọi lần thử trả 403 hoặc 404; danh sách của B trống; kiểm lại database: nhà, phòng, tin, yêu cầu, hợp đồng, hóa đơn, bình luận của A không đổi |
| 3 | Gửi thêm trường để leo quyền | Đăng ký vai trò ADMIN; đăng ký kèm `status`, `avatar`; sửa hồ sơ kèm `role`, `status`, `email`, `password`; JSON có `__proto__` / `constructor.prototype`; tạo tin kèm `status: APPROVED`, `viewCount`; duyệt yêu cầu kèm `price: 1`, `status`; lập hóa đơn kèm `totalAmount`, `roomAmount`, `status: PAID`; chủ trọ A chuyển phòng sang nhà của B | **8/8 đạt.** Đăng ký ADMIN bị 400; các trường thêm bị bỏ qua: vai trò, email, mật khẩu không đổi; tin vẫn chờ duyệt; hợp đồng lấy giá phòng; hóa đơn do máy chủ tính, chưa thanh toán; phòng vẫn thuộc nhà cũ; không nhiễm prototype |
| 4 | Chèn mã SQL, script | Chuỗi SQL (`' OR 1=1 --`, `UNION SELECT password`, `; DROP TABLE`, `%`, `province[$ne]`) ở mọi tham số tìm phòng, bộ lọc trang Admin, hóa đơn, yêu cầu thuê, thống kê; id lạ ở đường dẫn (`1 OR 1=1`, `../../etc/passwd`, `-1`, `1.5`, số 20 chữ số, `0x1`); lưu chuỗi script + SQL vào phần giới thiệu | **4/4 đạt.** Không lỗi máy chủ; `%` không khớp mọi tỉnh; không lộ mật khẩu; chuỗi được lưu nguyên dạng chữ (chỉ cắt khoảng trắng hai đầu), bảng `users` còn nguyên |
| 5 | Giới hạn đầu vào | JSON > 100 KB; JSON sai cú pháp; `limit=100000` ở 8 danh sách; giá âm, `1e309`, `page=0`, giá điện âm, giá nước `1e20`, trường sai kiểu (mảng, object, `null`, `true`), ngày `2026-02-31`, ghi chú 5000 ký tự | **4/4 đạt** (sau khi sửa BM-01). JSON quá lớn: 413 "Dữ liệu gửi lên quá lớn" (trước khi sửa: 500); JSON sai cú pháp: 400; mọi danh sách bị chặn trần 50; số và kiểu sai: 400 |
| 6 | Upload ảnh giả | Ảnh SVG có script; file `.html` khai `text/html`; tên file `../../../evil.png`; ảnh trả về có đúng loại không; file HTML khai `image/png` (ảnh đại diện); 1 ảnh thật + 1 file chạy đổi đuôi `.jpg` (ảnh phòng); file SVG khai `image/webp` (ảnh đánh giá); file rỗng; ảnh thật bị đặt sai đuôi (JPEG khai PNG, WebP khai JPEG) | **9/9 đạt** (sau khi sửa BM-02). SVG, HTML, file giả, file rỗng: 400 kèm lỗi ở đúng trường; mọi file của request bị xóa khỏi đĩa (kể cả ảnh thật đi kèm); phòng, bình luận không được tạo, ảnh đại diện cũ giữ nguyên. Tên file do máy chủ đặt, không thoát khỏi thư mục ảnh; ảnh trả về `Content-Type: image/png` kèm `nosniff`. Ảnh thật bị đặt sai đuôi vẫn được nhận. Thử trên trình duyệt (trang Hồ sơ, tài khoản e2e): file giả hiện lỗi "Ảnh đại diện chỉ nhận JPG, PNG hoặc WEBP", thư mục ảnh không có file mới; ảnh PNG thật lưu và hiện đúng |
| 7 | Lộ thông tin | Tìm mật khẩu băm (`$2a$…`) hoặc trường `password` trong 15 API (đăng nhập, hồ sơ, phòng, bình luận, yêu cầu, hợp đồng, hóa đơn, trang Admin); email ở trang công khai; đăng nhập sai email so với sai mật khẩu; quên mật khẩu với email có / không có; hợp đồng, hóa đơn của người khác so với id không tồn tại; route lạ | **6/6 đạt.** Không API nào trả mật khẩu băm; trang công khai không có email; hai cặp đăng nhập / quên mật khẩu trả cùng mã và cùng câu báo; dữ liệu của người khác và id không tồn tại cùng trả 404 cùng câu báo (không dò được id); route lạ 404, không lộ stack hay tên thư viện |
| 8 | XSS trên giao diện | 19 chỗ chứa `<img src=x onerror=…>`, `<script>…</script>`, `<svg onload=…>`: họ tên + giới thiệu (người thuê, chủ trọ), tên nhà, địa chỉ, phí dịch vụ, mã phòng, mô tả phòng, tiêu đề + mô tả tin (đã duyệt, đang chờ), ghi chú yêu cầu (đang chờ, bị từ chối), câu trả lời của chủ trọ, lý do kết thúc hợp đồng, bình luận, trả lời bình luận. Mở 21 trang: trang chủ, tìm phòng, chi tiết phòng; người thuê (tổng quan, hợp đồng, yêu cầu, hồ sơ); chủ trọ (tổng quan, phòng, tin, yêu cầu, hợp đồng, hóa đơn, thống kê, hồ sơ); Admin (tổng quan, duyệt tin, chi tiết tin, tài khoản, bình luận, thống kê) | **21/21 trang đạt.** Biến `window.__xss` không bao giờ được gán; không trang nào có thẻ `img`, `svg`, `script` lạ; mã độc hiện thành chữ (kể cả trong ô nhập của hồ sơ). Mã nguồn frontend không dùng `dangerouslySetInnerHTML` / `innerHTML`; link động chỉ có `tel:` (số điện thoại đã kiểm định dạng ở máy chủ) và `/rooms/<id>`; biểu đồ Recharts dựng tooltip bằng React |
| 9 | Thư viện npm | `npm audit` ở `backend/` và `frontend/` | Lần đầu: frontend 3 mức vừa trong `eslint` (BM-04); backend 21 lỗ hổng: 18 mức vừa trong chuỗi `jest` (chỉ khi chạy test, D-1 của `bao-cao-kiem-thu.md`), **3 mức cao trong `prisma` CLI → `@prisma/config` → `effect`** (BM-03). **Sau khi vá:** frontend 0; backend 18 mức vừa (chuỗi `jest`), 0 mức cao |

## 3. Phát hiện

| Mã | Mức | Mô tả | Ảnh hưởng | Cách sửa / trạng thái |
|---|---|---|---|---|
| BM-01 | Thấp | Body JSON vượt 100 KB bị chặn đúng, nhưng `errorHandler` không nhận `err.type === 'entity.too.large'` nên trả **500 "Lỗi máy chủ"** và ghi log lỗi máy chủ | Không lộ dữ liệu, không vượt giới hạn. Người gửi nhận sai mã lỗi; log bị lẫn "lỗi máy chủ" giả, dễ che lỗi thật | **Đã sửa:** `src/middlewares/errorHandler.js` thêm nhánh `entity.too.large` → 413 "Dữ liệu gửi lên quá lớn", không ghi log lỗi máy chủ |
| BM-02 | Thấp | Upload ảnh chỉ tin loại file trình duyệt khai báo (`file.mimetype`), không đọc nội dung. File HTML đổi đuôi, khai `image/png` vẫn được lưu | Đã giảm thiểu từ trước: tên và đuôi file do máy chủ đặt; file được trả về là `image/png` kèm `nosniff`, trình duyệt không chạy. Rủi ro còn lại: lưu file rác không phải ảnh, hiện thành ảnh vỡ | **Đã sửa:** `src/middlewares/uploadMiddleware.js` bọc cả 3 chỗ upload (ảnh đại diện, ảnh phòng, ảnh đánh giá): sau khi lưu, đọc 12 byte đầu, phải là PNG (`89 50 4E 47 0D 0A 1A 0A`), JPEG (`FF D8 FF`) hoặc WebP (`RIFF…WEBP`); sai thì xóa mọi file của request, trả 400 ở đúng trường với câu báo cũ (frontend không phải sửa). Không bắt buộc khớp đúng đuôi khai báo, để ảnh thật bị đặt sai đuôi vẫn tải được. Không thêm thư viện |
| BM-03 | Thấp | `npm audit`: `effect` ≤ 3.22.0 (ReDoS ở `Schema.TemplateLiteral`, GHSA-7589-6fvf-x4pw), đi theo `prisma` 6.19.3 → `@prisma/config` | Chỉ có trong công cụ dòng lệnh Prisma khi đọc file cấu hình của lập trình viên (migrate, generate, seed); máy chủ khi chạy không nạp `effect` và không đưa dữ liệu người dùng vào đó | **Đã vá:** `npm audit fix --force` sẽ hạ Prisma xuống 6.12.0, còn bản Prisma mới hơn phải lên 7.x (6.19.3 là bản 6.x cuối, ghim cứng `effect` 3.21.0): đều trái quy định không đổi phiên bản Prisma. Thay vào đó thêm `"effect": "3.22.5"` vào `overrides` của `backend/package.json` (cùng cách đang ép `deepmerge-ts`); Prisma giữ 6.19.3, lockfile chỉ đổi `effect`. Đã kiểm: `prisma validate`, `prisma generate`, `prisma migrate status` (5 migration, database khớp), toàn bộ 456 test (bước chuẩn bị chạy `migrate deploy` và seed bằng Prisma CLI) đều đạt. Khi nâng Prisma sau này, xem lại mục `overrides` này |
| BM-04 | Thông tin | Frontend: `minimatch` trong `eslint` (3 mức vừa), có bản vá không phá vỡ (`npm audit fix`) | Chỉ khi chạy lint trên máy lập trình | **Đã vá:** `npm audit fix` ở `frontend/`, chỉ đổi `package-lock.json`: `eslint` 10.14.0 → 10.15.0 (vẫn trong khoảng `^10.13.0`), `@eslint/config-array` 0.23.5 → 0.23.6, `minimatch` 10.2.6 → 11.0.9, `brace-expansion` 5.0.12 → 5.1.0, thêm `@isaacs/nonrecursive-glob-match` 1.1.0 (`minimatch` mới cần). Đã kiểm: lint, build, mở trang chủ trên 5174 (mọi request 200) |

## 4. Giới hạn đã biết (không phải lỗi, ghi để bảo vệ đồ án)

| Mục | Hiện trạng | Biện pháp đang có / hướng làm tiếp |
|---|---|---|
| Token lưu ở `localStorage` | Nếu trang bị XSS thì token có thể bị đọc | Nhóm 8 không tìm thấy chỗ XSS nào. Hướng tiếp: cookie `HttpOnly` + `SameSite`, hoặc thêm Content-Security-Policy cho trang frontend khi triển khai |
| Đăng xuất không thu hồi token | Token đã cấp còn dùng được đến khi hết hạn (`JWT_EXPIRES_IN`) | Đổi mật khẩu, quên mật khẩu, khóa tài khoản đều làm token cũ mất hiệu lực ngay (dấu vân tay mật khẩu và trạng thái được kiểm lại từ database mỗi request) |
| CORS `*` khi chưa đặt `CLIENT_URL` | Chỉ xảy ra khi chạy dev | Ở production, thiếu `CLIENT_URL` thì máy chủ không khởi động (đã có test) |
| Câu báo lỗi đăng ký | API báo "Vai trò chỉ được là Người thuê hoặc Người cho thuê", trong khi giao diện đã gọi là "Chủ trọ" | Không ảnh hưởng bảo mật; giao diện không cho chọn vai trò khác nên người dùng thường không thấy câu này. Có thể sửa chữ cho thống nhất |

## 5. Dọn dẹp sau kiểm tra

- Database kiểm thử: tài khoản `@secaudit.test.duchome.local` và toàn bộ dữ liệu liên quan bị xóa sau khi chạy (và xóa lại trước lần chạy sau).
- Database dev: 2 tài khoản `@e2e.test.duchome.local` cùng nhà, phòng, tin, yêu cầu, hợp đồng, bình luận đã xóa; chạy dọn lần hai báo "không còn tài khoản e2e".
- Thử upload sau khi sửa BM-02: 2 tài khoản `@e2e.test.duchome.local` và ảnh đại diện thử trong `backend/uploads/avatars` đã xóa.
- Không thay đổi dữ liệu thật: Admin chỉ mở trang xem. Đã đăng xuất và tắt máy chủ thử (5001, 5174).
