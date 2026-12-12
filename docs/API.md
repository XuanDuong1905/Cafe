# API G18 Coffee

REST dùng tiền nguyên VND, thời gian ISO 8601. Lỗi có dạng `{ code, message, details? }`. `VALIDATION_ERROR` trả 400, chưa đăng nhập 401, sai quyền 403, xung đột nghiệp vụ 409, yêu cầu hết hạn 410.

Nhân viên gửi `Authorization: Bearer <token>`. Khách gửi `x-session-token` cho lượt đã được duyệt hoặc `x-pending-token` cho yêu cầu chờ duyệt. Mỗi ý định tạo đơn/gọi thêm/duyệt/thu tiền gửi một `Idempotency-Key` ngẫu nhiên và dùng lại chính key khi thử lại do lỗi mạng.

Hóa đơn đối chiếu dấu SHA-256 của `{ orderId, paymentMethod, allocations }` đã chuẩn hóa. Thứ tự các dòng phân bổ không ảnh hưởng đến kết quả đối chiếu, nhưng bỏ `allocations` khác với truyền một danh sách cụ thể. Dấu được lưu trong `ServiceReceipt` cùng transaction tạo hóa đơn. Key của hóa đơn cũ chưa có biên nhận này trả `409 IDEMPOTENCY_CONFLICT`; không suy đoán nội dung ban đầu từ trạng thái đơn hoặc tự tạo khoản thu thay thế.

Biên nhận duyệt theo mã yêu cầu là nguồn khôi phục duy nhất. Duyệt lại tiếp tục dọn Redis và phát trạng thái hiện tại; client có thể nhận sự kiện lặp và phải tải lại trạng thái, không tự cộng thêm món từ sự kiện. Lỗi database khi kiểm tra JWT trả `5xx`, khác với `401` do token/phiên không hợp lệ. Socket.IO báo `AUTH_UNAVAILABLE` khi chưa thể kiểm tra phiên và `UNAUTHORIZED` khi thông tin xác thực không hợp lệ.

| Method | Đường dẫn dưới `/api` | Quyền / hành vi |
| --- | --- | --- |
| POST | `/auth/login` | `{ username, password, keepSignedIn? }` → `{ accessToken, expiresAt, user }`; phiên 12 giờ hoặc 7 ngày; giới hạn 10 lần/phút cho mỗi cặp IP kết nối và tên tài khoản |
| GET | `/auth/me` | Nhân viên đang có phiên hợp lệ; trả `{ user }` |
| POST | `/auth/logout` | Thu hồi phiên hiện tại; trả 204 |
| GET | `/menu` | Công khai; gồm nhóm, mô tả, giá, trạng thái; ẩn `NGUNG_BAN` |
| GET | `/tables` | Công khai; `{ items }` bàn ACTIVE cho lựa chọn bàn; không cấp quyền xem đơn |
| GET | `/tables/:qrCode/access` | Bàn/lượt; chỉ trả đơn khi token thuộc lượt mở |
| POST | `/orders` | `{ qrCode, items: [{ menuItemId, quantity, expectedPriceVnd?, note? }] }` → `PENDING` (202) hoặc `DIRECT_ORDER` (201) |
| GET | `/order-requests/:id` | Chủ yêu cầu; `PENDING` hoặc `APPROVED` kèm sessionToken, khôi phục sau mất kết nối |
| POST | `/orders/:id/approve` | SERVER; mở/gộp lượt và trả `{ session, order, sessionToken }` |
| POST | `/orders/:id/cancel` | Chủ yêu cầu hoặc SERVER; hủy yêu cầu chưa duyệt |
| GET | `/orders/:id` | Nhân viên hoặc khách có token thuộc lượt |
| POST | `/orders/:id/items` | Khách thuộc lượt; `{ items }` |
| PATCH | `/orders/:id/items/:itemId` | Khách thuộc lượt hoặc SERVER; `{ quantity?, note?, cancel?, reason? }` |
| PATCH | `/order-items/:id/status` | BARISTA; `{ status: 'PREPARING' | 'READY' }` |
| POST | `/order-items/:id/unavailable` | BARISTA; `{ reason }` bắt buộc |
| POST | `/order-items/:id/served` | SERVER; chỉ chuyển READY → SERVED |
| POST | `/sessions/:id/close-empty` | SERVER; lượt rỗng/toàn món hủy hoặc báo hết, không còn yêu cầu chờ |
| GET | `/service/pos/overview` | SERVER; `{ tables, pendingRequests, openOrders, shiftPaidVnd, shiftStartedAt }`; tổng thu nhân viên từ đầu phiên đăng nhập |
| GET | `/service/kds/queue` | BARISTA; `{ queue, ready }`, không có yêu cầu chưa duyệt |
| POST | `/invoices` | SERVER; `{ orderId, paymentMethod: 'CASH' | 'BANK_TRANSFER' }`; thu toàn bộ món hợp lệ đã SERVED, trả hóa đơn và snapshot `receipt`; không tách hóa đơn |
| GET | `/orders/:id/invoices` | SERVER hoặc MANAGER |
| GET | `/admin/categories` | MANAGER; danh sách nhóm món |
| GET/POST | `/admin/menu-items` | MANAGER; xem/thêm món |
| PATCH/DELETE | `/admin/menu-items/:id` | MANAGER; sửa/xóa món chưa có giao dịch |
| GET/POST | `/admin/tables` | MANAGER; xem/thêm bàn |
| PATCH | `/admin/tables/:id` | MANAGER; sửa bàn, ngừng dùng khi không có lượt mở |
| GET/POST | `/admin/accounts` | MANAGER; xem/cấp tài khoản, không trả passwordHash |
| PATCH | `/admin/accounts/:id` | MANAGER; sửa tài khoản, đổi mật khẩu/vai trò/khóa sẽ thu hồi phiên |
| GET | `/reports/orders?from=&to=&tableId=&status=` | MANAGER; ngày `YYYY-MM-DD`, lọc theo ngày tạo đơn |
| GET | `/reports/orders/:orderId` | MANAGER; chi tiết bàn, dòng món, thu ngân, phương thức và hóa đơn |
| GET | `/reports/revenue?from=&to=` | MANAGER; tổng tiền hóa đơn đã thu, giao dịch, đơn trả hết và `orders` đối soát khoản thu trong kỳ, theo UTC+7 |

Payload thêm món quản trị: `{ code?, name, description?, priceVnd, categoryId, status? }`, trạng thái `CON_MON | TAM_HET | NGUNG_BAN`, mặc định CON_MON. Payload bàn: `{ code, name, area, qrCode, operationalStatus: 'ACTIVE' | 'INACTIVE' }`. Payload tài khoản: `{ username, fullName, role, isActive?, password }`; password ít nhất 8 ký tự, bắt buộc khi tạo. PATCH nhận `resetPassword` để đổi mật khẩu. Danh sách quản trị bổ sung `hasTransactions` cho món và `hasOpenSession` cho bàn.

Quy tắc mới và cách chuyển đổi dữ liệu cũ: [Backend handoff](BACKEND-HANDOFF.md). `UNAVAILABLE` và `CANCELLED` đều không tính tiền. Mọi món hợp lệ phải giao xong trước khi thu và đóng lượt. Snapshot phiếu mới được lưu nguyên vẹn trong `Invoice.receipt`; không tự tính thêm thuế. Alias auth cũ vẫn được trả để tương thích client trước đợt handoff.

Socket.IO nhận `{ token }` trong handshake nhân viên. Client emit `room:join` với một trong các payload dưới và kiểm tra ack `{ ok, room?, error? }`:

```typescript
{ room: 'pos' } // SERVER
{ room: 'kds' } // BARISTA
{ room: 'pending', pendingRequestId, pendingToken } // Chủ yêu cầu
{ room: 'session', sessionId, sessionToken } // Khách thuộc lượt
```

Sự kiện: `order:pending`, `order:confirmed`, `order:updated`, `item:updated`, `session:closed`. Token lượt không được phát chung trong sự kiện `order:confirmed`; chủ yêu cầu lấy token qua REST có kiểm tra `pendingToken`. Phải tải lại trạng thái và join lại phòng khi reconnect. Không dùng Socket.IO làm nguồn dữ liệu duy nhất.
