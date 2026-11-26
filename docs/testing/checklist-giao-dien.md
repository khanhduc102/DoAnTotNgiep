# Checklist kiểm thử giao diện — DUCHOME

- **Ngày chạy:** 17/11/2026
- **Môi trường:**
  - Frontend Vite dev `localhost:5173`, backend `localhost:5000`, database dev `duchome`.
  - Trình duyệt: Browser pane của Claude, khung 579×673 (bố cục điện thoại/tablet hẹp).
- **Dữ liệu:**
  - Tài khoản kiểm thử dùng đuôi `@e2e.test.duchome.local`, tạo qua giao diện hoặc script seed E2E.
  - Toàn bộ dữ liệu này đã xóa sau khi chạy (DB dev trở về 5 tài khoản seed, 0 tin, 0 hợp đồng).
- **Người thực hiện:**
  - Claude thao tác bằng chuột/bàn phím trên giao diện.
  - Phần ADMIN do người dùng tự đăng nhập; mật khẩu admin không đưa cho Claude.

Ký hiệu: ✅ đạt · ⚠️ đạt nhưng có ghi chú · ❌ không đạt.

## Khách (chưa đăng nhập)

| # | UC | Bước kiểm tra | Kết quả mong đợi | KQ |
|---|---|---|---|---|
| 1 | UC-11 | Trang chủ → nhập quận "hai chau" (không dấu) → Tìm | Ra đúng phòng HS-03 ở Hải Châu, "1 phòng" | ✅ |
| 2 | UC-11 | Lọc quận không tồn tại | Trạng thái rỗng "Không tìm thấy phòng…", gợi ý bỏ bớt bộ lọc | ✅ |
| 3 | UC-11 | URL giá từ 5.000.000 > giá đến 1.000.000 | "Tiêu chí tìm kiếm không hợp lệ — Giá đến phải lớn hơn hoặc bằng giá từ", nút Xóa bộ lọc | ✅ |
| 4 | UC-12 | Bấm thẻ phòng → trang chi tiết | Đủ mã phòng, diện tích, số người, nhà trọ, mô tả, bảng giá, điện nước, liên hệ chủ nhà; lượt xem = 1 | ✅ |
| 5 | UC-12 | Khách xem nút gửi yêu cầu | Nhắc "Bạn cần đăng nhập bằng tài khoản người thuê" | ✅ |

## Đăng ký, đăng nhập, hồ sơ

| # | UC | Bước kiểm tra | Kết quả mong đợi | KQ |
|---|---|---|---|---|
| 6 | UC-01 | Đăng ký: email "sai-email", mật khẩu "123", nhập lại "456" | 3 lỗi đúng từng ô: email không hợp lệ, mật khẩu ≥ 8 ký tự, nhập lại không khớp | ✅ |
| 7 | UC-01 | Sửa đúng, chọn "Người cho thuê", Đăng ký | Vào thẳng `/owner`, "Xin chào, Chủ Trọ Giao Diện", các thẻ số bằng 0 | ✅ |
| 8 | UC-10 | Hồ sơ: SĐT "12ab" → Lưu | Lỗi "Số điện thoại phải gồm 10 chữ số và bắt đầu bằng 0" | ✅ |
| 9 | UC-10 | SĐT "0905999000" → Lưu | Lưu vào DB (kiểm tra lại qua GET /users/me), trang Admin cũng thấy số mới | ✅ |
| 10 | UC-02 | Đăng xuất → đăng nhập sai mật khẩu | "Email hoặc mật khẩu không đúng", vẫn ở /login | ✅ |
| 11 | UC-02 | Đăng nhập đúng | Về trang chủ của vai trò `/owner` | ✅ |

## Chủ trọ

| # | UC | Bước kiểm tra | Kết quả mong đợi | KQ |
|---|---|---|---|---|
| 12 | UC-15 | Đăng tin → bấm "Đăng tin" khi form trống | 7 lỗi bắt buộc (nhà trọ, mã phòng, diện tích, giá, cọc, số người, tiêu đề) | ✅ |
| 13 | UC-15 | "+ Tạo nhà trọ mới": tên, địa chỉ, giá điện 3.500, nước 15.000, phí Wifi 100.000 | Tạo xong, nhà trọ tự được chọn trong ô "Nhà trọ" | ⚠️ (1) |
| 14 | UC-15 | Nhập phòng GD-01 (20 m², 2.200.000 đ, cọc 2.200.000 đ, 2 người, Wifi + Điều hòa), tiêu đề → Đăng tin | Chuyển tới "Tin của tôi — Chờ duyệt", thẻ tin đủ phòng, giá, nhà trọ | ✅ |
| 15 | UC-16 | "Sửa" tin → đổi tiêu đề → Lưu thay đổi | Tiêu đề mới hiện trên thẻ, tin vẫn chờ duyệt | ✅ |
| 16 | UC-04 | Yêu cầu thuê → Duyệt, đặt ngày kết thúc trước ngày bắt đầu | "Ngày kết thúc phải sau ngày bắt đầu", yêu cầu vẫn chờ | ✅ |
| 17 | UC-04 | Sửa ngày đúng → "Duyệt và tạo hợp đồng" | "Đã duyệt yêu cầu và tạo hợp đồng HD-202611-0001"; phòng biến khỏi tìm kiếm công khai | ✅ |
| 18 | UC-05 | Lập hóa đơn tháng 11 cho hợp đồng HS-01: chỉ số điện mới 200 (< cũ 230) | Lỗi "Chỉ số điện mới phải lớn hơn hoặc bằng chỉ số cũ (230)"; chỉ số cũ tự lấy và bị khóa | ✅ |
| 19 | UC-05 | Điện mới 280, nước mới 20 | Xem trước: điện 50 × 3.500 = 175.000, nước 3 × 15.000 = 45.000, tổng 2.220.000 đ; lập xong, thẻ hợp đồng cập nhật chỉ số và hóa đơn mới nhất | ✅ |
| 20 | UC-06 | Danh sách hóa đơn, lọc "Chưa thanh toán" | 2 hóa đơn, tổng 4.545.000 đ; bảng cuộn ngang, cột Tháng cố định | ✅ |
| 21 | UC-06 | Ghi nhận thanh toán, ngày nhận tiền 01/12/2026 (tương lai) | Lỗi "Ngày nhận tiền không được ở tương lai", kèm cảnh báo không hoàn tác được | ✅ |
| 22 | UC-06 | Ngày hôm nay → Xác nhận | "Đã ghi nhận thanh toán hóa đơn tháng 10/2026"; danh sách chưa thu còn 1 hóa đơn 2.220.000 đ | ✅ |
| 23 | UC-14 | Xem chi tiết hóa đơn tháng 11 | Đúng chỉ số 230 → 280, 17 → 20 và từng khoản tiền | ✅ |
| 24 | UC-14 | Trang Hợp đồng | 2 hợp đồng hiệu lực: HD-202611-0001 "Không còn nợ", HD-E2E… "Còn nợ 2.220.000 đ" | ✅ |
| 25 | UC-09 | Thống kê (6 tháng) | Doanh thu 4.560.000 đ (2 hóa đơn), công nợ 2.220.000 đ, lấp đầy 66,7% (2/3), yêu cầu 1 đã duyệt; dòng 11/2026: điện 455.000, nước 105.000 — khớp số tính tay | ✅ |

## Người thuê

| # | UC | Bước kiểm tra | Kết quả mong đợi | KQ |
|---|---|---|---|---|
| 26 | UC-12 | Mở phòng đã gửi yêu cầu | "Đã gửi yêu cầu, đang chờ chủ trọ phản hồi" + link "Xem yêu cầu của tôi" | ⚠️ (2) |
| 27 | UC-13 | Yêu cầu của tôi → "Hủy yêu cầu" → xác nhận | Hộp xác nhận rõ hậu quả; "Đã hủy yêu cầu thuê"; danh sách trống có nút "Tìm phòng" | ✅ |
| 28 | UC-03 | Gửi yêu cầu thuê, chưa chọn ngày | Lỗi "Vui lòng chọn ngày dự kiến vào ở" | ✅ |
| 29 | UC-03 | Chọn 22/11/2026 → Gửi | Trang chi tiết hiện "Đã gửi yêu cầu… Ngày dự kiến vào ở: 22/11/2026" | ✅ |
| 30 | UC-14 | Hợp đồng & hóa đơn | Hợp đồng HD-E2E… "Còn nợ 2.325.000 đ (1 hóa đơn)"; tab Hóa đơn: tổng nợ, tháng 10 chưa trả, tháng 9 đã trả kèm ngày trả | ✅ |
| 31 | Phân quyền | Người thuê gõ `/owner/statistics`, `/admin/users` | Trang 403 "Bạn không có quyền truy cập trang này" | ✅ |

## Quản trị viên

| # | UC | Bước kiểm tra | Kết quả mong đợi | KQ |
|---|---|---|---|---|
| 32 | UC-07 | Hàng đợi kiểm duyệt | 2 tin chờ duyệt (HS-02, GD-01) | ✅ |
| 33 | UC-07 | Tin HS-02 → Từ chối, không nhập lý do | "Vui lòng nhập lý do từ chối" | ✅ |
| 34 | UC-07 | Nhập lý do → Từ chối | "Đã từ chối tin đăng", tin rời hàng đợi | ✅ |
| 35 | UC-07 | Tin GD-01 → xem chi tiết → Duyệt → xác nhận | Đủ phòng, tiện ích, phí dịch vụ, chủ trọ; "Đã duyệt tin đăng"; tìm "giao dien" công khai ra GD-01 | ✅ |
| 36 | UC-08 | Quản lý tài khoản, tìm "owner.ui" → Khóa → xác nhận | Trạng thái "Đã khóa"; đăng nhập tài khoản đó bị 403 "Tài khoản đã bị khóa"; tin của chủ trọ biến khỏi tìm kiếm | ✅ |
| 37 | UC-08 | Mở khóa → xác nhận | "Hoạt động"; đăng nhập lại được (200); tin hiện lại khi tìm kiếm | ✅ |
| 38 | UC-09 | Thống kê hệ thống | Giao dịch 4.560.000 đ; 8 người dùng (3 thuê, 4 chủ trọ, 1 quản trị); 3 tin (2 duyệt, 1 từ chối, 0 chờ); 2 hợp đồng hiệu lực — khớp API và số tính tay | ✅ |

## Bổ sung 18/11/2026 — UC-17 Quên mật khẩu và các lỗi đã sửa

Chạy trên dev, chưa cấu hình SMTP nên liên kết đặt lại được lấy từ log backend. Tài khoản kiểm thử `@e2e.test.duchome.local` đã xóa sau khi chạy.

| # | UC | Bước kiểm tra | Kết quả mong đợi | KQ |
|---|---|---|---|---|
| 39 | UC-17 | Trang Đăng nhập | Có liên kết "Quên mật khẩu?" ngay dưới ô mật khẩu | ✅ |
| 40 | UC-17 | Trang Đăng ký | Có liên kết "Quên mật khẩu?" cạnh "Đăng nhập" | ✅ |
| 41 | UC-17 | Quên mật khẩu: email "sai-email" | Lỗi "Email không hợp lệ" | ✅ |
| 42 | UC-17 | Nhập email người thuê E2E → Gửi | "Đã gửi yêu cầu" + thông báo chung (15 phút, xem cả Thư rác); log backend có liên kết | ✅ |
| 43 | UC-17 | Mở liên kết: mật khẩu 6 ký tự, nhập lại khác | "Mật khẩu phải có ít nhất 8 ký tự", "Mật khẩu nhập lại không khớp" | ✅ |
| 44 | UC-17 | Mật khẩu hợp lệ → Đổi mật khẩu | Về /login, "Đổi mật khẩu thành công…"; mật khẩu cũ 401, mật khẩu mới 200 | ✅ |
| 45 | UC-17 | Mở lại đúng liên kết đó và gửi lần nữa | "Liên kết không dùng được — …không hợp lệ hoặc đã hết hạn", nút "Gửi lại liên kết mới"; mật khẩu không đổi | ✅ |
| 46 | UC-17 | Mở /reset-password không có token | Thông báo liên kết không đầy đủ + nút gửi lại | ✅ |
| 47 | L-2 | Tổng quan người thuê | Thẻ: 1 yêu cầu đang chờ, 1 hợp đồng hiệu lực, nợ 2.325.000 đ (1 hóa đơn) + liên kết | ✅ |
| 48 | L-1 | Yêu cầu không có ngày vào ở | Thẻ yêu cầu hiện "Ngày dự kiến vào ở: —"; trang chi tiết phòng ẩn dòng ngày | ✅ |
| 49 | U-1 | Điện thoại 375px: ô tìm quận có chữ | Biểu tượng "×" có vùng chạm 32×32, nằm trong ô cao 40px, không tràn ngang | ✅ |
| 50 | UC-18 | Người thuê (375px), Hợp đồng & hóa đơn → "Trả phòng" ở hợp đồng còn nợ | Hộp thoại có mã hợp đồng, phòng, thời hạn, cảnh báo không hoàn tác, số tiền còn nợ 2.235.000 đ (1 hóa đơn) | ✅ |
| 51 | UC-18 | Bấm "Kết thúc hợp đồng" khi chưa nhập lý do | Lỗi "Vui lòng nhập lý do kết thúc", hợp đồng không đổi | ✅ |
| 52 | UC-18 | Nhập lý do → Kết thúc hợp đồng | Thông báo "Đã kết thúc hợp đồng… Phòng HS-01 đã chuyển về còn trống"; thẻ hiện "Đã kết thúc", dòng "Đã kết thúc: Ngày … · Người thuê kết thúc: <lý do>", hết nút "Trả phòng" | ✅ |
| 53 | UC-18 | Trang Tìm phòng (lọc Đà Nẵng) | Phòng HS-01 hiện lại; HS-02 (còn hợp đồng) không hiện | ✅ |
| 54 | UC-18 | Chủ trọ (1280px), Hợp đồng → "Kết thúc hợp đồng" ở HS-02 | Câu nhắc phía chủ trọ; xong thì cả 2 hợp đồng "Đã kết thúc"; tab Lập hóa đơn hết hợp đồng hiệu lực | ✅ |
| 55 | UC-18 | Danh sách hóa đơn, lọc Chưa thanh toán | Hóa đơn còn nợ của hợp đồng đã kết thúc vẫn hiện, có nút "Ghi nhận thanh toán" | ✅ |
| 56 | UC-19 | Chủ trọ (1280px), Tin đăng của tôi → Sửa tin HS-01 | Ngăn kéo có khối "Nhà trọ (vị trí của phòng)": ô chọn nhà trọ, nút "Sửa nhà trọ này", "Tạo nhà trọ mới" và câu hướng dẫn khi đăng sai vị trí | ✅ |
| 57 | UC-19 | "Sửa nhà trọ này" (nhà trọ nhập sai TP. Hồ Chí Minh) | Hộp thoại "Sửa nhà trọ: …" điền sẵn đủ thông tin, kể cả phí dịch vụ Internet 100.000 đ; có lưu ý đổi địa chỉ thì tin về chờ duyệt | ✅ |
| 58 | UC-19 | Đổi tỉnh/quận/phường sang Đà Nẵng, Hải Châu, Thạch Thang → Lưu nhà trọ | "Đã lưu nhà trọ. Địa chỉ thay đổi nên 2 tin đăng đã chuyển về chờ duyệt."; ô chọn hiện địa chỉ mới | ✅ |
| 59 | UC-19 | Mở "Tạo nhà trọ mới" ngay sau đó | Form trống, không còn dữ liệu của nhà trọ vừa sửa | ✅ |
| 60 | UC-19 | Chọn nhà trọ "Căn hộ Biển Xanh" → Lưu thay đổi; xem ở 375px | Thẻ tin HS-01 hiện địa chỉ Căn hộ Biển Xanh, trạng thái Chờ duyệt; ngăn kéo ở 375px không tràn, nút cao 44px | ✅ |

## Bổ sung 21/11/2026 — Địa chỉ theo địa giới sau sáp nhập (01/07/2025)

Chủ trọ E2E có nhà "Nhà trọ Hoa Sen" lưu địa chỉ kiểu cũ (Đà Nẵng / Cẩm Lệ / Hòa Thọ Đông, phòng HS-01 có tin đã duyệt) và nhà "Căn hộ Biển Xanh" theo địa giới mới (phòng BX-01). Ảnh: [docs/screenshots/dia-chi](../screenshots/dia-chi).

| # | UC | Bước | Kết quả mong đợi | KQ |
|---|---|---|---|---|
| 61 | UC-15 | Đăng tin (1280px) → "Tạo nhà trọ mới"; gõ "da nang" ở ô Tỉnh/thành phố | Chỉ còn "Thành phố Đà Nẵng"; ô Phường/xã bị khóa, ghi "Chọn tỉnh/thành phố trước" cho đến khi chọn tỉnh; không còn ô Quận/huyện | ✅ |
| 62 | UC-15 | Gõ "hoa khanh" ở ô Phường/xã, chọn → nhập tên, số nhà, giá → Tạo nhà trọ | Gõ không dấu vẫn ra "Phường Hòa Khánh"; "Đã tạo nhà trọ…"; ô chọn nhà trọ hiện "…, Phường Hòa Khánh, Thành phố Đà Nẵng" (không có chữ "null"); DB lưu quận/huyện trống | ✅ |
| 63 | UC-19 | "Sửa nhà trọ này" ở Nhà trọ Hoa Sen (địa chỉ cũ); xem ở 375px | Cảnh báo vàng "Địa chỉ đang theo đơn vị hành chính cũ…" kèm địa chỉ đang lưu; ô tỉnh/phường giữ giá trị cũ; không tràn ngang | ✅ |
| 64 | UC-19 | Giữ nguyên địa chỉ → Lưu nhà trọ | "Đã lưu nhà trọ…", không báo tin về chờ duyệt; quận/huyện cũ giữ nguyên | ✅ |
| 65 | UC-19 | Mở lại, chọn "Thành phố Đà Nẵng" (ô phường tự xóa) → "Phường Cẩm Lệ" → Lưu | Cảnh báo vàng biến mất khi đã chọn lại; "Đã lưu nhà trọ. Địa chỉ thay đổi nên 1 tin đăng đã chuyển về chờ duyệt."; DB: Thành phố Đà Nẵng / Phường Cẩm Lệ, quận trống | ✅ |
| 66 | UC-12 | Chi tiết phòng BX-01 (375px và 1280px) → "Xem trên bản đồ" | Địa chỉ "25 Võ Nguyên Giáp, Phường Sơn Trà, Thành phố Đà Nẵng"; liên kết cao 44px, mở tab mới (noopener); Google Maps định vị đúng 25 Võ Nguyên Giáp, Sơn Trà, Đà Nẵng | ✅ |

## Bổ sung 21/11/2026 — Bộ lọc tìm phòng chọn khu vực, mốc giá và diện tích

Dữ liệu: 1 chủ trọ có phòng ở Thành phố Đà Nẵng (Phường Hải Châu 3, Phường Hòa Khánh 2) và Tỉnh Quảng Ngãi (Phường Cẩm Thành 1), cộng 1 phòng đã thuê và 1 tin chờ duyệt (không được đếm). DB dev còn 2 phòng của nhà trọ lưu địa chỉ cũ "Đà Nẵng". Ảnh: [docs/screenshots/bo-loc](../screenshots/bo-loc).

| # | UC | Bước | Kết quả mong đợi | KQ |
|---|---|---|---|---|
| 67 | UC-11 | Trang chủ (1280px) → ô Tỉnh/Thành phố | Không còn ô Quận/Huyện; danh sách chỉ gồm nơi đang có phòng, kèm số phòng: "Đà Nẵng 2 phòng" (địa chỉ cũ), "Thành phố Đà Nẵng 5 phòng", "Tỉnh Quảng Ngãi 1 phòng"; tên dài xuống dòng, không bị cắt | ✅ |
| 68 | UC-11 | Gõ "thanh pho da" → chọn; ô Phường/Xã; gõ "hai chau"; Mức giá "2 – 3 triệu" → Tìm phòng | Ô phường khóa đến khi chọn tỉnh, rồi hiện "Phường Hải Châu 3 phòng", "Phường Hòa Khánh 2 phòng"; sang /rooms với province, ward, minPrice=2000000, maxPrice=3000000; chỉ ra LC-02; bộ lọc bên trái điền sẵn đúng 3 lựa chọn | ✅ |
| 69 | UC-11 | Mở liên kết cũ có district=Hải Châu và minArea=21&maxArea=35 | Ô Diện tích hiện "Tùy chọn (tự nhập)" kèm 2 ô 21 – 35; ô giá từ/đến ẩn (Mọi mức giá); thẻ "Quận/Huyện: Hải Châu" vẫn hiện và bấm × để bỏ được | ✅ |
| 70 | UC-11 | Tùy chọn diện tích: từ 45, đến 30; sau đó chọn mốc "20 – 30 m²" → Áp dụng | Lỗi "Diện tích đến phải lớn hơn hoặc bằng diện tích từ"; chọn mốc thì 2 ô ẩn, URL minArea=20&maxArea=30, ra LC-04 (22 m²) và LC-02 (25 m²) | ✅ |
| 71 | UC-11 | Trang chủ ở 375px, mở ô tỉnh và gõ "thanh pho" | Ô chọn cao 44px, danh sách nằm gọn trong màn hình, không tràn ngang | ✅ |

| 72 | UC-11 | (Sau khi vá) Mở /rooms?province=Đà Nẵng khi danh sách khu vực ghi "Đà Nẵng 3 phòng", "Thành phố Đà Nẵng 1 phòng" | Ra đúng 3 phòng (trước khi vá lọc kiểu "chứa" nên ra cả phòng của Thành phố Đà Nẵng); console không có lỗi ở trang chủ, tìm phòng, đăng tin (mở form sửa nhà trọ địa chỉ cũ, form tạo mới), hợp đồng, tin đăng | ✅ |

## Bổ sung 23/11/2026 — UC-20 Phòng của tôi

Chủ trọ E2E có 2 nhà trọ, 5 phòng: HS-01 trống + tin đã duyệt, HS-02 trống + tin bị từ chối, HS-03 trống chưa có tin, BX-01 đã thuê (hợp đồng hiệu lực), BX-02 trống + tin chờ duyệt. Chạy trên bản riêng ở cổng 5001/5174 vì cổng 5000/5173 đang được dùng. Ảnh: [docs/screenshots/uc20](../screenshots/uc20).

| # | UC | Bước | Kết quả mong đợi | KQ |
|---|---|---|---|---|
| 73 | UC-20 | Tổng quan chủ trọ → thẻ "Tỷ lệ lấp đầy" → "Xem phòng trống, phòng đã thuê" | Sang /owner/rooms; menu có mục "Phòng của tôi" | ✅ |
| 74 | UC-20 | Trang Phòng của tôi (1280px) | 4 thẻ số: 5 phòng (2 nhà trọ), 4 còn trống, 1 đã cho thuê (lấp đầy 20%), 3 trống nhưng chưa hiển thị; phòng nhóm theo nhà trọ (h2 tên nhà, h3 tên phòng); BX-01 hiện người thuê, số điện thoại, mã hợp đồng, hạn 31/08/2027 | ✅ |
| 75 | UC-20 | Tab "Chưa hiển thị (3)" | Chỉ còn BX-02, HS-02, HS-03; HS-02 hiện lý do từ chối; URL ?status=UNLISTED | ✅ |
| 76 | UC-20 | Tab "Còn trống", ô "Lọc theo nhà trọ" → Nhà trọ Hoa Sen | Chỉ còn HS-01, HS-02, HS-03; URL giữ cả status và property; ô chọn có tên đọc "Lọc theo nhà trọ" | ✅ |
| 77 | UC-20 | Điện thoại 375px | Không tràn ngang (sau khi rút gọn huy hiệu thành "Đang hiển thị"); nút cao 44px; console không lỗi | ✅ |

## Bổ sung 23/11/2026 — UC-21 Bình luận và đánh giá phòng

Phòng RV-01 (tin đã duyệt) của chủ trọ E2E; người thuê "Lê Đã Thuê" (hợp đồng đã kết thúc), "Phạm Đang Thuê" (hợp đồng hiệu lực, có sẵn đánh giá 4 sao), "Ngô Chưa Thuê" (có sẵn 1 câu hỏi). Chạy ở cổng 5001/5174. Ảnh: [docs/screenshots/uc21](../screenshots/uc21).

| # | UC | Bước | Kết quả mong đợi | KQ |
|---|---|---|---|---|
| 78 | UC-21 | Khách (chưa đăng nhập) mở chi tiết RV-01 | Cạnh địa chỉ có số sao dẫn tới mục "Đánh giá & bình luận"; mục này có điểm 4, 1 đánh giá, thanh phân bố 5→1 sao; lời mời đăng nhập; 2 bình luận, đánh giá có nhãn "Đã thuê phòng này" | ✅ |
| 79 | UC-21 | Đăng nhập "Lê Đã Thuê" → chi tiết RV-01 (1280px) | Câu nhắc "Bạn đã thuê phòng này…", ô chấm sao (mỗi sao có tên đọc "5 sao - Rất tốt", cao 44px), ô nội dung đếm 0/1000, ô ảnh thực tế 0/5 | ✅ |
| 80 | UC-21 | Chọn 5 sao, nhập nội dung, đính 1 ảnh → Gửi bình luận | "Cảm ơn bạn đã đánh giá phòng"; bình luận mới đứng đầu có 5 sao và ảnh (bấm phóng to); điểm trung bình thành 4,5 (2 đánh giá); ô chấm sao ẩn và đổi câu nhắc "Bạn đã chấm sao…" | ✅ |
| 81 | UC-21 | Đăng nhập chủ trọ → chi tiết RV-01 | Câu nhắc "Bạn là chủ phòng này…", không có ô viết bình luận gốc; mỗi bình luận có nút "Trả lời" | ✅ |
| 82 | UC-21 | "Trả lời" dưới câu hỏi của Ngô Chưa Thuê → nhập → Gửi trả lời | "Đã gửi trả lời"; câu trả lời thụt lề, nhãn "Chủ trọ", có nút Sửa / Xóa | ✅ |
| 83 | UC-21 | Trang tìm phòng (lọc Thành phố Đà Nẵng, Phường Cẩm Lệ), 375px | Thẻ RV-01 có 4 sao rưỡi và "4,5 (2)"; tên đọc "4,5 trên 5 sao, 2 đánh giá" | ✅ |
| 84 | UC-21 | Chi tiết RV-01 ở 375px | Không tràn ngang; nút Trả lời / Sửa / Xóa cao 44px; ảnh thực tế 88×88 | ✅ |
| 85 | UC-16 | Tin đăng của tôi: ô "Trạng thái phòng" | Có tên đọc "Trạng thái phòng <mã phòng>" (trước đây trống) | ✅ |
| 86 | UC-21 | Mở /rooms/:id#danh-gia (liên kết từ trang Admin); khách bấm "Đăng nhập" trong mục bình luận rồi đăng nhập | Trang tự cuộn tới mục Đánh giá & bình luận (nằm ngay dưới header) khi bình luận tải xong; đăng nhập xong quay lại đúng /rooms/:id#danh-gia và cuộn tới mục đó (trước khi vá: đứng ở đầu trang) | ✅ |

Ghi chú: trang Admin "Bình luận & đánh giá" (ẩn / hiện) đã kiểm bằng test API (`reviews.test.js`), chưa bấm thử trên giao diện vì không đăng nhập Admin được trong phiên kiểm thử này.

## Bổ sung 23/11/2026 — Làm mới giao diện trang chủ và trang đăng nhập

Ảnh minh họa SVG tự vẽ (`frontend/src/components/illustrations`), chỉ dùng màu token, không tải ảnh ngoài. Dữ liệu: phòng thật trong DB dev. Ảnh: [docs/screenshots/giao-dien-moi](../screenshots/giao-dien-moi).

| # | Trang | Bước | Kết quả mong đợi | KQ |
|---|---|---|---|---|
| 87 | Trang chủ | Mở / (1280px) | Khối đầu: dòng nhỏ "Phòng trọ, căn hộ cho thuê", tiêu đề h1, ô tìm 2×2 bên trái, ảnh minh họa dãy nhà bên phải; không tràn ngang | ✅ |
| 88 | Trang chủ | Cuộn xuống | Thứ tự: Khu vực nhiều phòng (thẻ bấm được kèm số phòng) → Phòng mới đăng → Vì sao chọn DUCHOME (3 thẻ) → khối "Bạn có phòng trọ cho thuê?"; tiêu đề h1 → h2 → h3 đúng cấp | ✅ |
| 89 | Trang chủ | Điện thoại 375px | Ảnh thu nhỏ phía trên tiêu đề; nút "Tìm phòng" vẫn nằm trong màn hình đầu (đáy nút 779/812px); không tràn ngang | ✅ |
| 90 | Đăng ký | Bấm "Đăng ký tài khoản chủ trọ" ở trang chủ (/register?role=OWNER) | Ô "Người cho thuê" được chọn sẵn | ✅ |
| 91 | Đăng nhập | 1280px | Hai cột: bên trái ảnh minh họa, câu giới thiệu và 3 lợi ích; bên phải thẻ đăng nhập. Đăng ký, quên mật khẩu dùng cùng khung | ✅ |
| 92 | Đăng nhập | 375px | Ảnh thu thành dải nhỏ kèm một dòng giới thiệu phía trên thẻ; nút Đăng nhập ở 582/812px; console không lỗi (tab mới) | ✅ |

| 93 | UC-21 | (Sau khi vá) Người đã thuê có đánh giá 5 sao cũ nằm ở trang bình luận thứ 2 (11 bình luận mới hơn) mở chi tiết phòng | Câu nhắc "Bạn đã chấm sao cho phòng này…", không còn ô chấm sao và ô ảnh (trước khi vá: vẫn hiện, gửi thì bị 409); trang không còn gọi thêm /contracts/mine hay /rooms/mine | ✅ |
| 94 | Header | (Sau khi vá) Khách chưa đăng nhập, 375px và 360px | Header hiện đủ biểu tượng + chữ DUCHOME, nút Đăng nhập (dạng chữ) và Đăng ký vẫn cao 44px, không tràn ngang; dưới 360px chỉ còn hình logo | ✅ |

## Bổ sung 24/11/2026 — Làm lại trang đăng nhập (skill taste-skill)

Ảnh: [docs/screenshots/dang-nhap-moi](../screenshots/dang-nhap-moi). Chạy trên bản build production ở cổng 5174 (API 5001). Gate của skill: **PASS** (2 mục bỏ qua có lý do: quy tắc CSS của antd, thẻ gốc #root của React).

| # | Trang | Bước | Kết quả mong đợi | KQ |
|---|---|---|---|---|
| 95 | Đăng nhập | 1440px, 1024px | Khung riêng AuthLayout: header cố định, 3 màn hình (form + ảnh, mục giới thiệu, chân trang). Màn hình đầu: form cột 1–6 (tiêu đề "Đăng nhập tài khoản phòng trọ" trên lề trái), ảnh gối vải (CC0) cột 7–12, hai cột thẳng đỉnh; "4 phòng đang cho thuê" lấy từ API | ✅ |
| 96 | Đăng nhập / đăng ký / quên mật khẩu | Ảnh từng trang | Mỗi trang một ảnh đầu khác nhau (gối vải / bệ cửa sổ / chăn len), không dùng ảnh phòng của chủ trọ; mục giới thiệu dùng ảnh khác ảnh đầu, rê chuột ảnh gợn như mặt nước (WebGL); chân trang ghi nguồn ảnh CC0 | ✅ |
| 97 | Đăng nhập | 390px, 320px, 768px | Màn hình đầu: form trước, ảnh lấp phần còn lại, nút Đăng nhập trong màn hình đầu (390: đáy 534px); 320px không tràn, không đè; nút dạng liên kết không gạch chân | ✅ |
| 98 | Đăng nhập | Sai mật khẩu, rồi đúng mật khẩu | "Email hoặc mật khẩu không đúng"; đúng thì vào trang người thuê, các trang trong app vẫn dùng khung cũ; đăng xuất về trang đăng nhập | ✅ |

## Bổ sung 24/11/2026 — Làm lại trang chủ (skill taste-skill)

Ảnh: [docs/screenshots/trang-chu-moi](../screenshots/trang-chu-moi). Chạy trên bản build production ở cổng 5174 (API 5001). Bộ kiểm tra của skill (consistency.mjs) chỉ còn 4 lỗi, cả 4 đều đã ghi lý do bỏ qua (waiver): thẻ gốc #root của React, form tìm phòng hai cột, hàng chữ chạy của moment marquee-row, màn hình đầu trên điện thoại không có ảnh.

| # | Trang | Bước | Kết quả mong đợi | KQ |
|---|---|---|---|---|
| 99 | Trang chủ | 1440px, 1024px | Khung giống trang đăng nhập (header cố định, không còn menu bên). Màn hình 1: ảnh gối vải lớn, khối xanh đậm góc dưới trái có h1 "Tìm phòng trọ ưng ý, thuê nhanh và minh bạch", ô tìm 2×2 (tỉnh, phường, mức giá, nút Tìm phòng màu nhấn), "4 phòng đang cho thuê" lấy từ API; dưới ảnh là hàng "Khu vực nhiều phòng" | ✅ |
| 100 | Trang chủ | Cuộn xuống | Phòng mới đăng (4 thẻ một hàng, rê chuột thẻ nhấc 2px, ảnh phóng nhẹ; "Xem tất cả phòng") → Vì sao chọn DUCHOME (3 lý do bên trái, ảnh chăn len bên phải, hàng chữ chạy có nút tạm dừng) → chân trang "Bạn có phòng trọ cho thuê?" | ✅ |
| 101 | Trang chủ | Chọn tỉnh (gõ "da nang"), mức giá 2–3 triệu → Tìm phòng | Sang /rooms?province=Đà Nẵng&minPrice=2000000&maxPrice=3000000, ra 1 phòng (logic tìm giữ nguyên) | ✅ |
| 102 | Trang chủ | 390px, 360px, 320px | Header vừa một hàng (Đăng nhập, Đăng ký; dưới 360px logo chỉ còn hình), không tràn ngang; 390px: nút Tìm phòng ở đáy 824/844px; mức giá và nút chung một hàng; Phòng mới đăng hiện 3 phòng mới nhất | ✅ |
| 103 | Trang chủ | 768px | Khối tìm phòng trải ngang dưới ảnh, phòng 2 cột, ảnh lý do dưới phần chữ | ✅ |
| 104 | Trang chủ | Đăng nhập người thuê, mở / | Header: Đăng xuất, "Trang của tôi" (/tenant); chân trang "Tìm phòng trọ còn trống gần bạn" → /rooms; bấm Đăng xuất về /login | ✅ |
| 105 | Trang chủ | Đăng nhập chủ trọ, mở / | "Trang của tôi" → /owner; chân trang "Bạn có phòng trọ cho thuê?" với nút "Đăng tin cho thuê" → /owner/posts/new; 320px header vừa (Đăng xuất chỉ còn biểu tượng, có nhãn cho trình đọc màn hình) | ✅ |
| 106 | Đăng ký / đăng nhập | Sau khi tách header, chân trang dùng chung | Hai trang giữ nguyên giao diện; /register hiện "Tìm phòng", "Đăng nhập"; /forgot-password hiện "Đăng nhập", "Đăng ký" | ✅ |

## Bổ sung 24/11/2026 — Vá hiệu năng (ảnh, gói JS, font)

Đo bằng `perf.mjs` của skill trên bản build production (cổng 5174), trang chủ ở 1440px và 390px: **0 FAIL** (trước khi vá: 3 FAIL).

| # | Phần | Bước | Kết quả mong đợi | KQ |
|---|---|---|---|---|
| 107 | Ảnh thẻ phòng | Mở trang chủ, đo ảnh không có width/height | 0 ảnh (trước: 4); khung ảnh 4:3 và ảnh nhỏ 96×72 hiển thị như cũ | ✅ |
| 108 | Gói JS | Mở trang chủ | JS tải lúc mở 895 KB (trước: 1505 KB); các trang trong app tách thành gói riêng | ✅ |
| 109 | Gói JS | Mở /rooms, /rooms/:id, một đường dẫn sai; chủ trọ đăng nhập rồi mở Phòng của tôi, Đăng tin, Điện nước & hóa đơn, Thống kê, Hồ sơ | Mỗi trang tải đúng tiêu đề (đường dẫn sai: trang 404), console không lỗi | ✅ |
| 110 | Font | Mở trang chủ, đếm file font | 4 file Be Vietnam Pro, 139 KB (trước: 12 file, 189 KB); đủ 4 độ đậm 400–700, chữ có dấu tiếng Việt hiển thị đúng ở 1440 và 390 | ✅ |
| 111 | Ảnh đầu trang | Trang chủ 390px | Không tải ảnh 1280px đang ẩn trên điện thoại; khung đầu trang cùng màu khối tìm phòng, không còn dải xám | ✅ |

## Bổ sung 25/11/2026 — Thư viện ảnh, thay ảnh lặp trên trang chủ và trang xác thực

Thư viện: [docs/thu-vien-anh](../thu-vien-anh/nguon-anh.md) (43 ảnh có giấy phép tự do, Wikimedia Commons).

| # | Trang | Bước | Kết quả mong đợi | KQ |
|---|---|---|---|---|
| 112 | Trang chủ, đăng nhập, đăng ký, quên mật khẩu | Mở từng trang ở 1440px và 390px | Mỗi trang một cặp ảnh riêng (đầu trang và mục giới thiệu), không ảnh nào lặp giữa các trang; chân trang ghi đúng tác giả và giấy phép của hai ảnh trang đó | ✅ |
| 113 | Cả bốn trang | Bộ kiểm tra của skill taste-skill | Không có lỗi ảnh bị phóng mờ (photo-upscale) hay ảnh quá nặng; ảnh đầu trang ≤ 191 KB, ảnh khác ≤ 270 KB | ✅ |

## Bổ sung 25/11/2026 — Vá bố cục trang đăng ký, quên mật khẩu

| # | Trang | Bước | Kết quả mong đợi | KQ |
|---|---|---|---|---|
| 114 | Đăng ký | 1440px | Họ tên, Số điện thoại chung một hàng; Mật khẩu, Nhập lại mật khẩu chung một hàng; khối đầu vừa một màn hình (trước: dài hơn 164px), nút "Tạo tài khoản" ở 769/900px; bấm "Tạo tài khoản" khi để trống: báo lỗi đủ 5 ô | ✅ |
| 115 | Đăng ký | 390px | Hai ô mật khẩu chung một hàng, nút "Tạo tài khoản" ở 792–836/844px (trước: dưới mép màn hình 72px); không tràn ngang | ✅ |
| 116 | Đăng ký | Bấm Tab tới ô chọn vai trò; bấm thẻ "Người cho thuê" | Thẻ đang chọn có viền 2px màu chủ đạo; bấm thẻ thì chọn đúng vai trò | ✅ |
| 117 | Đăng nhập, đăng ký, quên mật khẩu | Dòng mô tả dưới tiêu đề | Màu chữ chính, đủ tương phản 7:1 (trước 5,65:1); bộ kiểm tra của skill không còn lỗi ở cả 3 trang ngoài 2 mục đã có lý do bỏ qua | ✅ |

## Bổ sung 25/11/2026 — Làm lại giao diện các trang người thuê

Kiểm bằng tài khoản người thuê và chủ trọ có sẵn (chỉ xem, không lưu, không trả phòng), ở 1440, 1024, 768, 390px.

| # | Trang | Bước | Kết quả mong đợi | KQ |
|---|---|---|---|---|
| 118 | Khung app | Menu trái, header | Mục đang mở có vạch xanh bên trái và chữ đậm; header ghi tên và vai trò (chữ nhỏ, không đóng khung); điện thoại: menu mở phủ cả màn hình, mỗi mục cao 44px | ✅ |
| 119 | Tổng quan người thuê | 1440px | Không còn 3 thẻ số liệu; khối "Phòng đang thuê" (phòng, địa chỉ, giá thuê, hợp đồng đến ngày, còn nợ, chủ nhà kèm số điện thoại) và khối "Cần làm" (còn phải trả, yêu cầu đang chờ) | ✅ |
| 120 | Tổng quan người thuê | Bấm "Xem hóa đơn" của một phòng | Sang tab Hóa đơn, bộ lọc hợp đồng chọn đúng hợp đồng đó | ✅ |
| 121 | Hợp đồng & hóa đơn | Tab Hợp đồng | Mỗi hợp đồng: phòng, địa chỉ, dải số Thời hạn / Giá thuê / Tiền cọc, rồi chủ nhà, điện nước, phí dịch vụ; nút Trả phòng, Xem hóa đơn giữ nguyên | ✅ |
| 122 | Hợp đồng & hóa đơn | Tab Hóa đơn, bấm "Xem chi tiết" | Đầu danh sách "Còn phải trả"; mỗi tháng một hàng (tháng, phòng, số tiền, trạng thái, ngày trả); mở đúng hộp chi tiết hóa đơn tháng đó | ✅ |
| 123 | Yêu cầu thuê của tôi, Hồ sơ cá nhân | 1440px, 390px | Phản hồi chủ trọ dạng trích dẫn có vạch màu; tab "Chờ duyệt" mở đúng từ đường dẫn ?status=PENDING; hồ sơ hai cột từ 992px | ✅ |
| 124 | Tìm phòng | Thẻ phòng có ảnh dọc | Mọi thẻ giữ khung ảnh 4:3 (trước: ảnh dọc làm thẻ đầu cao 310px so với 186px) | ✅ |
| 125 | Trang chủ trọ dùng chung thành phần | Hợp đồng, Yêu cầu thuê, Tin đăng của tôi, Điện nước & hóa đơn | Hiển thị đúng với thẻ hợp đồng và thẻ danh sách mới | ✅ |
| 126 | 6 trang người thuê | 1440px và 390px | Không tràn ngang, không ảnh lỗi, mọi nút và liên kết ngoài đoạn văn cao ≥ 44px | ✅ |

## Bổ sung 25/11/2026 — Ảnh phòng trong hợp đồng; dải số liệu, Tổng quan chủ trọ

| # | Trang | Bước | Kết quả mong đợi | KQ |
|---|---|---|---|---|
| 127 | API hợp đồng | `npm test` (backend) | GET /contracts/mine trả thêm `room.coverImage` (phòng chưa có ảnh: null); toàn bộ 380/380 test đạt | ✅ |
| 128 | Tổng quan người thuê, Hợp đồng | 1440px, 390px | Khối "Phòng đang thuê" có ảnh phòng (máy tính bên trái, điện thoại trên cùng); thẻ hợp đồng có ảnh nhỏ bên trái (người thuê và chủ trọ) | ✅ |
| 129 | Tổng quan, Thống kê, Phòng của tôi (chủ trọ); Tổng quan, Thống kê (quản trị) | 1440px, 390px | 4 số liệu nằm chung một dải, ngăn bằng đường kẻ mảnh, không còn ô icon; số còn nợ / đang chờ tô màu trạng thái; không tràn ngang | ✅ |
| 130 | Tổng quan chủ trọ | 1440px | Biểu đồ doanh thu bên trái, khối "Cần làm" bên phải: yêu cầu thuê đang chờ (nút "Duyệt yêu cầu" sang Yêu cầu thuê, tab Chờ duyệt) và hóa đơn chưa thu (nút "Ghi nhận đã thu" sang danh sách hóa đơn chưa thu); không có việc thì ghi rõ | ✅ |

## Bổ sung 25/11/2026 — Làm lại giao diện các trang chủ trọ

| # | Trang | Bước | Kết quả mong đợi | KQ |
|---|---|---|---|---|
| 131 | Tin đăng của tôi | 1440, 768, 390px | Ảnh phòng lớn hơn; dải số Giá thuê / Diện tích / Phòng; tin bị từ chối hiện lý do dạng trích dẫn viền trái; nút trống "Đăng tin" | ✅ |
| 132 | Yêu cầu thuê (chủ trọ) | 1440, 768, 390px | Dòng người thuê (tên, gọi điện, email) ngay dưới tiêu đề; dải số Giá thuê / Diện tích / Muốn vào ở; lời nhắn có nhãn; phản hồi ghi "Phản hồi của bạn"; nút "Từ chối" và "Duyệt yêu cầu" | ✅ |
| 133 | Điện nước & hóa đơn, tab Lập hóa đơn | 1440, 768, 390px | Tiêu đề là phòng và nhà trọ; người thuê bấm gọi được; dải số Giá thuê / Hóa đơn gần nhất / Chỉ số gần nhất; nút "Sửa hóa đơn" | ✅ |
| 134 | Điện nước & hóa đơn, tab Danh sách | 1440, 390px | Tổng / Đã thu / Chưa thu nằm chung một dải (Chưa thu chỉ tô màu khi lớn hơn 0); nút "Ghi nhận đã thu"; thẻ điện thoại hiện số tiền to ngay dưới tiêu đề | ✅ |
| 135 | Phòng của tôi | 1440, 768, 390px | Thẻ phòng có dải số Giá thuê / Diện tích / Người thuê; nút "Xem tin", "Quản lý tin" | ✅ |
| 136 | Đăng tin cho thuê | 1440, 390px | Số bước là dòng chữ "Bước 1/3" trên tiêu đề, không vòng tròn; form rộng tối đa 880px | ✅ |
| 137 | Yêu cầu thuê của tôi (người thuê), Duyệt tin đăng (quản trị) | 768, 390px | Thẻ dùng chung hiển thị đúng: trang người thuê giữ bố cục cũ; trang quản trị có dải số mới; không tràn ngang, ảnh hiện đủ | ✅ |

## Bổ sung 25/11/2026 — Làm lại giao diện các trang quản trị

| # | Trang | Bước | Kết quả mong đợi | KQ |
|---|---|---|---|---|
| 138 | Tổng quan (quản trị) | 1440, 390px | Biểu đồ giao dịch bên trái, khối "Cần làm" bên phải (từ 1200px): tin đang chờ duyệt (bấm vào mở trang duyệt tin) và bình luận mới nhất (trích ngắn, người viết, phòng); không có việc thì ghi rõ; nút "Duyệt tin" | ✅ |
| 139 | Duyệt tin đăng | 1440, 390px | Thẻ có dòng "Chủ trọ" kèm email bấm được; tin bị từ chối hiện lý do dạng trích dẫn viền trái | ✅ |
| 140 | Chi tiết duyệt tin | 1440, 1024, 390px | Từ 1200px: khối "Kiểm duyệt" là cột phải dính khi cuộn (trạng thái, chủ trọ gọi điện / email, nhà trọ, giá điện nước); dưới 1200px khối này nằm trên cùng. Ảnh bìa lớn, các ảnh còn lại xếp lưới; dải số Giá thuê / Tiền cọc / Diện tích / Ở tối đa | ✅ |
| 141 | Chi tiết duyệt tin, tin đang chờ | 1440px (giả lập dữ liệu chờ phía trình duyệt, không bấm) | Có nút "Từ chối" và "Duyệt tin" cạnh nhau trong khối "Kiểm duyệt" | ✅ |
| 142 | Quản lý tài khoản, Bình luận & đánh giá | 1440, 390px | Thẻ điện thoại: email và số điện thoại bấm được; bình luận có tiêu đề là tên người viết, nhãn vai trò, ngày và phòng, nội dung tách trên nền nhạt, câu được trả lời hiện dạng trích dẫn | ✅ |
| 143 | Thống kê (quản trị) | 1440, 390px | Mô tả trong dải số ngắn gọn; câu "không phải doanh thu nền tảng" nằm dưới biểu đồ giao dịch; nút "Duyệt tin"; không tràn ngang, không nút nhỏ hơn 44px (trừ nút xóa ô tìm kiếm có sẵn của antd) | ✅ |

## Bổ sung 25/11/2026 — Làm lại trang hồ sơ cá nhân (3 vai trò)

| # | Trang | Bước | Kết quả mong đợi | KQ |
|---|---|---|---|---|
| 144 | Hồ sơ cá nhân (chủ trọ) | 1440, 768, 390px | Dải đầu trang: ảnh đại diện, họ tên, nhãn vai trò, "Tham gia từ tháng …", nút "Thêm ảnh"/"Đổi ảnh"; form Họ tên / Số điện thoại; khối "Tài khoản" (email không đổi được, trạng thái, ngày tham gia); khối "Người thuê thấy bạn thế nào" giống mục Liên hệ chủ nhà | ✅ |
| 145 | Hồ sơ cá nhân (chủ trọ) | Gõ họ tên mới, nhập số điện thoại sai (không bấm Lưu) | Khối xem trước đổi theo ngay khi gõ; ô số điện thoại báo lỗi; tải lại trang thì về giá trị cũ | ✅ |
| 146 | Hồ sơ cá nhân (người thuê) | 1440, 390px | Câu mô tả và khối "Chủ trọ thấy bạn thế nào" (tên, số điện thoại, email như trong yêu cầu thuê) | ✅ |
| 147 | Hồ sơ cá nhân (quản trị) | 1440, 390px | Câu mô tả về mục người duyệt; khối xem trước "Đã duyệt / Bởi …" | ✅ |
| 148 | Hồ sơ cá nhân (3 vai trò) | 390px | Không tràn ngang, không nút nhỏ hơn 44px, ảnh không hỏng; nút đổi ảnh và nút lưu rộng hết bề ngang | ✅ |

## Bổ sung 25/11/2026 — Đổi mật khẩu (UC-22)

Kiểm thử bằng tài khoản thử `@e2e.test.duchome.local` tạo riêng (đã xóa sau khi thử), không đổi mật khẩu tài khoản thật.

| # | Trang | Bước | Kết quả mong đợi | KQ |
|---|---|---|---|---|
| 149 | Hồ sơ cá nhân, khối Tài khoản | 1440, 390px | Dòng "Mật khẩu" kèm câu "Đổi xong, các thiết bị khác sẽ phải đăng nhập lại." và nút "Đổi mật khẩu" (điện thoại: nút rộng hết bề ngang); không tràn ngang, không nút nhỏ hơn 44px | ✅ |
| 150 | Hộp "Đổi mật khẩu" | Nhập sai mật khẩu hiện tại, bấm "Đổi mật khẩu" | Lỗi "Mật khẩu hiện tại không đúng" dưới đúng ô; vẫn đăng nhập (máy chủ trả 400, không phải 401) | ✅ |
| 151 | Hộp "Đổi mật khẩu" | Nhập đúng, nhấn Enter ở ô cuối | Gửi được bằng Enter; hộp đóng, báo đã đổi; tải lại trang vẫn đăng nhập (token mới); log máy chủ ghi thư báo đổi mật khẩu, không chứa mật khẩu | ✅ |
| 152 | Đăng nhập | Đăng xuất rồi đăng nhập bằng mật khẩu mới; hộp thoại ở 390px | Đăng nhập được; ở 390px hộp thoại vừa màn hình, hai nút Hủy / Đổi mật khẩu chia đôi bề ngang | ✅ |

## Bổ sung 25/11/2026 — Cá nhân hóa hồ sơ (UC-10)

Kiểm thử bằng hai tài khoản thử `@e2e.test.duchome.local` (người thuê, chủ trọ) kèm một nhà trọ, phòng, tin, yêu cầu thuê tạo riêng; đã xóa hết sau khi thử, không sửa hồ sơ tài khoản thật.

| # | Trang | Bước | Kết quả mong đợi | KQ |
|---|---|---|---|---|
| 153 | Hồ sơ cá nhân (người thuê), khối "Giới thiệu" | Chọn giới tính, ngày sinh, nghề nghiệp, tích 2 thói quen, gõ giới thiệu; bấm "Lưu thay đổi" ở thanh lưu dưới hai khối | Không còn khối "Nhu cầu thuê"; khối xem trước đổi theo khi gõ ("Sinh viên · 23 tuổi · Nữ", các thói quen, lời giới thiệu); lưu xong báo thành công; tải lại trang vẫn giữ đủ các mục | ✅ |
| 154 | Hồ sơ cá nhân (chủ trọ) | Chọn giờ nhận liên hệ 08:00–21:00, gõ "Giới thiệu chủ nhà"; lưu | Không có ô nghề nghiệp, thói quen; xem trước hiện lời giới thiệu và "Nhận gọi 8:00 – 21:00"; tải lại vẫn giữ | ✅ |
| 155 | Yêu cầu thuê (chủ trọ) và trang phòng | Người thuê gửi yêu cầu kèm lời nhắn; chủ trọ mở danh sách yêu cầu nhận được; mở trang phòng | Lời nhắn được lưu; thẻ yêu cầu có dòng "Sinh viên · 23 tuổi · Nữ", các thói quen, lời giới thiệu của người thuê (không có ngày sinh); trang phòng, mục "Liên hệ chủ nhà" có lời giới thiệu và giờ nhận liên hệ | ✅ |
| 156 | Hồ sơ, Yêu cầu thuê (2 vai trò) | 390px | Không tràn ngang; các ô vẫn cao 44px; nút "Lưu thay đổi" rộng hết bề ngang; ô giờ nhận liên hệ vừa màn hình | ✅ |
| 157 | Hợp đồng, hóa đơn (kiểm thử hồi quy) | Chủ trọ duyệt yêu cầu, lập hóa đơn tháng, bấm "Ghi nhận đã thu"; người thuê mở "Hợp đồng & hóa đơn" | Tạo được hợp đồng; tiền hóa đơn đúng (tiền phòng + điện + nước); hóa đơn chuyển "Đã thanh toán"; người thuê thấy "không còn nợ" và hóa đơn đã trả | ✅ |
| 158 | Các trang Admin (chỉ xem) | Mở Tổng quan, Duyệt tin, Tài khoản, Bình luận, Thống kê, Hồ sơ ở 1440px và 390px | Tải đủ dữ liệu, không lỗi máy chủ, không tràn ngang | ✅ |

## Bổ sung 26/11/2026 — Sửa lỗi sau kiểm thử hồi quy

Kiểm thử bằng hai tài khoản thử `@e2e.test.duchome.local` (chủ trọ có sẵn giờ nhận liên hệ 08:00–21:00, người thuê) và hai hợp đồng: một bắt đầu ngày mai, một đã bắt đầu; đã xóa hết sau khi thử. Trang Admin chỉ mở xem.

| # | Trang | Bước | Kết quả mong đợi | KQ |
|---|---|---|---|---|
| 159 | Lập hóa đơn (chủ trọ) | Mở "Lập hóa đơn" của hợp đồng chưa bắt đầu và của hợp đồng vừa lập hóa đơn tháng này; mở hộp lập hóa đơn của hợp đồng đang chạy, gõ chỉ số rồi nhấn Enter ở ô "Nước mới" | Nút bị khóa kèm lý do ("Hợp đồng bắt đầu từ …", "Đã lập hóa đơn tháng …"); hộp mặc định tháng sớm nhất được lập, tháng ngoài khoảng bị mờ; Enter lập được hóa đơn | ✅ |
| 160 | Hồ sơ cá nhân (chủ trọ), ô "Giờ nhận liên hệ" | Gõ giờ bắt đầu, nhấn Enter; gõ giờ kết thúc, nhấn Enter; bấm "Lưu thay đổi" | Enter không gửi form (không có PUT), chỉ chuyển sang ô sau; xem trước đổi theo; lưu xong đúng giờ mới | ✅ |
| 161 | Hồ sơ cá nhân (chủ trọ), ô "Giờ nhận liên hệ" | Gõ giờ bắt đầu nhưng không xác nhận, bấm "Lưu thay đổi"; sau đó bấm × xóa giờ rồi lưu | Ô trả về khoảng giờ đã lưu, không lưu nửa khoảng; bấm × rồi lưu thì xóa được giờ, xem trước không còn "Nhận gọi" | ✅ |
| 162 | Đầu trang, Hồ sơ, Đăng ký, Admin Tài khoản | Xem nhãn vai trò của chủ trọ | Mọi nơi ghi "Chủ trọ" (trước: "Người cho thuê"); trang phòng, hợp đồng phía người thuê vẫn ghi "Chủ nhà" | ✅ |
| 163 | Hợp đồng (chủ trọ và người thuê) | Mở danh sách hợp đồng ở 1024px và 390px | Hợp đồng chưa tới ngày bắt đầu có nhãn "Bắt đầu từ dd/mm/yyyy" thay cho "Đang hiệu lực"; hợp đồng đã bắt đầu vẫn "Đang hiệu lực"; không tràn ngang | ✅ |

## Bổ sung 26/11/2026 — Kiểm tra nội dung ảnh tải lên, thông báo ở trang Hồ sơ

Kiểm thử bằng tài khoản người thuê `@e2e.test.duchome.local`, đã xóa sau khi thử (cùng ảnh thử trong `backend/uploads/avatars`). Mỗi lần bấm "Lưu thay đổi" đều đứng ở cuối trang. Xem thêm `bao-cao-bao-mat.md` (BM-02).

| # | Trang | Bước | Kết quả mong đợi | KQ |
|---|---|---|---|---|
| 164 | Hồ sơ cá nhân, ảnh đại diện (1024px và 390px) | Chọn file HTML đặt tên `gia.png`, bấm "Lưu thay đổi"; bấm lưu lần nữa | Lần 1: máy chủ trả 400, trang cuộn lên khối ảnh, hiện "Ảnh đại diện chỉ nhận JPG, PNG hoặc WEBP"; ảnh xem trước và dòng "Ảnh mới: …" trở về như cũ, thư mục ảnh không có file mới. Lần 2: lưu thành công, không gửi lại file | ✅ |
| 165 | Hồ sơ cá nhân, ảnh đại diện | Chọn ảnh PNG thật, bấm "Lưu thay đổi" | Lưu thành công, ảnh đại diện mới hiện đúng | ✅ |
| 166 | Hồ sơ cá nhân (1024px và 390px) | Bỏ trống "Họ tên" rồi lưu; lưu khi máy chủ báo lỗi ô "Số điện thoại" (giả lập phản hồi 400); lưu thành công | Trang cuộn tới ô có lỗi kèm câu báo; lưu thành công thì cuộn tới thông báo "Cập nhật hồ sơ thành công" (trước: thông báo ở đầu trang, không thấy khi đang ở cuối trang); không tràn ngang | ✅ |

## Bổ sung 26/11/2026 — Trang đăng nhập, đăng ký, quên / đặt lại mật khẩu: ảnh trái, form phải

Mở khi chưa đăng nhập; đăng nhập thử bằng tài khoản người thuê `@e2e.test.duchome.local`, đã xóa sau khi thử.

| # | Trang | Bước | Kết quả mong đợi | KQ |
|---|---|---|---|---|
| 167 | Đăng nhập, Đăng ký, Quên mật khẩu, Đặt lại mật khẩu (1440px và 1024px) | Mở từng trang | Ảnh ở nửa trái, phủ kín ô ảnh (trang Đăng ký: ảnh cao theo form); form ở nửa phải; mép trái và mép phải của nội dung đều nhau; không tràn ngang | ✅ |
| 168 | 4 trang trên (390px) | Mở từng trang | Bố cục như trước: form ở trên, ảnh ở dưới; không tràn ngang | ✅ |
| 169 | Đăng nhập (1440px) | Xem thứ tự các ô trong phần nội dung; nhập email, mật khẩu, nhấn Enter | Ô nhập đầu tiên của phần nội dung vẫn là ô Email trong form (thứ tự trong mã không đổi, chỉ đổi vị trí hiển thị); đăng nhập vào trang người thuê | ✅ |

**Tổng: 169/169 bước đạt**, phủ đủ 22 use case. Có 2 ghi chú (của đợt 17/11):

1. **Hiệu ứng đóng modal bị đứng trong Browser pane.**
   - Hiện tượng: sau khi đóng modal, lớp phủ trong suốt của modal (đang chạy hiệu ứng đóng) vẫn chặn click.
   - Nguyên nhân: Browser pane không vẽ khung hình cho hiệu ứng (`Animation.currentTime` đứng ở 0).
   - Cách xử lý khi kiểm thử: gọi `animation.finish()` để đi tiếp. Lỗi không lặp lại ở các modal khác khi pane vẽ bình thường.
   - **Cần xác nhận thêm trên Chrome/Edge thường** (mục T-1 ở danh sách tồn đọng).
2. **Lỗi hiển thị ngày vào ở trống.** Yêu cầu thuê không có ngày vào ở hiện "Ngày dự kiến vào ở: ." với ngày trống. Chỉ gặp với dữ liệu chèn thẳng vào DB, vì API luôn bắt buộc trường này. Xem lỗi L-1.

**Ngoài phạm vi kiểm thử giao diện:** chọn file ảnh (công cụ trình duyệt không chọn được file). Tải ảnh phòng và ảnh đại diện đã được kiểm thử tự động (`posts.test.js`, `users.test.js`, `fullFlow.test.js`).
