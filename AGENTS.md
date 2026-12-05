# AGENTS.md — Kế hoạch triển khai & Lưu ý báo cáo PA03 (Phần TV1 — Cao Xuân Dương)

Tài liệu này là bản kế hoạch làm việc và ghi chú kỹ thuật cho **TV1 — Cao Xuân Dương (24120292)** trên nhánh `feat/service-flow`. Mọi bước triển khai code phải song hành với việc ghi lại các quyết định thiết kế, giả định kỹ thuật và sơ đồ cần thiết cho báo cáo **PA03** theo [Phan-cong-PA03.md](docs/pa03/tham-chieu/Phan-cong-PA03.md) và [Ke-hoach-trien-khai-PA03.md](docs/pa03/tham-chieu/Ke-hoach-trien-khai-PA03.md).

---

## 1. Bối cảnh hiện tại của nhánh `feat/service-flow`

- Đã merge 2 nhánh mới nhất từ remote vào `feat/service-flow`:
  - `origin/pa03/mo-hinh-quan-niem` (TV3 — Từ Quốc Nghĩa): Hoàn thành `docs/pa03/02-mo-hinh-quan-niem/` với 16 thực thể ngữ nghĩa và sơ đồ EER (`eer.png`, `eer.svg`, `eer.drawio`, `eer-mysql-workbench.sql`).
  - `origin/pa03/phu-luc-giao-dien` (TV4 — Lê Hùng Thắng): Đã dựng giao diện demo cho `/menu`, `/pos`, `/kds` và ghi chú hợp đồng API/Socket dự kiến trong `docs/pa03/phu-luc-giao-dien.md`.
- Backend hiện tại mới chỉ có khung khởi tạo (`GET /api/health`, `GET /api/menu`, 1 bảng `MenuItem` trong Prisma, Socket.IO chỉ có `health:ready`).

---

## 2. Phạm vi sở hữu & Ranh giới với các thành viên khác

| Thành viên | Sở hữu chính | Ranh giới giao tiếp với Dương (TV1) |
| --- | --- | --- |
| **TV1 — Cao Xuân Dương** | `packages/contracts/`, `apps/api/src/modules/service/`, Socket.IO Gateway, tài liệu `docs/pa03/03-kien-truc/`, `docs/pa03/01-danh-gia/`, `docs/pa03/BAO-CAO-PA03.md` | Chốt hợp đồng dữ liệu & sự kiện đầu tiên; sở hữu luồng bàn/lượt, QR truy cập, yêu cầu đầu trong Redis, duyệt đơn, gọi thêm, sửa/hủy, pha chế (KDS), giao món (POS) và đóng lượt rỗng/toàn món hủy (`QD-10`). |
| **TV2 — Nguyễn Hồ Quang Tiến** | `apps/api/prisma/` (đầu mối migration & seed), `modules/billing/`, `modules/reports/`, tài liệu `04-thiet-ke-du-lieu/` | Tiến phụ trách xác nhận thanh toán & đóng lượt có thu tiền trong cùng transaction. Dương ghi rõ các bảng/cột cần thiết cho mô-đun `service` để Tiến hợp nhất migration và đối chiếu Mục 4.1–4.2. |
| **TV3 — Từ Quốc Nghĩa** | `modules/auth/`, `modules/catalog/`, `apps/web/src/areas/admin/`, tài liệu `02-mo-hinh-quan-niem/` | Nghĩa quản trị danh mục bàn/QR và middleware xác thực JWT/phiên nhân viên. Dương sử dụng QR để truy cập bàn/lượt và gắn hook phân quyền chuẩn để cắm middleware của Nghĩa mà không phá vỡ luồng. |
| **TV4 — Lê Hùng Thắng** | `apps/web/src/areas/customer/`, `pos/`, `kds/`, tài liệu `phu-luc-giao-dien/` | Dương giữ tương thích tối đa với các endpoint và sự kiện Socket.IO đã đề xuất trong `docs/pa03/phu-luc-giao-dien.md`, đồng thời ghi rõ các điểm chuẩn hóa (mã bàn/lượt, `sessionToken`, `Idempotency-Key`, mã lỗi) để Thắng nối API thật. |

---

## 3. Kế hoạch triển khai theo giai đoạn

### Giai đoạn 1 — Chốt hợp đồng dùng chung (`packages/contracts/`)
- [x] Định nghĩa đầy đủ kiểu dữ liệu dùng chung trong `packages/contracts/src/index.ts`, đối chiếu thống nhất với 16 thực thể của TV3 và UI của TV4:
  - **Vai trò & Trạng thái:** `StaffRole`, `TableStatus` (`EMPTY | OCCUPIED | PAYMENT_PENDING`), `SessionStatus` (`OPEN | CLOSED`), `PendingRequestStatus` (`PENDING | APPROVED | CANCELLED | EXPIRED`), `OrderStatus` (`OPEN | PAYMENT_PENDING | PAID | CANCELLED`), `ItemStatus` (`CONFIRMED | PREPARING | READY | SERVED | UNAVAILABLE | CANCELLED`).
  - **DTO nghiệp vụ:** `TableAccessResponse`, `PendingOrderRequestDto`, `OrderDto`, `OrderItemDto`, `OrderItemAuditLogDto`, `CreateOrderRequestBody`, `AddOrderItemsBody`, `UpdateOrderItemBody`, `UpdateItemStatusBody`, `MarkItemUnavailableBody`, `CloseEmptySessionBody`.
  - **Mã lỗi chuẩn (`ApiErrorCode`):** `INVALID_QR`, `TABLE_INACTIVE`, `SESSION_ACCESS_DENIED`, `MENU_ITEM_UNAVAILABLE`, `PRICE_CHANGED`, `REQUEST_EXPIRED`, `REQUEST_ALREADY_PROCESSED`, `INVALID_STATE_TRANSITION`, `ORDER_LOCKED_FOR_PAYMENT`, `UNRESOLVED_UNAVAILABLE_ITEMS`, `IDEMPOTENCY_CONFLICT`, `VALIDATION_ERROR`.
  - **Hợp đồng Socket.IO:** `ClientToServerEvents` (join room theo quyền/phiên) và `ServerToClientEvents` (`health:ready`, `order:pending`, `order:confirmed`, `order:updated`, `item:updated`, `session:closed`).
- [x] Ghi lại bảng ánh xạ Request/Response + JSON mẫu để phục vụ cả TV4 tích hợp lẫn Mục 3 & Mục 4 báo cáo PA03.

### Giai đoạn 2 — Thiết kế lớp lưu trữ & Yêu cầu dữ liệu gửi TV2
- [x] Lập danh sách chi tiết các bảng/cột mà mô-đun `service` cần (bám sát EER của TV3): `Table`, `ServiceSession`, `SessionAccess` (`sessionToken`), `Order`, `OrderItem` (lưu `unitPriceVnd` đã chốt + `paidQuantity`), `OrderItemLog` (dấu vết sửa/hủy theo `QD-07`), `IdempotencyRecord` (chống trùng theo `QD-12`).
- [x] Quy ước cấu trúc **Redis** cho yêu cầu đầu chờ duyệt (`PENDING`):
  - Khóa lưu yêu cầu tạm: `cafe:pending:req:<requestId>` (JSON payload + TTL đề xuất, ví dụ `900s` = 15 phút).
  - Chỉ mục theo bàn để POS tra cứu nhanh: `cafe:pending:table:<tableId>` (Set các `requestId`).
  - Khóa chống gửi trùng (idempotency): `cafe:idem:<scope>:<idempotencyKey>` (TTL tương ứng).
  - Khóa lock chống duyệt trùng đồng thời (`TC-19`): `cafe:lock:approve:<requestId>` và `cafe:lock:table:<tableId>` (`SET NX PX`).
- [x] Tách lớp repository/store cho `service` để vừa chạy được ngay với PostgreSQL/Redis (hoặc adapter kiểm thử khi schema của TV2 chưa hợp nhất), vừa dễ dàng nối thẳng vào Prisma schema chính thức khi TV2 bàn giao migration.

### Giai đoạn 3 — Hiện thực mô-đun `apps/api/src/modules/service/`
Triển khai đầy đủ luồng nghiệp vụ theo `CN-01`–`CN-08`, `CN-12` và `QD-01`–`QD-12`:
- [x] **Truy cập bàn qua QR (`GET /api/tables/:qrCode/access`):** Kiểm tra QR hợp lệ và bàn `ACTIVE` (`TC-01`); trả thông tin bàn, trạng thái lượt (không làm lộ đơn của lượt khác nếu không có `sessionToken` hợp lệ — `TC-11`).
- [x] **Gửi yêu cầu đặt món đầu tiên (`POST /api/orders`):**
  - Kiểm tra danh sách không rỗng, số lượng nguyên dương (`TC-02`), món còn phục vụ (`QD-03`, `TC-03`), đối chiếu đơn giá hiển thị vs giá hiện hành (`QD-05`, `TC-04` -> trả `PRICE_CHANGED` nếu lệch).
  - Hỗ trợ `Idempotency-Key` để gửi lại cùng yêu cầu không tạo trùng (`QD-12`, `TC-05`).
  - Nếu bàn chưa có lượt mở: lưu tạm vào Redis ở trạng thái `PENDING` kèm TTL, trả về `requestId` + `pendingToken`, phát `order:pending` đến POS (**chưa** phát xuống KDS — `TC-02`).
- [x] **Hủy yêu cầu tạm (`POST /api/orders/:orderId/cancel`):** Cho phép khách sở hữu yêu cầu `PENDING` hủy trước khi duyệt (`QD-07`).
- [x] **Duyệt yêu cầu đầu (`POST /api/orders/:orderId/approve`):**
  - Yêu cầu vai trò `SERVER` (`QD-02`).
  - Dùng lock + idempotency chống 2 phục vụ duyệt cùng lúc (`TC-19`).
  - Kiểm tra yêu cầu chưa hết hạn trong Redis và kiểm tra lại tình trạng món (`TC-03`).
  - **Trong cùng transaction PostgreSQL:** tạo/mở `ServiceSession` (tối đa 1 lượt mở/bàn — `QD-01`), cấp `sessionToken`, tạo `Order` và các `OrderItem` với đơn giá đã chốt từ yêu cầu tạm (`QD-05`).
  - **Chỉ sau khi commit PostgreSQL thành công:** dọn dữ liệu tạm Redis và phát `order:confirmed` sang KDS, `order:updated` sang POS và đúng lượt khách (`QD-12`, `TC-19`). Nếu commit thất bại, giữ nguyên dữ liệu tạm và không phát sự kiện.
- [x] **Gọi thêm món (`POST /api/orders/:orderId/items`):**
  - Xác thực `sessionToken` thuộc lượt đang mở (`TC-11`), đơn ở trạng thái `OPEN` (từ chối nếu `PAYMENT_PENDING` — `QD-10`, `TC-09`).
  - Dùng đơn giá hiện hành, tạo dòng món mới tách biệt tiến độ (`QD-05`, `QD-06`), lưu thẳng PostgreSQL không cần duyệt lại (`TC-02`) rồi phát sự kiện sang KDS/POS/lượt khách.
- [x] **Sửa số lượng / ghi chú / hủy dòng món (`PATCH /api/orders/:orderId/items/:itemId`):**
  - Chỉ cho phép khi dòng món đang `CONFIRMED` và đơn `OPEN` (`QD-07`, `TC-07`), hoặc xác nhận hủy dòng đang `UNAVAILABLE` (`QD-08`, `TC-08`).
  - Giữ đơn giá đã chốt khi sửa số lượng; nếu tăng số lượng phải kiểm tra món còn phục vụ (`QD-05`).
  - Ghi `OrderItemLog` (người thực hiện, thời điểm, lý do).
- [x] **Pha chế cập nhật tiến độ KDS (`PATCH /api/order-items/:itemId/status`):**
  - Yêu cầu vai trò `BARISTA` (`QD-02`).
  - Ràng buộc chuyển trạng thái một chiều: `CONFIRMED → PREPARING → READY` (`QD-06`, `TC-06`).
- [x] **Báo món không thể phục vụ (`POST /api/order-items/:itemId/unavailable`):**
  - Yêu cầu vai trò `BARISTA`, bắt buộc có `reason` không rỗng (`QD-08`, `TC-08`), chỉ áp dụng khi món đang `CONFIRMED` hoặc `PREPARING`.
- [x] **Phục vụ xác nhận giao món (`POST /api/order-items/:itemId/served`):**
  - Yêu cầu vai trò `SERVER` (`TC-06` — `BARISTA` không được xác nhận giao).
  - Chỉ cho phép chuyển `READY → SERVED` (atomic conditional update chống giao trùng — `TC-17`).
- [x] **Đóng lượt rỗng hoặc toàn món hủy (`POST /api/sessions/:sessionId/close-empty`):**
  - Thực hiện theo `QD-10` và `TC-12`: chỉ đóng không thu tiền khi không có món hợp lệ cần tính tiền, chuyển đơn sang `CANCELLED`, kết thúc lượt và trả bàn về `EMPTY`.

### Giai đoạn 4 — Socket.IO Gateway & Tích hợp kiểm thử
- [x] Nâng cấp `apps/api/src/server.ts` (tách `apps/api/src/realtime/socket.ts`):
  - Phân phòng rõ ràng: `room:pos` (chỉ `SERVER`), `room:kds` (chỉ `BARISTA`), `room:session:<sessionId>` (chỉ khách có `sessionToken` hợp lệ của lượt đó — `TC-11`).
  - Phát sự kiện chỉ sau khi DB commit thành công.
  - Giữ nguyên `health:ready`.
- [x] Viết kịch bản tự kiểm tra (unit/integration test hoặc script kiểm thử) đối chiếu trực tiếp các tiêu chí: `TC-01`, `TC-02`, `TC-03`, `TC-04`, `TC-05`, `TC-06`, `TC-07`, `TC-08`, `TC-11`, `TC-12`, `TC-17`, `TC-19`.

### Giai đoạn 5 — Tài liệu PA03 của TV1 & Chuẩn bị ghép báo cáo cuối
Theo [Phan-cong-PA03.md](docs/pa03/tham-chieu/Phan-cong-PA03.md) (Mục 1, 2, 4, 5):
- [x] Tạo `docs/pa03/03-kien-truc/03-kien-truc.md` và thư mục `docs/pa03/03-kien-truc/so-do/`:
  - **Cây phân rã dọc (Vertical Decomposition Tree):** từ Hệ thống quản lý quán cà phê xuống các phân hệ (Đặt món tại bàn, Pha chế & Giao món, Thanh toán & Đóng lượt, Quản trị & Báo cáo) kèm mã `CN-01`–`CN-15`.
  - **Sơ đồ kiến trúc 3 lớp (3-Tier + Event-Driven):** Presentation (Customer, POS, KDS, Admin) ↔ Application (Auth, Catalog, Service, Billing, Reports, Socket.IO Gateway) ↔ Data (PostgreSQL, Redis).
  - **Sơ đồ tuần tự luồng duyệt yêu cầu đầu:** Khách gửi yêu cầu → kiểm tra món/giá → lưu tạm Redis (`PENDING`, TTL) → phát `order:pending` đến POS → Phục vụ duyệt → lock + transaction PostgreSQL → commit thành công → xóa bản tạm Redis → phát `order:confirmed` sang KDS & `order:updated` sang khách/POS (kèm nhánh xử lý hết hạn, gửi trùng `Idempotency-Key`, và rollback khi ghi PostgreSQL thất bại).
  - **Bảng ánh xạ `CN-01`–`CN-15` ↔ Mô-đun xử lý ↔ Giao diện ↔ Dữ liệu.**
  - Lưu cả nguồn sơ đồ (Mermaid / `.drawio`) và ảnh hiển thị (`.svg` / `.png`) trong `docs/pa03/03-kien-truc/so-do/`.
- [x] Tạo `docs/pa03/01-danh-gia/01-danh-gia-thanh-vien.md`: khung bảng đánh giá gồm MSSV, họ tên, % đóng góp, chữ ký cho 4 thành viên.
- [x] Chuẩn bị khung `docs/pa03/BAO-CAO-PA03.md` (sẽ ghép bản cuối trên nhánh `pa03/tong-hop` sau khi nhận đủ phần của TV2 và bản cập nhật wireframe/Admin của TV4, theo thứ tự: Mục 1 → Mục 2 → Mục 3 → Mục 4.1 → Mục 4.2 → Phụ lục giao diện).

---

## 4. Nhật ký tài liệu & Quyết định thiết kế cần ghi nhận cho báo cáo PA03

Trong quá trình code mô-đun `service` và hợp đồng dùng chung, **bắt buộc ghi lại** các mục sau (vào `docs/pa03/03-kien-truc/` hoặc ghi chú PR) để cả nhóm đối chiếu chéo trước khi nộp PA03:

1. **Giả định kỹ thuật cần chốt với TV2 (Thiết kế dữ liệu):**
   - TTL của yêu cầu `PENDING` trong Redis (đề xuất: `900` giây = 15 phút; cần thống nhất với Mục 4.2 của TV2).
   - Quy ước tên khóa Redis (`cafe:pending:req:<id>`, `cafe:pending:table:<tableId>`, `cafe:idem:...`, `cafe:lock:...`).
   - Cơ chế lưu `Idempotency-Key` và thời gian giữ bản ghi chống trùng.
   - Cơ chế `OrderItem.unitPriceVnd` (chốt giá tại thời điểm gửi/gọi thêm) và `OrderItemLog` (lưu `actorType`, `actorId`, `action`, `reason`, `createdAt`).
2. **Điểm đối chiếu với TV3 (Mô hình quan niệm & Auth/Catalog):**
   - Ánh xạ tên thực thể tiếng Việt trong `02-mo-hinh-quan-niem.md` (`Bàn`, `Lượt phục vụ`, `Quyền tham gia lượt`, `Yêu cầu đặt món chờ duyệt`, `Dòng yêu cầu tạm`, `Đơn hàng`, `Dòng món`, `Nhật ký thay đổi dòng món`) sang tên kiểu/bảng trong code.
   - Hợp đồng middleware xác thực nhân viên (`req.user = { id, role, sessionId }`) để kiểm tra `QD-02` và thu hồi phiên khi đăng xuất/khóa tài khoản.
3. **Điểm đối chiếu với TV4 (Giao diện & Phụ lục giao diện):**
   - Bảng đối chiếu endpoint thực tế vs đề xuất trong `docs/pa03/phu-luc-giao-dien.md` (bổ sung header `Idempotency-Key`, header/cookie `x-session-token`, và mã lỗi `PRICE_CHANGED`, `REQUEST_EXPIRED`).
   - Danh sách sự kiện Socket.IO và payload chuẩn hóa để client reload trạng thái an toàn khi reconnect.
4. **Danh sách giản lược bản đầu phải phản ánh đồng nhất trong PA03:**
   - Không có topping/modifier có cấu trúc (dùng ghi chú tự do).
   - Không có chuyển bàn, mang đi, giao hàng, nhiều chi nhánh, khuyến mãi/phụ phí, cổng thanh toán tự động, VietQR động, in phiếu.
   - Xác nhận tiền mặt/chuyển khoản thủ công bởi phục vụ.

---

## 5. Quy tắc kiểm tra trước khi commit / mở PR

Mỗi lần hoàn thành một giai đoạn code trên nhánh `feat/service-flow`, chạy đầy đủ các lệnh kiểm tra:

```powershell
npm run db:generate
npm run typecheck
npm run build
```

Kiểm tra nhanh trước khi bàn giao:
- Không để rò rỉ dữ liệu đơn giữa các lượt phục vụ khác nhau trên cùng một bàn (`TC-11`).
- Yêu cầu `PENDING` tuyệt đối không xuất hiện trên KDS trước khi duyệt và commit PostgreSQL (`TC-02`, `TC-19`).
- Không xóa bản tạm Redis trước khi transaction PostgreSQL commit thành công (`QD-12`, `TC-19`).
- Mọi thay đổi quy ước (endpoint, sự kiện, TTL, khóa Redis, mã lỗi) đều được cập nhật đồng bộ vào `docs/pa03/03-kien-truc/`.
