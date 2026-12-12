# Phân Công Hoàn Thiện Ứng Dụng — G18 Coffee

Tài liệu phân công chi tiết các hạng mục hoàn thiện để đưa ứng dụng **G18 Coffee** từ bản chạy demo lên bản hoàn chỉnh (kết nối PostgreSQL + Redis + xác thực thật + Socket.IO realtime), được thiết kế để **4 thành viên có thể làm việc độc lập song song** và hạn chế tối đa xung đột Git.

**Trạng thái ngày 12/12/2026:** Đã triển khai và tích hợp các hạng mục bên dưới. Kết quả kiểm tra được ghi trong [KIEM-THU-HOAN-THIEN.md](KIEM-THU-HOAN-THIEN.md).

---

## 1. Nguyên tắc làm việc độc lập (tránh chờ nhau & tránh xung đột Git)

1. **Khóa ranh giới thư mục theo từng thành viên:** Ai chỉ sửa trong phạm vi thư mục mình sở hữu. Hai file cầu nối chung là `apps/api/src/server.ts` và `apps/web/src/App.tsx` chỉ thêm 1–2 dòng khi ghép PR.
2. **Tách hợp đồng dữ liệu (`packages/contracts/src/`):** Chốt kiểu Request/Response/Error dùng chung theo từng file riêng (`service.ts`, `billing.ts`, `reports.ts`, `auth.ts`, `catalog.ts`), còn `index.ts` chỉ `export * from ...`.
3. **Backend không cần chờ `auth`:** Dùng sẵn middleware `attachServiceContext()` và `requireStaffRole(...)` trong `apps/api/src/modules/service/auth.ts` (chỉ hỗ trợ header dev `x-staff-role` và `x-staff-id` khi bật rõ `ALLOW_DEV_STAFF_HEADERS=true`; production luôn bỏ qua). Khi TV3 hoàn thành JWT auth, chỉ cần gắn middleware `authenticateStaff` lên trước để gán `req.staffUser`.
4. **Backend không cần chờ `schema.prisma`:** Mỗi module tự định nghĩa `Repository` interface + bản `InMemory...Repository` để chạy API và viết test độc lập ngay. Khi TV2 hoàn thiện migration PostgreSQL, chỉ cần bổ sung `Prisma...Repository` implement đúng interface đó.
5. **Frontend không cần chờ toàn bộ Backend:**
   - TV4 nối thật ngay với API `service` và Socket.IO đã chạy sẵn qua `npm run dev` (không cần Docker), chỉ mock tạm endpoint `POST /api/invoices` theo DTO trong `@cafe/contracts`.
   - TV3 tự chủ full-stack cho `auth`, `catalog`, `admin`; chỉ mock tạm 2 endpoint `reports` của TV2 theo DTO đã chốt.

### Bản đồ sở hữu thư mục & nhánh Git

| Thành viên | Nhánh Git đề xuất | Phạm vi sở hữu độc quyền |
| --- | --- | --- |
| **TV1 — Cao Xuân Dương (24120292)** | `feat/tv1-service-integration` | `apps/api/src/modules/service/`, `apps/api/src/realtime/`, `packages/contracts/src/service.ts` |
| **TV2 — Nguyễn Hồ Quang Tiến (24120463)** | `feat/tv2-db-billing-reports` | `apps/api/prisma/`, `apps/api/src/modules/billing/`, `apps/api/src/modules/reports/`, `packages/contracts/src/billing.ts`, `reports.ts` |
| **TV3 — Từ Quốc Nghĩa (24120389)** | `feat/tv3-auth-catalog-admin` | `apps/api/src/modules/auth/`, `apps/api/src/modules/catalog/`, `apps/web/src/areas/admin/`, `packages/contracts/src/auth.ts`, `catalog.ts` |
| **TV4 — Lê Hùng Thắng (24120137)** | `feat/tv4-customer-pos-kds` | `apps/web/src/areas/customer/`, `apps/web/src/areas/pos/`, `apps/web/src/areas/kds/`, `apps/web/src/lib/` |

---

## 2. Phân công chi tiết từng thành viên

### TV2 — Nguyễn Hồ Quang Tiến (`prisma`, `billing`, `reports`)
> **Ưu tiên mở khóa đầu tiên:** Chốt `schema.prisma`, migration và `seed.ts` để cả nhóm có thể chạy PostgreSQL thật.

#### 2.1. Hoàn thiện Prisma Schema, Migration & Seed (`apps/api/prisma/`)
- [x] Bổ sung đầy đủ bảng vào `apps/api/prisma/schema.prisma`:
  - `Category`, `MenuItem` (`categoryId`, `description`, `status`: `CON_MON` | `TAM_HET` | `NGUNG_BAN`)
  - `Table` (`code`, `area`, `qrCode` unique, `operationalStatus`, `status`)
  - `ServiceSession` (ràng buộc tối đa 1 lượt `OPEN` mỗi bàn), `SessionAccess` (`token` unique)
  - `Order`, `OrderItem` (chốt `unitPriceVnd`, `paidQuantity`, `status`, `unavailableReason`), `OrderItemAuditLog`
  - `Invoice`, `InvoiceAllocation` (phân bổ số lượng món trên từng hóa đơn con)
  - `StaffAccount`, `StaffSession`
- [x] Tạo migration (`npm run db:migrate`) và cập nhật `apps/api/prisma/seed.ts` gồm: 3 nhóm món, 6–8 món mẫu, 4–6 bàn kèm mã QR (`QR-B01`…), và 3 tài khoản mẫu (`MANAGER`, `SERVER`, `BARISTA`) có mật khẩu đã hash.

#### 2.2. Module `billing` (`apps/api/src/modules/billing/`)
- [x] Xây dựng `POST /api/invoices` (role `SERVER`) và `GET /api/orders/:orderId/invoices`.
- [x] Xử lý trong `prisma.$transaction`:
  - Kiểm tra `Idempotency-Key` chống thu trùng.
  - Kiểm tra đơn không còn món `UNAVAILABLE` chưa xử lý; các món phân bổ phải ở trạng thái `SERVED` và `quantity <= (item.quantity - item.paidQuantity)`.
  - Tạo `Invoice` + `InvoiceAllocation`, cập nhật `paidQuantity` theo đơn giá đã chốt (`unitPriceVnd`).
  - Nếu trả đủ toàn bộ món hợp lệ → chuyển `Order.status = 'PAID'`, đóng `ServiceSession` (`PAID_IN_FULL`), chuyển `Table.status = 'EMPTY'` và phát sự kiện `session:closed`. Nếu trả một phần → giữ lượt mở.
- [x] Viết test cho các ca: tách hóa đơn 1 phần, thu trùng cùng `Idempotency-Key`, chặn thu món chưa `SERVED`, đóng bàn khi trả đủ.

#### 2.3. Module `reports` (`apps/api/src/modules/reports/`)
- [x] Xây dựng `GET /api/reports/orders` (role `MANAGER`): lọc theo `from`, `to`, `tableId`, `status`.
- [x] Xây dựng `GET /api/reports/revenue` (role `MANAGER`): validate `from <= to`, tổng hợp theo giờ Việt Nam (`+07:00`) gồm tổng doanh thu đã thu (theo thời điểm thanh toán hóa đơn), số giao dịch thu tiền và số đơn hoàn tất (`PAID`).

---

### TV3 — Từ Quốc Nghĩa (`auth`, `catalog`, khu vực `admin`)
> Có thể code độc lập ngay bằng `InMemory` repository rồi cắm Prisma sau khi TV2 merge schema.

#### 3.1. Module `auth` (`apps/api/src/modules/auth/`)
- [x] Xây dựng `POST /api/auth/login` (hash mật khẩu bằng `bcrypt`/`scrypt`, chặn tài khoản bị khóa, lưu `StaffSession`, cấp JWT chứa `sessionId` và `role`).
- [x] Xây dựng `POST /api/auth/logout` (thu hồi `StaffSession`) và `GET /api/auth/me`.
- [x] Viết middleware `authenticateStaff`: verify JWT **và** kiểm tra `StaffSession` còn hiệu lực + tài khoản còn hoạt động, sau đó gán `req.staffUser = { id, role, sessionId }`.

#### 3.2. Hoàn thiện module `catalog` (`apps/api/src/modules/catalog/`)
- [x] Mở rộng `GET /api/menu` trả về đủ `category`, `description`, `status` (ẩn món `NGUNG_BAN`, hiển thị rõ `TAM_HET`).
- [x] Thêm CRUD quản trị (role `MANAGER`):
  - **Món & giá bán** (`/api/admin/menu-items`): thêm/sửa/đổi trạng thái/xóa; chặn xóa món đã có giao dịch; đổi giá không ảnh hưởng đơn cũ.
  - **Bàn & Mã QR** (`/api/admin/tables`): thêm/sửa/ngừng dùng; chặn ngừng dùng bàn đang có lượt `OPEN`.
  - **Tài khoản nhân viên** (`/api/admin/accounts`): tạo tài khoản, đổi vai trò, khóa/mở khóa (khóa tài khoản phải thu hồi ngay mọi `StaffSession` đang hoạt động).

#### 3.3. Nối giao diện Admin & Đăng nhập thật (`apps/web/src/areas/admin/Admin.tsx`)
- [x] Thay toàn bộ dữ liệu hardcode (`INITIAL_DISHES`, `INITIAL_TABLES`, `INITIAL_ACCOUNTS`, `INITIAL_ORDERS`) bằng API thật.
- [x] Bổ sung form/modal thêm mới & chỉnh sửa cho Món ăn, Bàn, Tài khoản nhân viên.
- [x] Tích hợp `qrcode.react` để hiển thị & tải ảnh mã QR cho từng bàn (trỏ tới `/menu?qr=<qrCode>`).
- [x] Nối tab **Tra cứu đơn hàng** và **Thống kê doanh thu** với API `reports` (dùng mock tạm theo DTO nếu TV2 chưa merge).
- [x] Phối hợp TV4 bổ sung route guard trong `apps/web/src/App.tsx` (yêu cầu đăng nhập đúng vai trò khi vào `/pos`, `/kds`, `/admin`).

---

### TV1 — Cao Xuân Dương (`service`, Socket.IO, `contracts`, tích hợp)
> Phụ trách khung hợp đồng chung, chuyển `service` sang PostgreSQL thật và ghép các module.

#### 1.1. Tách hợp đồng chung & chuẩn hóa API
- [x] Tách `packages/contracts/src/` theo từng module (`service.ts`, `billing.ts`, `reports.ts`, `auth.ts`, `catalog.ts`) và bổ sung đủ DTO còn thiếu.
- [x] Bổ sung validation request body (ví dụ Zod), cấu hình CORS/Helmet cho Express.

#### 1.2. Chuyển `service` sang PostgreSQL (`PrismaServiceRepository`)
- [x] Implement `PrismaServiceRepository implements ServiceRepository` trong `apps/api/src/modules/service/` sử dụng `prisma.$transaction(...)`.
- [x] Cập nhật `apps/api/src/server.ts`: dùng `PrismaServiceRepository` khi có `DATABASE_URL`, mount router của `auth`, `billing`, `reports` và gắn `authenticateStaff`.

#### 1.3. Nâng cấp xác thực Socket.IO & Kiểm thử tích hợp
- [x] Cập nhật `apps/api/src/realtime/socket.ts`: verify JWT thật từ `socket.handshake.auth.token` (kiểm tra phiên còn hiệu lực) và tắt `ALLOW_DEV_STAFF_HEADERS` ở môi trường production.
- [x] Kiểm thử tích hợp luồng chính với PostgreSQL + Redis thật.

---

### TV4 — Lê Hùng Thắng (Frontend `customer`, `pos`, `kds` + API/Socket client)
> Có thể làm ngay với API `service` & Socket.IO có sẵn qua `npm run dev`, không cần chờ TV2/TV3.

#### 4.1. Xây dựng API client & Socket client thật (thay thế `apps/web/src/lib/demo.ts`)
- [x] Tách `lib/api.ts`: tự động gửi `Authorization: Bearer <token>`, `x-session-token`, `x-pending-token`, và `Idempotency-Key`; parse `ApiError` trả về từ server.
- [x] Tách `lib/socket.ts`: kết nối Socket.IO và **bắt buộc emit `room:join`** đúng payload (`pos`, `kds`, `session`, `pending`), tự join lại và tải lại dữ liệu khi reconnect.

#### 4.2. Khu vực Khách hàng (`apps/web/src/areas/customer/Menu.tsx`)
- [x] Đọc mã QR từ URL (`/menu?qr=QR-B01`), gọi `GET /api/tables/:qrCode/access` để lấy bàn, trạng thái lượt và đơn hiện tại.
- [x] Lưu `pendingRequestId` + `pendingToken` khi gửi yêu cầu đầu tiên và join `room:pending:<id>`; khi nhận `order:confirmed` thì lưu `sessionToken` và chuyển sang `room:session:<id>`.
- [x] Lắng nghe realtime `item:updated`, `order:updated`, `session:closed`.
- [x] Bổ sung UI xử lý khi món bị `UNAVAILABLE` (hiển thị lý do + nút xác nhận hủy món hoặc đặt món thay thế) và hiển thị rõ lỗi `PRICE_CHANGED`, `REQUEST_EXPIRED`, `TABLE_INACTIVE`.

#### 4.3. Khu vực Phục vụ POS (`POS.tsx`) & Pha chế KDS (`KDS.tsx`)
- [x] **POS:** Tải dữ liệu thật từ `GET /api/service/pos/overview`, join `room:pos`; nối duyệt yêu cầu, xác nhận giao món, nút **Đóng lượt rỗng** (`POST /api/sessions/:sessionId/close-empty`), và thanh toán/tách hóa đơn (`POST /api/invoices` — mock tạm bằng cờ môi trường nếu TV2 chưa merge). Chỉ báo thành công sau khi API trả `2xx`.
- [x] **KDS:** Tải dữ liệu thật từ `GET /api/service/kds/queue`, join `room:kds`; nối `PATCH /api/order-items/:itemId/status` và `POST /api/order-items/:itemId/unavailable`.

---

## 3. Lộ trình ghép & Tiêu chí nghiệm thu

### Quy trình trước khi mở PR về `main`
Mỗi thành viên chạy kiểm tra cục bộ trước khi đẩy PR:
```powershell
npm run db:generate
npm run typecheck
npm run build
npm test -w @cafe/api
```

### Thứ tự ghép (Integration Milestones)
1. **Mốc 1:** TV2 merge Prisma schema + seed; TV1 merge tách `packages/contracts`.
2. **Mốc 2:** TV3 merge `auth` + `catalog`; TV2 merge `billing` + `reports`; TV1 merge `PrismaServiceRepository` + gắn router vào `server.ts`.
3. **Mốc 3:** TV4 merge `customer`, `pos`, `kds` (bỏ `demo.ts`); TV3 merge `admin` + route guard; TV1 nối JWT vào Socket.IO.
4. **Mốc 4 (Nghiệm thu xuyên suốt cả nhóm):**
   - Quét QR bàn → đặt 2 ly → thấy trạng thái chờ duyệt (chưa xuất hiện ở KDS).
   - Phục vụ đăng nhập POS → duyệt yêu cầu → KDS nhận món realtime.
   - Pha chế cập nhật `PREPARING` → `READY` (và thử 1 món báo `UNAVAILABLE` kèm lý do để khách xử lý).
   - Phục vụ xác nhận `SERVED` → tách hóa đơn thu riêng 1 ly (kiểm tra lượt vẫn mở) → thu nốt ly còn lại (kiểm tra đơn `PAID`, bàn về `EMPTY`, khách lượt cũ không xem được lượt mới).
   - Quản lý đăng nhập Admin → kiểm tra tra cứu đơn hàng và thống kê doanh thu khớp số tiền đã thu.
