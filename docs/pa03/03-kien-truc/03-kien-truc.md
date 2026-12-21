# 3. Thiết kế kiến trúc

> **Phụ trách:** TV1 — Cao Xuân Dương (24120292)  
> **Căn cứ tham chiếu:** *Project Proposal — Hệ thống quản lý quán cà phê (Nhóm 18)* (Mục 2, Mục 3.1.1, Mục 3.1.2), [Phan-cong-PA03.md](https://github.com/XuanDuong1905/Cafe/blob/8d725d1d8aa7c7ac19a715c8f1a942e199faa246/docs/pa03/tham-chieu/Phan-cong-PA03.md) và [02-mo-hinh-quan-niem.md](../02-mo-hinh-quan-niem/02-mo-hinh-quan-niem.md).  
> **Nguồn & ảnh sơ đồ đính kèm (`so-do/`):**  
> - Cây phân rã dọc: [cay-phan-ra-doc.mmd](so-do/cay-phan-ra-doc.mmd) · [SVG](so-do/cay-phan-ra-doc.svg) · [PNG](so-do/cay-phan-ra-doc.png)  
> - Kiến trúc 3 lớp: [kien-truc-3-lop.mmd](so-do/kien-truc-3-lop.mmd) · [SVG](so-do/kien-truc-3-lop.svg) · [PNG](so-do/kien-truc-3-lop.png)  
> - Luồng duyệt yêu cầu đầu: [luong-duyet-yeu-cau-dau.mmd](so-do/luong-duyet-yeu-cau-dau.mmd) · [SVG](so-do/luong-duyet-yeu-cau-dau.svg) · [PNG](so-do/luong-duyet-yeu-cau-dau.png)

---

## 3.1. Tổng quan kiến trúc và phạm vi triển khai bản đầu

Hệ thống quản lý quán cà phê được thiết kế theo mô hình **Kiến trúc 3 lớp (3-Tier Layered Architecture)** kết hợp **Hướng sự kiện thời gian thực (Event-Driven qua Socket.IO)**, gồm một ứng dụng web responsive duy nhất chia 4 khu vực vai trò (`customer`, `pos`, `kds`, `admin`) giao tiếp với một máy chủ backend chia mô-đun (`auth`, `catalog`, `service`, `billing`, `reports`) cùng hai kho lưu trữ tách bạch vai trò là **PostgreSQL** (dữ liệu chính thức ACID) và **Redis** (bộ đệm yêu cầu chờ duyệt có TTL, chống trùng `Idempotency-Key`, và khóa đồng bộ khi duyệt đơn).

### Lựa chọn công nghệ thống nhất từ Proposal

| Tầng | Công nghệ | Vai trò trong hệ thống |
| --- | --- | --- |
| **Presentation Tier** | React + TypeScript + Tailwind CSS (`apps/web/`) | Một ứng dụng web responsive cho Khách hàng (`/menu`), Phục vụ (`/pos`), Pha chế (`/kds`) và Quản lý (`/admin`). Dùng `fetch` gọi REST và `socket.io-client` nhận cập nhật thời gian thực. |
| **Application Tier** | Node.js + Express + TypeScript + Socket.IO (`apps/api/`) | API REST thực hiện toàn bộ nghiệp vụ, kiểm tra phân quyền (`QD-02`) và ràng buộc trạng thái; Socket.IO Gateway đẩy thông báo thay đổi **sau khi commit DB**, client tự tải lại trạng thái qua REST khi reconnect. |
| **Shared Contracts** | TypeScript workspace (`packages/contracts/`) | Chia sẻ kiểu dữ liệu DTO, mã trạng thái, mã lỗi chuẩn (`ApiErrorCode`) và hợp đồng sự kiện Socket.IO giữa frontend và backend. |
| **Data Tier** | PostgreSQL + Prisma; Redis + ioredis | PostgreSQL lưu dữ liệu chính thức (`Bàn`, `Lượt phục vụ`, `Đơn hàng`, `Dòng món`, `Hóa đơn`, `Giao dịch thanh toán`, `Tài khoản`, `Thực đơn`). Redis giữ yêu cầu `PENDING` có TTL, bản ghi idempotency và khóa phân tán chống duyệt trùng. |

### Giản lược bản đầu được phản ánh đồng nhất trong kiến trúc
- Không triển khai topping/modifier có cấu trúc (khách dùng ghi chú tự do trên dòng món).
- Không triển khai chuyển bàn, mua mang đi, giao hàng, nhiều chi nhánh, quản lý kho, khuyến mãi/phụ phí, cổng thanh toán tự động, VietQR động, hóa đơn điện tử hay in phiếu.
- Thanh toán tiền mặt hoặc chuyển khoản do nhân viên phục vụ tự kiểm tra và xác nhận thủ công trên POS.

---

## 3.2. Cây phân rã dọc (Vertical Decomposition Tree)

Hệ thống được phân rã theo chiều dọc thành **4 phân hệ nghiệp vụ** bao phủ toàn bộ 15 chức năng từ `CN-01` đến `CN-15`:

```mermaid
flowchart TD
    ROOT["Hệ thống Quản lý Quán Cà phê<br/>(O2O — Tại bàn qua mã QR)"]

    S1["1. Phân hệ Đặt món tại bàn<br/>(Customer & Table Service)"]
    S2["2. Phân hệ Pha chế & Giao món<br/>(KDS & Service Delivery)"]
    S3["3. Phân hệ Thanh toán & Đóng lượt<br/>(POS Billing & Session Closure)"]
    S4["4. Phân hệ Quản trị & Báo cáo<br/>(Auth, Catalog & Analytics)"]

    ROOT --> S1
    ROOT --> S2
    ROOT --> S3
    ROOT --> S4

    S1 --> CN01["CN-01: Truy cập bàn & xem thực đơn qua QR"]
    S1 --> CN02["CN-02: Chọn món & gửi yêu cầu đặt món đầu"]
    S1 --> CN03["CN-03: Gọi thêm món trong lượt đang mở"]
    S1 --> CN04["CN-04: Xem đơn & theo dõi tiến độ món"]
    S1 --> CN05["CN-05: Điều chỉnh hoặc hủy món đã đặt"]

    S2 --> CN06["CN-06: Tiếp nhận & cập nhật tiến độ pha chế (KDS)"]
    S2 --> CN07["CN-07: Báo món không thể phục vụ kèm lý do"]
    S2 --> CN08["CN-08: Theo dõi món sẵn sàng & xác nhận giao nước"]

    S3 --> CN09["CN-09: Kiểm tra đơn, tách hóa đơn & ghi nhận thanh toán"]
    S3 --> CN12A["CN-12 (Phục vụ): Duyệt yêu cầu đầu mở lượt & đóng lượt"]

    S4 --> CN10["CN-10: Đăng nhập & đăng xuất theo vai trò"]
    S4 --> CN11["CN-11: Quản lý thực đơn, giá bán & tình trạng phục vụ"]
    S4 --> CN12B["CN-12 (Quản lý): Quản lý danh mục bàn & mã QR tĩnh"]
    S4 --> CN13["CN-13: Quản lý tài khoản & phân quyền nhân viên"]
    S4 --> CN14["CN-14: Tra cứu đơn hàng theo bộ lọc"]
    S4 --> CN15["CN-15: Thống kê doanh thu & số đơn hoàn tất"]
```

---

## 3.3. Sơ đồ kiến trúc ba lớp và phân chia trách nhiệm

```mermaid
flowchart TB
    subgraph PRESENTATION["TẦNG GIAO DIỆN (Presentation Tier — React + TypeScript + Tailwind CSS)"]
        direction LR
        UI_CUS["Customer Web<br/>(/menu)<br/>Quét QR, đặt món, theo dõi"]
        UI_POS["POS Web<br/>(/pos)<br/>Duyệt đơn, giao món, thu tiền"]
        UI_KDS["KDS Web<br/>(/kds)<br/>Hàng đợi pha chế, báo hết món"]
        UI_ADM["Admin Web<br/>(/admin)<br/>Thực đơn, bàn/QR, tài khoản, báo cáo"]
    end

    subgraph TRANSPORT["GIAO THỨC GIAO TIẾP"]
        direction LR
        REST["HTTP/HTTPS REST API (JSON)<br/>Headers: Authorization, x-session-token, Idempotency-Key"]
        WS["WebSocket / Socket.IO<br/>Rooms: room:pos, room:kds, room:session:&lt;id&gt;, room:pending:&lt;id&gt;"]
    end

    subgraph APPLICATION["TẦNG NGHIỆP VỤ (Application Tier — Node.js + Express + TypeScript + Socket.IO)"]
        direction TB
        MW["Middleware Xác thực, Phân quyền (QD-02) & Kiểm tra phiên"]
        subgraph MODULES["Các mô-đun nghiệp vụ (apps/api/src/modules/)"]
            direction LR
            M_AUTH["auth<br/>CN-10, CN-13"]
            M_CAT["catalog<br/>CN-01, CN-11, CN-12 (QR)"]
            M_SVC["service<br/>CN-01..CN-08, CN-12 (Lượt)"]
            M_BILL["billing<br/>CN-09, CN-12 (Đóng lượt thu tiền)"]
            M_REP["reports<br/>CN-14, CN-15"]
        end
        GW_WS["Socket.IO Realtime Gateway<br/>(apps/api/src/realtime/socket.ts)<br/>Phát sự kiện CHỈ SAU KHI DB commit"]
    end

    subgraph DATA["TẦNG DỮ LIỆU (Data Tier)"]
        direction LR
        PG[("PostgreSQL (Prisma ORM)<br/>Dữ liệu chính thức ACID:<br/>Tài khoản, Phiên, Thực đơn, Bàn,<br/>Lượt phục vụ, Đơn hàng, Dòng món,<br/>Nhật ký món, Hóa đơn, Thanh toán")]
        RD[("Redis (ioredis)<br/>Dữ liệu tạm & điều phối:<br/>Yêu cầu PENDING + TTL (900s),<br/>Khóa chống trùng Idempotency,<br/>Distributed Lock duyệt đơn")]
    end

    UI_CUS -->|REST| REST
    UI_POS -->|REST| REST
    UI_KDS -->|REST| REST
    UI_ADM -->|REST| REST

    UI_CUS <-->|Events| WS
    UI_POS <-->|Events| WS
    UI_KDS <-->|Events| WS

    REST --> MW
    MW --> M_AUTH
    MW --> M_CAT
    MW --> M_SVC
    MW --> M_BILL
    MW --> M_REP

    WS <--> GW_WS
    M_SVC -.->|Sau khi commit DB| GW_WS
    M_BILL -.->|Sau khi commit DB| GW_WS

    M_AUTH --> PG
    M_CAT --> PG
    M_SVC --> PG
    M_SVC --> RD
    M_BILL --> PG
    M_BILL --> RD
    M_REP --> PG
```

---

## 3.4. Bảng ánh xạ chức năng (`CN-01`–`CN-15`) với mô-đun, giao diện và dữ liệu

| Mã CN | Chức năng | Giao diện | Mô-đun backend | Kho dữ liệu & Ràng buộc chính |
| --- | --- | --- | --- | --- |
| `CN-01` | Truy cập bàn & xem thực đơn qua QR | Customer (`/menu`) | `catalog`, `service` | PostgreSQL (`Bàn`, `Món`, `Lượt phục vụ`, `Quyền tham gia lượt`); kiểm tra bàn `ACTIVE` (`TC-01`), không lộ đơn lượt khác (`TC-11`). |
| `CN-02` | Chọn món & gửi yêu cầu đặt món đầu | Customer (`/menu`) | `service` | Redis (`PENDING` + TTL `900s`, `Idempotency-Key`); kiểm tra món còn bán (`TC-03`), đối chiếu giá (`TC-04`); chỉ phát `order:pending` đến POS (`TC-02`). |
| `CN-03` | Gọi thêm món | Customer (`/menu`) | `service` | PostgreSQL (`Đơn hàng`, `Dòng món`); xác thực `x-session-token` thuộc lượt mở (`TC-11`), từ chối khi `PAYMENT_PENDING` (`TC-09`), dùng giá hiện hành (`QD-05`). |
| `CN-04` | Xem đơn & tiến độ món | Customer (`/menu`) | `service` + Socket.IO | PostgreSQL + phòng `room:session:<sessionId>` (yêu cầu `sessionToken` hợp lệ). |
| `CN-05` | Điều chỉnh hoặc hủy món đã đặt | Customer (`/menu`), POS (`/pos`) | `service` | Redis (hủy yêu cầu `PENDING` trước duyệt) hoặc PostgreSQL (`Dòng món`, `Nhật ký thay đổi dòng món`); chỉ cho phép khi `CONFIRMED` hoặc xác nhận hủy `UNAVAILABLE` (`TC-07`, `TC-08`). |
| `CN-06` | Tiếp nhận & cập nhật tiến độ pha chế | KDS (`/kds`) | `service` + Socket.IO | PostgreSQL (`Dòng món`); vai trò `BARISTA`; một chiều `CONFIRMED → PREPARING → READY` (`QD-06`, `TC-06`). |
| `CN-07` | Báo món không thể phục vụ | KDS (`/kds`) | `service` + Socket.IO | PostgreSQL (`Dòng món`, `Nhật ký`); vai trò `BARISTA`, bắt buộc có `reason` không rỗng (`QD-08`, `TC-08`). |
| `CN-08` | Theo dõi & xác nhận giao nước | POS (`/pos`) | `service` + Socket.IO | PostgreSQL (`Dòng món`); vai trò `SERVER` (`BARISTA` bị cấm — `TC-06`); chuyển nguyên tử `READY → SERVED` chống giao trùng (`TC-17`). |
| `CN-09` | Kiểm tra đơn, tách hóa đơn & ghi nhận thanh toán | POS (`/pos`) | `billing` + Socket.IO | PostgreSQL (`Hóa đơn`, `Mục phân bổ hóa đơn`, `Giao dịch thanh toán`); khóa đơn `PAYMENT_PENDING`, chỉ thu món `SERVED` (`QD-09`, `QD-10`, `TC-10`, `TC-18`). |
| `CN-10` | Đăng nhập & đăng xuất | Login / nội bộ | `auth` | PostgreSQL (`Tài khoản nội bộ`, `Phiên đăng nhập`); JWT + kiểm tra thu hồi phiên phía server (`QD-02`, `TC-13`). |
| `CN-11` | Quản lý thực đơn & giá bán | Admin (`/admin`) | `catalog` | PostgreSQL (`Nhóm món`, `Món`); vai trò `MANAGER`; đổi giá không sửa đơn giá đã chốt (`QD-03`, `QD-05`). |
| `CN-12` | Quản lý bàn, mã QR & lượt phục vụ | Admin (`/admin`), POS (`/pos`) | `catalog` (bàn/QR), `service` (duyệt mở lượt & đóng lượt rỗng/hủy), `billing` (đóng lượt có thu tiền) | PostgreSQL (`Bàn`, `Lượt phục vụ`) + Redis (lock chống duyệt trùng `TC-19`); tối đa 1 lượt mở/bàn (`QD-01`), đóng lượt rỗng theo `QD-10` (`TC-12`). |
| `CN-13` | Quản lý tài khoản & quyền nhân viên | Admin (`/admin`) | `auth` | PostgreSQL (`Tài khoản nội bộ`, `Vai trò`, `Phiên đăng nhập`); khóa tài khoản vô hiệu hóa ngay phiên cũ (`QD-02`, `TC-13`). |
| `CN-14` | Tra cứu đơn hàng | Admin (`/admin`) | `reports` | PostgreSQL (`Đơn hàng`, `Dòng món`, `Hóa đơn`); lọc theo ngày tạo, bàn, trạng thái (`QD-11`, `TC-15`). |
| `CN-15` | Thống kê doanh thu | Admin (`/admin`) | `reports` | PostgreSQL (`Giao dịch thanh toán`, `Đơn hàng`); doanh thu theo thời điểm xác nhận thu, số đơn hoàn tất theo thời điểm trả hết, giờ Việt Nam (`QD-11`, `TC-16`). |

---

## 3.5. Luồng xử lý chính — Gửi và duyệt yêu cầu đặt món đầu tiên

Luồng dưới đây minh họa cơ chế phối hợp giữa **Redis** (lưu tạm `PENDING`, chống gửi trùng `Idempotency-Key`, khóa phân tán chống duyệt trùng) và **PostgreSQL** (transaction mở lượt và tạo đơn chính thức), bảo đảm **chỉ phát sự kiện sang KDS và xóa bản tạm Redis sau khi commit PostgreSQL thành công** (`QD-12`, `TC-02`, `TC-19`).

```mermaid
sequenceDiagram
    autonumber
    actor Customer as Khách hàng (Customer Web)
    participant API as Service API (Express)
    participant Redis as Redis (Pending & Lock)
    participant PG as PostgreSQL (Transaction)
    participant WS as Socket.IO Gateway
    actor POS as Phục vụ (POS Web)
    actor KDS as Pha chế (KDS Web)

    Note over Customer,API: Giai đoạn 1 — Khách gửi yêu cầu đặt món đầu tiên (bàn chưa có lượt mở)
    Customer->>API: POST /api/orders (qrCode, items, expectedPriceVnd, Idempotency-Key)
    API->>Redis: GET cafe:idem:create-order:<key>
    alt Đã xử lý Idempotency-Key trước đó (TC-05)
        Redis-->>API: Trả kết quả đã lưu
        API-->>Customer: 202 Accepted (cùng requestId, không tạo trùng)
    else Yêu cầu mới
        API->>PG: Kiểm tra bàn ACTIVE, món còn phục vụ (QD-03) và đơn giá (QD-05)
        alt Món hết hoặc giá đã đổi (TC-03, TC-04)
            API-->>Customer: 409 MENU_ITEM_UNAVAILABLE hoặc PRICE_CHANGED
        else Hợp lệ
            API->>Redis: SET cafe:pending:req:<reqId> (PENDING, TTL=900s) + SADD index + lưu Idempotency
            API->>WS: emitOrderPending(request)
            WS-->>POS: order:pending (CHỈ gửi POS, chưa gửi KDS — TC-02)
            API-->>Customer: 202 Accepted (mode=PENDING, requestId, pendingToken)
        end
    end

    Note over POS,KDS: Giai đoạn 2 — Phục vụ kiểm tra khách thực và duyệt yêu cầu (TC-19)
    POS->>API: POST /api/orders/:reqId/approve (Role=SERVER, Idempotency-Key)
    API->>Redis: SET cafe:lock:approve:<reqId> NX PX 10000
    alt Đang bị nhân viên khác duyệt đồng thời (TC-19)
        API-->>POS: 409 REQUEST_ALREADY_PROCESSED
    else Giữ được khóa duyệt
        API->>Redis: GET cafe:pending:req:<reqId>
        alt Yêu cầu đã hết hạn TTL hoặc đã hủy (TC-19)
            API-->>POS: 410 REQUEST_EXPIRED
        else Còn hiệu lực
            API->>PG: Kiểm tra lại tình trạng phục vụ của các món (TC-03)
            API->>PG: BEGIN TRANSACTION
            API->>PG: Tạo ServiceSession (tối đa 1 lượt mở/bàn) + SessionAccess (sessionToken)
            API->>PG: Tạo Order (OPEN) + OrderItem (CONFIRMED, chốt unitPriceVnd từ bản tạm)
            alt COMMIT thất bại (TC-19, QD-12)
                PG-->>API: ROLLBACK / Error
                Note right of API: KHÔNG xóa bản tạm Redis, KHÔNG phát sự kiện xuống KDS
                API-->>POS: 500 INTERNAL_ERROR (có thể thử duyệt lại an toàn)
            else COMMIT thành công
                PG-->>API: COMMIT OK
                API->>Redis: DEL cafe:pending:req:<reqId> & SREM khỏi index bàn
                API->>Redis: Lưu Idempotency-Key kết quả duyệt
                API->>WS: emitOrderConfirmed(session, order)
                WS-->>KDS: order:confirmed (KDS bắt đầu nhận món)
                WS-->>POS: order:confirmed & order:updated
                WS-->>Customer: order:confirmed (đúng room:pending / room:session)
                API-->>POS: 200 OK (session, order, sessionToken)
            end
        end
        API->>Redis: Giải phóng khóa lock (Lua compare-and-del)
    end
```

### Xử lý các tình huống biên quan trọng
1. **Kiểm soát quyền theo vai trò và theo lượt (`QD-01`, `QD-02`, `TC-11`):**
   - Nhân viên nội bộ được xác thực qua middleware phía server (`req.staffUser = { id, role, sessionId }`). Phục vụ (`SERVER`) chỉ được duyệt yêu cầu, giao món (`READY → SERVED`), thu tiền và đóng lượt; Pha chế (`BARISTA`) chỉ được chuyển `CONFIRMED → PREPARING → READY` và báo `UNAVAILABLE`; Quản lý (`MANAGER`) không mặc nhiên thao tác thay vai trò khác.
   - Khách hàng không cần tài khoản nhưng sau khi lượt mở được cấp `sessionToken` gắn chặt với `ServiceSession`. Khi lượt cũ kết thúc, toàn bộ token của lượt cũ bị thu hồi; khách lượt A không thể xem đơn hay gọi thêm vào lượt B dù biết mã bàn/QR (`TC-11`).
   - Khi tham gia phòng Socket.IO (`room:join`), Gateway kiểm tra quyền tương ứng (`room:pos` yêu cầu `SERVER`, `room:kds` yêu cầu `BARISTA`, `room:session:<id>` yêu cầu `sessionToken` hợp lệ của đúng lượt đang mở).
2. **Nhận diện yêu cầu gửi lại (`QD-12`, `TC-05`, `TC-17`):**
   - Client gửi header `Idempotency-Key` cho các thao tác tạo yêu cầu (`POST /api/orders`), duyệt yêu cầu (`POST /api/orders/:orderId/approve`) và gọi thêm (`POST /api/orders/:orderId/items`). Server tra cứu khóa `cafe:idem:<scope>:<key>` trên Redis và trả lại cùng kết quả nếu yêu cầu trước đã thành công.
3. **Khôi phục khi ghi dữ liệu thất bại (`TC-19`):**
   - Nếu transaction PostgreSQL lỗi/rollback khi duyệt đơn, server **không xóa** `cafe:pending:req:<requestId>` trên Redis và **không phát** `order:confirmed` xuống KDS. Phục vụ nhận mã lỗi và có thể duyệt lại an toàn; khách cũng có thể kiểm tra lại trạng thái bằng mã yêu cầu.

---

## 3.6. Nhật ký giả định kỹ thuật & Điểm đối chiếu chéo với TV2, TV3, TV4

Các quy ước dưới đây đã được đồng bộ trong mã nguồn `packages/contracts/src/index.ts` và `apps/api/src/modules/service/` trên nhánh `feat/service-flow`, làm căn cứ đối chiếu khi ghép báo cáo PA03:

### 1. Đối chiếu với TV2 (Mục 4 — Thiết kế dữ liệu PostgreSQL & Redis)
- **Quy ước khóa Redis (đề xuất từ TV1, cần chốt chung với Mục 4.2):**
  - `cafe:pending:req:<requestId>` (String JSON, TTL mặc định `900` giây = 15 phút).
  - `cafe:pending:table:<tableId>` và `cafe:pending:all` (Set lưu danh sách `requestId` để POS tra cứu nhanh).
  - `cafe:idem:<scope>:<idempotencyKey>` (String JSON kết quả trả về, TTL mặc định `3600` giây).
  - `cafe:lock:approve:<requestId>` và `cafe:lock:table:<tableId>` (String token với `SET NX PX 10000`, giải phóng bằng Lua compare-and-del).
- **Danh sách bảng/cột mà mô-đun `service` cần TV2 hợp nhất vào Prisma schema:**
  - `Table` (`id`, `code`, `name`, `qrCode` UNIQUE, `operationalStatus`, `status`).
  - `ServiceSession` (`id`, `tableId`, `status`, `openedByStaffId`, `openedAt`, `closedByStaffId`, `closedAt`, `closeReason` — ràng buộc partial unique index cho tối đa 1 lượt `OPEN` mỗi bàn).
  - `SessionAccess` (`id`, `sessionId`, `token` UNIQUE, `revokedAt`).
  - `Order` (`id`, `sessionId` UNIQUE, `tableId`, `status`, `createdAt`, `updatedAt`).
  - `OrderItem` (`id`, `orderId`, `menuItemId`, `name`, `quantity`, `paidQuantity`, `unitPriceVnd` đã chốt, `note`, `status`, `unavailableReason`, `createdAt`, `updatedAt`).
  - `OrderItemAuditLog` (`id`, `orderItemId`, `actorType`, `actorId`, `action`, `reason`, `previousQuantity`, `newQuantity`, `previousNote`, `newNote`, `createdAt`).

### 2. Đối chiếu với TV3 (Mục 2 — Mô hình quan niệm & Auth/Catalog)
- Ánh xạ tên thực thể từ `02-mo-hinh-quan-niem.md` sang DTO/Repository: `Bàn` ↔ `Table`, `Lượt phục vụ` ↔ `ServiceSession`, `Quyền tham gia lượt` ↔ `SessionAccess`, `Yêu cầu đặt món chờ duyệt` ↔ `PendingOrderRequest` (Redis), `Đơn hàng` ↔ `Order`, `Dòng món` ↔ `OrderItem`, `Nhật ký thay đổi dòng món` ↔ `OrderItemAuditLog`.
- Hook middleware `attachStaffContext` trong `apps/api/src/modules/service/auth.ts` đọc sẵn `req.staffUser = { id, role, sessionId }` để cắm trực tiếp middleware JWT/phiên của TV3 mà không cần sửa logic mô-đun `service`.

### 3. Đối chiếu với TV4 (Phụ lục giao diện & Tích hợp `/menu`, `/pos`, `/kds`)
- Giữ nguyên bộ endpoint đã đề xuất trong `docs/pa03/phu-luc-giao-dien.md` và bổ sung các endpoint đọc/đóng lượt cần thiết:
  - `GET /api/tables/:qrCode/access` (kiểm tra QR & quyền truy cập lượt)
  - `POST /api/orders`, `GET /api/orders/:orderId`, `POST /api/orders/:orderId/cancel`, `POST /api/orders/:orderId/approve`, `POST /api/orders/:orderId/items`, `PATCH /api/orders/:orderId/items/:itemId`
  - `PATCH /api/order-items/:itemId/status`, `POST /api/order-items/:itemId/unavailable`, `POST /api/order-items/:itemId/served`
  - `POST /api/sessions/:sessionId/close-empty`, `GET /api/service/pos/overview`, `GET /api/service/kds/queue`
- Bổ sung các header chuẩn khi tích hợp thật: `x-session-token` (phiên lượt khách), `x-pending-token` (quyền hủy/theo dõi yêu cầu tạm), `Idempotency-Key` (chống gửi trùng).
- Sự kiện Socket.IO chuẩn hóa: `health:ready`, `order:pending`, `order:confirmed`, `order:updated`, `item:updated`, `session:closed`.
