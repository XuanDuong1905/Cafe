# Kiểm tra hoàn thiện ứng dụng — 12/12/2026

## Đợt backend handoff

Quy tắc mới: một hóa đơn thu toàn bộ, mọi món tính tiền phải đã giao; `CANCELLED`/`UNAVAILABLE` không tính tiền. Kết quả các đợt bên dưới được giữ làm lịch sử, bao gồm các kịch bản thanh toán từng phần đã được thay thế. Xem [Backend handoff](BACKEND-HANDOFF.md) để biết API, migration và cách chuyển dữ liệu cũ.

Bổ sung kiểm tra cờ quản trị, chọn bàn ACTIVE, login 12 giờ/7 ngày, đổi mật khẩu/khóa và thu hồi phiên, hai dòng cùng món khác ghi chú, loại món báo hết khỏi tổng, snapshot phiếu in khi đổi tên, chi tiết đơn và đối soát doanh thu. Các kiểm tra gửi trùng, thu đồng thời, rollback khi còn yêu cầu chờ, mất mạng và phân quyền được giữ lại theo nghiệp vụ mới.

Kết quả: TypeScript toàn workspace và production build qua; 35/35 backend test + 6/6 API-client test; 6/6 integration test với PostgreSQL 16 và Redis thật; 10/10 Chromium test, gồm chọn bàn, ghi nhớ đăng nhập giữa các tab và xuất phiếu PDF 80mm (`test-results/receipt-80mm.pdf`). Migration thêm snapshot hóa đơn đã áp dụng vào database local `cafe_management` tại `localhost:5433`; kiểm tra sau migration không có đơn cũ đang mở đã thu một phần. Không seed lại database local.

## Bổ sung tích hợp giao diện G18

Merge cập nhật `4e80da2` từ `origin/feat/tv2-db-billing-reports` vào `feat/complete-app-integration`. Ghép logo, bảng màu, biểu tượng, bố cục thực đơn/giỏ hàng, đăng nhập, POS, KDS và thanh điều hướng Admin với API, PostgreSQL và Socket.IO hiện có.

- `/menu` xem và tìm món thật; đặt món theo QR bàn. Tách ly giữ ghi chú riêng khi gửi API và khi tải lại yêu cầu chờ duyệt. Gửi thất bại giữ giỏ và key chống gửi trùng để thử lại.
- `/login` xác thực username/password qua API, chuyển trang theo vai trò; giữ cơ chế thu hồi phiên, xử lý 401 và quyền truy cập hiện có.
- POS lọc yêu cầu chờ duyệt/món chờ giao, thu theo số lượng, giữ hóa đơn thật sau khi đóng lượt và hỗ trợ in. KDS lọc chờ pha/đang pha, cập nhật tiến độ và lý do không phục vụ qua API/realtime.
- Admin giữ CRUD món, bàn/QR, tài khoản và báo cáo thật trong bố cục mới. Hộp thoại dùng dialog của trình duyệt để giới hạn focus, hỗ trợ Escape và trả focus về nút mở.
- Đã sửa dịch chuyển nút thêm món khi giỏ xuất hiện: bấm nhanh hai lần tạo đúng hai ly.

Kiểm tra sau tích hợp: TypeScript và production build qua; 36/36 unit/router/API-client test, 5/5 API/Socket.IO integration test với PostgreSQL 16 + Redis thật, 8/8 Chromium test. Kiểm tra 320/768/1024/1440px cho thực đơn, giỏ, đăng nhập, POS, KDS và Admin; ảnh trong `test-results/integrated-*.png`. Kiểm thử trình duyệt gồm tải lại đơn, mất mạng/thử lại, ghi chú riêng, phân quyền, bàn phím trong dialog, thu từng phần và tải QR.

## Kết quả trước cập nhật giao diện

Phạm vi: ghép `feat/tv2-db-billing-reports`, bổ sung xác thực, quản trị, PostgreSQL cho service, nối frontend và realtime, hoàn thiện tích hợp.

| Kiểm tra | Kết quả |
| --- | --- |
| Prisma generate | Qua |
| TypeScript toàn workspace, gồm schema/seed | Qua |
| Build contracts, API và frontend | Qua |
| Bộ unit/router test backend và API client | 36/36 qua |
| Kiểm thử tích hợp API và Socket.IO với PostgreSQL 16 + Redis thật | 5/5 qua |
| Kiểm thử Chromium với frontend và backend thật | 5/5 qua |

## Các tình huống đã chạy

- Migration từ database trống, seed ba nhóm món, tám món, sáu bàn, ba tài khoản hash mật khẩu.
- QR → yêu cầu chờ duyệt → phục vụ duyệt → KDS → pha chế → giao → thu một ly → thu ly còn lại → đóng lượt → đối chiếu doanh thu và số giao dịch.
- KDS không thấy yêu cầu chưa duyệt. Token lượt lấy qua endpoint kiểm tra quyền sở hữu; khách không có token không xem được đơn.
- Khôi phục duyệt và gọi thêm qua một instance API khác, không tạo thêm món. Cùng key với nội dung khác bị chặn.
- Chặn thu món chưa giao, chặn thu khi món không phục vụ được chưa xử lý. Khách nhận lý do và xác nhận hủy; POS đóng lượt toàn món hủy.
- Chặn đóng lượt khi có yêu cầu chờ duyệt, kiểm tra transaction rollback cả hóa đơn và số lượng đã trả. Hai thao tác thu đồng thời tạo đúng một hóa đơn.
- Sai vai trò bị chặn trên REST, Socket.IO và giao diện. Header giả vai trò bị bỏ qua khi không bật development.
- Khóa tài khoản thu hồi phiên và ngắt Socket.IO. Token đăng xuất không dùng lại được.
- CRUD món, giá/trạng thái, bàn/QR, tài khoản; không xóa món có giao dịch; không ngừng dùng bàn có lượt mở.
- Trình duyệt tải lại trang khi đang chờ duyệt và đang có lượt; offline/online rồi nhận lại tiến độ. POS chỉ báo thành công sau phản hồi API.
- Admin thêm/sửa món, xem doanh thu, tải QR PNG; kiểm tra màn hình khách ở chiều rộng 390px không tràn ngang và không có lỗi JavaScript trong luồng thanh toán.

## Chạy lại

Sau audit đã bổ sung kiểm thử hồi quy cho 9 mục: mật khẩu không lưu trong intent khi lỗi mạng/500 và dọn khóa cũ; giữ key thanh toán khi đăng nhập lại cùng tài khoản; tạo key trên origin HTTP không có `randomUUID`; duyệt lại sau lỗi dọn Redis hoặc lỗi phát sự kiện; request dùng UUID đầy đủ và không ghi đè chủ sở hữu; phát hiện lỗi Redis trong Lua/MULTI; giữ mô tả món khi PATCH riêng giá/trạng thái; chặn đổi nội dung hóa đơn với key cũ; phân biệt lỗi hạ tầng với phiên hết hạn. Bản cache biên nhận duyệt dư trong Redis đã được loại bỏ.

Xem [README](../README.md#kiểm-tra). Các lệnh `test:integration` và `test:e2e` tạo PostgreSQL tạm riêng trong `.test-data/`. Đợt kiểm tra này đặt `REDIS_TEST_BINARY` đến Redis Windows được giải nén cục bộ để chạy Redis thật; các executable và dữ liệu thử không được đưa vào Git. Khi không đặt biến đó, runner dùng pending store trong bộ nhớ.

Ảnh chụp và trace nằm trong `test-results/`, được tạo lại khi chạy browser test. Các tiến trình API, frontend, database và Redis của runner được dừng sau kiểm tra.

Phần triển khai được kiểm tra cục bộ. Chưa phát hành lên máy chủ công khai hay push lên remote.
