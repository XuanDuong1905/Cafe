# Backend G18 — triển khai handoff ngày 12/12/2026

Tài liệu này ghi nhận quy tắc mới từ `BACKEND.md` đã được yêu cầu triển khai sau đợt tích hợp giao diện. Quy tắc thanh toán dưới đây thay thế các mô tả thanh toán từng phần trong tài liệu PA03 cũ.

## Nghiệp vụ thanh toán

- Mỗi đơn mới được thu toàn bộ bằng một hóa đơn. Tất cả dòng tính tiền phải `SERVED`. Không chấp nhận phân bổ chỉ thu một phần; payload `allocations` cũ chỉ được nhận nếu khớp toàn bộ số lượng của mọi dòng tính tiền.
- `CANCELLED` và `UNAVAILABLE` được loại khỏi tổng đơn, số còn phải thu, số lượng tính tiền trong báo cáo và phiếu in. Khách vẫn thấy món báo hết và lý do, có thể hủy/chọn món khác trước khi lượt đóng.
- Lượt chỉ có các món hủy/báo hết được đóng bằng `close-empty`, không tạo hóa đơn 0 đồng. Còn yêu cầu chờ duyệt thì chưa được đóng lượt hoặc thu tiền kết thúc lượt.
- Thanh toán, ghi số lượng đã trả, đóng lượt, thu hồi quyền khách và trả bàn trống nằm trong cùng transaction. Giữ khóa bàn, khóa dòng Order và `Idempotency-Key` chống thu trùng; đổi nội dung với key cũ trả 409.
- Các dòng cùng món nhưng ghi chú khác nhau được lưu riêng, không gộp.

## API và giao diện

- Login nhận `{ username, password, keepSignedIn? }`, trả `{ accessToken, expiresAt, user }`. `/auth/me` trả `{ user }`. Các alias `token`, `staff` và các trường user trực tiếp trên `/auth/me` được giữ để client tích hợp trước đó tiếp tục đọc được.
- JWT và `StaffSession` cùng thời hạn: 12 giờ mặc định; 7 ngày nếu bật ghi nhớ. Client mặc định lưu trong sessionStorage, chỉ lưu token/user trong localStorage khi bật ghi nhớ. Mật khẩu không được lưu. Đăng xuất xóa cả hai loại lưu trữ và đồng bộ các tab. Khóa tài khoản đúng mật khẩu trả 403; token đã thu hồi trả 401.
- `GET /api/tables` trả `{ items }` gồm bàn ACTIVE và thông tin công khai. Chọn bàn trên thực đơn chuyển sang QR tương ứng; biết/chọn bàn vẫn cần phục vụ duyệt để có quyền vào lượt.
- Món trả `categoryName`; danh sách quản trị trả `hasTransactions`. Bàn quản trị trả `hasOpenSession`. UI khóa nút xóa món có lịch sử và lựa chọn ngừng bàn đang có lượt; backend vẫn kiểm tra lại khi ghi.
- Tạo món có thể bỏ `code` (server sinh mã) và `status` (mặc định `CON_MON`). Tạo tài khoản mặc định hoạt động. PATCH tài khoản nhận `resetPassword`; trường `password` trước đó vẫn được hỗ trợ, từ chối hai mật khẩu mới khác nhau.
- POS trả `shiftPaidVnd`, `shiftStartedAt`: tổng tiền nhân viên hiện tại đã thu từ `StaffSession.createdAt`. Đây là **ca theo phiên đăng nhập**, chưa phải một module quản lý ca độc lập. Đăng nhập lại bắt đầu mốc mới; phiên ghi nhớ có thể kéo dài 7 ngày. UI ghi rõ phạm vi này.
- `GET /api/reports/orders/:orderId` chỉ dành cho MANAGER, trả đơn, bàn, các dòng, hóa đơn, tên thu ngân và phương thức. Đơn lịch sử có nhiều hóa đơn trả cả danh sách; trường thu ngân/phương thức tổng quát lấy hóa đơn cuối.
- Doanh thu trả thêm `orders` là các đơn có khoản thu trong khoảng ngày Việt Nam. `collectedVndInPeriod` và `invoiceCount` tính riêng các hóa đơn trong kỳ; không lọc theo ngày tạo đơn. UI hiển thị bảng đối soát bên dưới thống kê ngày.

## Phiếu in và migration

Migration `20261212000200_invoice_receipt` chỉ thêm cột nullable `Invoice.receipt` kiểu JSONB, không xóa hoặc viết lại giao dịch cũ. Hóa đơn mới lưu snapshot phiếu trong transaction, gồm mã hóa đơn, bàn, thu ngân, thời điểm thu, phương thức và các dòng giá đã khóa. POST trả `receipt`; lịch sử hóa đơn trả snapshot đã lưu. Đổi tên bàn/thu ngân không thay đổi phiếu cũ. Giao diện in dùng bố cục 80mm.

Chưa có cấu hình thuế riêng: `taxVnd = 0`, `subtotalVnd = totalVnd`; không tự cộng thêm phụ phí. `printedAt` là mốc thu của snapshot; in lại giữ mốc gốc.

Đơn cũ đã thu một phần vẫn giữ nguyên dữ liệu và được xem trong báo cáo/lịch sử. API chặn tạo hóa đơn mới trên đơn đó để tránh thu trùng; cần đối soát các lượt này trước khi chuyển sang quy tắc một hóa đơn. Hóa đơn cũ không có snapshot vẫn hiển thị qua các allocations hiện có.

Áp dụng vào database đang dùng:

```powershell
npm.cmd run db:generate
node --env-file-if-exists=.env node_modules/prisma/build/index.js migrate deploy --schema apps/api/prisma/schema.prisma
npm.cmd run build
```

## Kiểm tra

Các sửa lỗi sau review ngày 12/12/2026:

- Redis lưu yêu cầu chờ duyệt và phản hồi chống gửi trùng trong cùng Lua script; thử lại sau khi mất phản hồi giữ nguyên mã yêu cầu và token.
- POS lưu giao dịch thanh toán gần nhất trong sessionStorage theo nhân viên. Khi mất phản hồi, dùng “Kiểm tra lại hóa đơn” để đối chiếu; “Thử lại thanh toán” giữ nguyên đơn, phương thức và mã chống gửi trùng. Tải lại trang vẫn khôi phục phiếu đã thu cho tới khi đóng phiếu. Phạm vi lưu là tab hiện tại.
- Giới hạn đăng nhập tách theo IP kết nối và tên tài khoản, để một tài khoản nhập sai không khóa các nhân viên khác dùng chung proxy. Không tin header IP do client tự gửi.
- Đăng xuất chỉ ngắt realtime của phiên bị thu hồi; khóa tài khoản, đổi mật khẩu hoặc vai trò vẫn thu hồi mọi phiên của tài khoản.
- Tổng đơn tối đa 2.147.483.647 VND theo kiểu số tiền hiện tại trong PostgreSQL. Tạo yêu cầu, duyệt gộp, gọi thêm và sửa số lượng vượt mức trả 400; các thay đổi trong transaction được rollback. Thanh toán kiểm tra lại giới hạn trước khi ghi hóa đơn. Không cần migration mới.

`npm.cmd test`, `npm.cmd run typecheck`, `npm.cmd run build`, `npm.cmd run test:e2e`.

Runner E2E tạo PostgreSQL riêng, áp dụng đủ migration và seed; có thể đặt `REDIS_TEST_BINARY` để dùng Redis thật. Bộ kiểm thử bao gồm thanh toán đầy đủ/chặn thanh toán phần, món báo hết, giữ phiếu khi đổi tên, thử lại/chống thu đồng thời, báo cáo theo kỳ, thu hồi phiên, cờ quản trị, ghi chú riêng, dropdown bàn và ghi nhớ đăng nhập giữa các tab. Không chạy seed vào database vận hành để kiểm thử.

Đã chạy sau sửa review: typecheck, build, 43 unit/router/API-client test, 10 PostgreSQL/Redis integration test và 11 Chromium test đều qua. Các ca mới kiểm tra mất phản hồi Redis, giới hạn tiền và rollback, đăng xuất đúng phiên, giới hạn đăng nhập qua proxy, mất phản hồi thanh toán và khôi phục phiếu sau reload với đúng một hóa đơn. Runner dùng cache Vite riêng để tránh xung đột với web dev đang chạy. Phiếu PDF kiểm thử ở `test-results/receipt-80mm.pdf`.
