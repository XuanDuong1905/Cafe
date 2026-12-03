# Bàn giao TV4 — Giao diện khách hàng, POS và KDS

Phạm vi: `apps/web/src/areas/customer/`, `apps/web/src/areas/pos/`, `apps/web/src/areas/kds/` và phần điều hướng trong `apps/web/src/App.tsx`.

## 1. Màn hình đã dựng

| Đường dẫn | Vai trò | Chức năng trên giao diện |
| --- | --- | --- |
| `/menu` | Khách hàng | Xem thực đơn, lọc nhóm món, chọn số lượng, ghi chú, gửi yêu cầu, theo dõi trạng thái, hủy yêu cầu PENDING và sửa số lượng/hủy dòng món khi còn CONFIRMED. |
| `/pos` | Nhân viên phục vụ | Xem yêu cầu PENDING, duyệt yêu cầu, xem món READY, xác nhận đã giao, chọn số lượng món đã giao để ghi nhận thanh toán riêng hoặc toàn bộ. |
| `/kds` | Nhân viên pha chế | Hàng đợi món đã duyệt, bắt đầu pha, hoàn thành, báo không thể phục vụ kèm lý do. |

Các màn hình có bố cục responsive cho máy tính bảng và điện thoại. Dữ liệu hiển thị bằng VND.

## 2. Tích hợp dự kiến với API

Client gọi các endpoint sau. Đây là hợp đồng giao tiếp phía giao diện đề xuất để các thành viên backend đối chiếu; backend trong bản nền hiện tại chưa triển khai các endpoint nghiệp vụ này.

| Thao tác | HTTP | Endpoint |
| --- | --- | --- |
| Gửi yêu cầu món | POST | `/api/orders` |
| Hủy yêu cầu chờ duyệt | POST | `/api/orders/:orderId/cancel` |
| Sửa số lượng/hủy dòng món | PATCH | `/api/orders/:orderId/items/:itemId` |
| Gọi thêm món vào đơn đang mở | POST | `/api/orders/:orderId/items` |
| Duyệt yêu cầu đầu | POST | `/api/orders/:orderId/approve` |
| Xác nhận giao món | POST | `/api/order-items/:itemId/served` |
| Cập nhật tiến độ pha chế | PATCH | `/api/order-items/:itemId/status` |
| Báo món không thể phục vụ | POST | `/api/order-items/:itemId/unavailable` |
| Lập hóa đơn theo phân bổ món/số lượng | POST | `/api/invoices` |

Socket.IO client lắng nghe `order:updated`, `order:pending`, `order:confirmed`, `item:updated`; server cần phát các sự kiện tương ứng sau khi transaction thành công. Sự kiện `health:ready` hiện có của server vẫn được giữ nguyên.

## 3. Chế độ demo và giới hạn tích hợp

- Thực đơn lấy từ `GET /api/menu`; nếu API chưa sẵn sàng, giao diện hiển thị dữ liệu minh họa để có thể trình diễn bố cục.
- Các thao tác nghiệp vụ gọi endpoint dự kiến và cập nhật kho dữ liệu demo trong bộ nhớ để minh họa luồng UI. Do API nghiệp vụ chưa có, thao tác demo **không tạo dữ liệu PostgreSQL**, không phải bằng chứng giao dịch đã được máy chủ xác nhận.
- Bộ dữ liệu demo khởi tạo có một đơn đang mở và một yêu cầu chờ duyệt. Trạng thái được chia sẻ giữa các khu vực trong cùng tab ứng dụng.
- Chưa có đăng nhập nhân viên trong phần TV4; cần backend TV3 cung cấp xác thực và phân quyền trước khi đưa POS/KDS vào vận hành.
- QR bàn cần được backend/quản trị cấu hình thành URL `/menu?table=<số-bàn>` và kiểm tra quyền theo lượt phục vụ. Trường số bàn trên giao diện hiện phục vụ demo, không thay thế xác thực QR ở server.

## 4. Checklist nghiệm thu giao diện

- [ ] Mở `/menu`, chọn món, thay đổi số lượng, nhập ghi chú và gửi yêu cầu.
- [ ] Yêu cầu mới xuất hiện ở `/pos` với trạng thái chờ duyệt.
- [ ] Duyệt yêu cầu; món chuyển sang hàng đợi `/kds`.
- [ ] KDS chuyển món từ CONFIRMED sang PREPARING rồi READY.
- [ ] POS thấy món READY và xác nhận đã giao; trạng thái chuyển SERVED.
- [ ] POS chỉ cho chọn số lượng của món SERVED để lập khoản thu; thử thanh toán một phần và phần còn lại.
- [ ] KDS báo không thể phục vụ phải có lý do; UI hiển thị trạng thái và lý do cho khách.
- [ ] Kiểm tra giao diện ở chiều rộng điện thoại, tablet và desktop.
- [ ] Khi backend hoàn thành, kiểm tra lại lỗi API, gửi lại request, cập nhật đồng thời và kết nối lại Socket.IO theo QD-04 đến QD-12.

## 5. Các điểm backend cần xác nhận trước tích hợp

1. Chuẩn hóa ID bàn/lượt, ID yêu cầu và ID dòng món; response tạo yêu cầu cần trả về trạng thái PENDING và mã tra cứu.
2. API duyệt yêu cầu phải lưu PostgreSQL thành công trước khi phát sự kiện cho KDS.
3. API thanh toán nhận danh sách `{ itemId, quantity }`, kiểm tra món đã SERVED, phần số lượng chưa được phân bổ hóa đơn và không có món UNAVAILABLE đang chờ xử lý.
4. Socket.IO phải phát sự kiện theo đúng bàn/lượt và không làm lộ đơn của lượt khách khác.
5. Server là nguồn xác thực cuối cùng cho quyền sửa/hủy, giá đã chốt, trạng thái món, số tiền và đóng lượt; không tin trạng thái do trình duyệt gửi lên.
