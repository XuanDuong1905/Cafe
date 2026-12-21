# 4. Thiết kế dữ liệu

**Phụ trách:** Nguyễn Hồ Quang Tiến — 24120463
**Căn cứ:** [Proposal](https://github.com/XuanDuong1905/Cafe/blob/8d725d1d8aa7c7ac19a715c8f1a942e199faa246/docs/pa03/tham-chieu/project-proposal.md) (CN, QD, TC), [Phân công PA03](https://github.com/XuanDuong1905/Cafe/blob/8d725d1d8aa7c7ac19a715c8f1a942e199faa246/docs/pa03/tham-chieu/Phan-cong-PA03.md), [Kế hoạch triển khai PA03](https://github.com/XuanDuong1905/Cafe/blob/8d725d1d8aa7c7ac19a715c8f1a942e199faa246/docs/pa03/tham-chieu/Ke-hoach-trien-khai-PA03.md)
**Trạng thái:** Bản bàn giao của TV2, chờ rà soát chéo với TV1, TV3, TV4 trước khi ghép.

---

## 4.1. Sơ đồ dữ liệu

### 4.1.1. Hệ thống lưu trữ

| Dữ liệu | Nơi lưu | Lý do |
| --- | --- | --- |
| Tài khoản, bàn, thực đơn, lượt, đơn, dòng món, nhật ký thay đổi, hóa đơn, khoản thu | PostgreSQL | Dữ liệu có cấu trúc, nhiều quan hệ, cần transaction, khóa ngoại và ràng buộc duy nhất để chống trùng và chống sai số tiền (QD-09, QD-12). Chỉ backend truy cập CSDL. |
| Yêu cầu đặt món đầu đang chờ duyệt (PENDING), khóa duyệt, bản sao kết quả, cache thực đơn, bộ đếm giới hạn tần suất | Redis | Dữ liệu tạm, có TTL. Yêu cầu chưa duyệt không phải đơn chính thức nên không ghi vào PostgreSQL; yêu cầu giả hoặc bị bỏ không làm đầy CSDL (QD-01, QD-04). |

Giỏ hàng khách đang chọn nhưng chưa gửi nằm ở trình duyệt và không thuộc thiết kế dữ liệu này.

### 4.1.2. Sơ đồ PostgreSQL

![Sơ đồ dữ liệu PostgreSQL](so-do/erd-postgresql.png)

Nguồn: [erd-postgresql.svg](so-do/erd-postgresql.svg), [erd-postgresql.mmd](so-do/erd-postgresql.mmd). Cả hai được sinh từ [schema_data.py](so-do/schema_data.py) bằng [generate_diagrams.py](so-do/generate_diagrams.py), cùng nguồn với từ điển dữ liệu ở Mục 4.2.1.

### 4.1.3. Ranh giới Redis và PostgreSQL

![Ranh giới Redis và PostgreSQL](so-do/redis-postgresql-boundary.png)

Nguồn: [redis-postgresql-boundary.svg](so-do/redis-postgresql-boundary.svg).

### 4.1.4. Ánh xạ thực thể nghiệp vụ sang nơi lưu

Bảng này để TV3 đối chiếu với EER khi ghép báo cáo.

| Thực thể nghiệp vụ | Nơi lưu | Ghi chú |
| --- | --- | --- |
| Bàn | `tables` | QR xác định bàn qua `qr_token`. |
| Lượt phục vụ | `table_sessions` | Mỗi bàn tối đa một lượt `OPEN`. |
| Quyền truy cập của khách theo lượt | `session_tokens` | Một lượt có nhiều token, mỗi trình duyệt khách một token. |
| Yêu cầu đặt món chờ duyệt | Redis `pending_req:{request_id}` | Chỉ tồn tại trước khi duyệt. |
| Đơn hàng | `orders` | Một lượt có 0 hoặc 1 đơn. |
| Lần ghi nhận món vào đơn | `order_batches` | Yêu cầu đầu sau duyệt hoặc một lần gọi thêm. |
| Dòng món | `order_items` | Giữ đơn giá đã chốt và tiến độ. |
| Dấu vết sửa, hủy, không thể phục vụ | `order_item_logs` | Chỉ ghi thêm. |
| Món, Nhóm món | `dishes`, `categories` | |
| Tài khoản, Vai trò | `users`, `roles` | Mỗi tài khoản một vai trò (QD-02). |
| Hóa đơn, Mục thanh toán, Khoản thu | `invoices`, `invoice_items`, `payments` | Mục thanh toán gắn số lượng của dòng món với hóa đơn. |

---

## 4.2. Đặc tả dữ liệu

### 4.2.1. Từ điển dữ liệu PostgreSQL

Quy ước chung:

- Khóa chính là `BIGINT GENERATED ALWAYS AS IDENTITY` (`SMALLINT` cho `roles`). Mã đưa ra ngoài hệ thống (`qr_token`, `token_hash`, `request_id`, `idempotency_key`) là chuỗi ngẫu nhiên, không dùng số tuần tự.
- Tiền là VND, kiểu `INTEGER`. Không dùng số thực.
- Thời điểm là `TIMESTAMPTZ`. Thống kê và tra cứu theo ngày quy đổi sang `Asia/Ho_Chi_Minh` (QD-11).
- Trạng thái là `VARCHAR` kèm `CHECK`. Mọi khóa ngoại là `ON DELETE RESTRICT`; không xóa cứng dữ liệu đã có giao dịch (QD-02, QD-03, QD-07).
- Cột không ghi NULL là `NOT NULL`.
- Các giá trị trạng thái `PENDING_ACTION`, `CANCELLED` của dòng món và các mã vai trò là mã đề xuất. PA02 chỉ quy định nhãn nghiệp vụ, chưa chốt mã kỹ thuật.

<!-- DICT:START -->
#### 4.2.1.1. `roles` — Vai trò

Danh mục vai trò nhân viên (QD-02). Phục vụ bao gồm cả công việc thu ngân. Mã vai trò thống nhất với `StaffRole` trong `packages/contracts` (`MANAGER`, `SERVER`, `BARISTA`).

| Cột | Ý nghĩa | Kiểu dữ liệu | Giá trị hợp lệ | NULL | Mặc định | Khóa/ràng buộc |
| --- | --- | --- | --- | --- | --- | --- |
| `role_id` | Mã vai trò | `SMALLINT` | Số nguyên dương | Không | `GENERATED ALWAYS AS IDENTITY` | PK |
| `role_code` | Mã vai trò kỹ thuật | `VARCHAR(20)` | MANAGER, SERVER, BARISTA | Không | — | UNIQUE; CHECK (role_code IN ('MANAGER','SERVER','BARISTA')) |
| `role_name` | Tên hiển thị (Pha chế, Phục vụ, Quản lý) | `VARCHAR(100)` | Khác rỗng | Không | — | CHECK (length(trim(role_name)) > 0) |

#### 4.2.1.2. `users` — Tài khoản nhân viên và quản lý

Tài khoản đăng nhập của pha chế, phục vụ, quản lý (CN-10, CN-13). Khách đặt món qua QR không có bản ghi ở đây.

| Cột | Ý nghĩa | Kiểu dữ liệu | Giá trị hợp lệ | NULL | Mặc định | Khóa/ràng buộc |
| --- | --- | --- | --- | --- | --- | --- |
| `user_id` | Mã tài khoản | `BIGINT` | Số nguyên dương | Không | `GENERATED ALWAYS AS IDENTITY` | PK |
| `username` | Tên đăng nhập | `VARCHAR(50)` | Từ 3 ký tự, không phân biệt hoa thường | Không | — | CHECK (length(trim(username)) >= 3); duy nhất theo lower(username), xem 4.2.1.15 |
| `password_hash` | Mật khẩu đã băm (Argon2id hoặc bcrypt) | `VARCHAR(255)` | Chuỗi băm | Không | — | — |
| `full_name` | Họ tên nhân viên | `VARCHAR(100)` | Khác rỗng | Không | — | CHECK (length(trim(full_name)) > 0) |
| `role_id` | Vai trò duy nhất của tài khoản | `SMALLINT` | Có trong roles | Không | — | FK → roles(role_id) |
| `is_active` | FALSE là tài khoản bị khóa | `BOOLEAN` | TRUE, FALSE | Không | `TRUE` | — |
| `token_version` | Tăng khi đăng xuất hoặc khóa để vô hiệu phiên cũ (TC-13) | `INTEGER` | ≥ 1 | Không | `1` | CHECK (token_version >= 1) |
| `created_at` | Thời điểm tạo | `TIMESTAMPTZ` | Thời điểm hợp lệ | Không | `now()` | — |
| `updated_at` | Thời điểm cập nhật gần nhất | `TIMESTAMPTZ` | Thời điểm hợp lệ | Không | `now()` | — |

#### 4.2.1.3. `tables` — Bàn và mã QR

Danh mục bàn. Trạng thái Trống/Đang phục vụ không lưu ở đây mà suy ra từ lượt đang mở trong table_sessions (CN-12, QD-01).

| Cột | Ý nghĩa | Kiểu dữ liệu | Giá trị hợp lệ | NULL | Mặc định | Khóa/ràng buộc |
| --- | --- | --- | --- | --- | --- | --- |
| `table_id` | Mã bàn | `BIGINT` | Số nguyên dương | Không | `GENERATED ALWAYS AS IDENTITY` | PK |
| `area` | Khu vực | `VARCHAR(80)` | Khác rỗng | Không | `'Mặc định'` | CHECK (length(trim(area)) > 0) |
| `table_name` | Tên hoặc số bàn | `VARCHAR(50)` | Khác rỗng | Không | — | CHECK (length(trim(table_name)) > 0) |
| `qr_token` | Mã ngẫu nhiên trong URL của QR. Chỉ xác định bàn, không cấp quyền xem đơn | `VARCHAR(64)` | Chuỗi ngẫu nhiên | Không | — | UNIQUE |
| `is_active` | FALSE là bàn ngừng sử dụng | `BOOLEAN` | TRUE, FALSE | Không | `TRUE` | Không được đặt FALSE khi bàn còn lượt OPEN (kiểm tra trong transaction) |
| `created_at` | Thời điểm tạo | `TIMESTAMPTZ` | Thời điểm hợp lệ | Không | `now()` | — |
| `updated_at` | Thời điểm cập nhật gần nhất | `TIMESTAMPTZ` | Thời điểm hợp lệ | Không | `now()` | — |

- UNIQUE (area, table_name): tên bàn không trùng trong cùng khu vực.

#### 4.2.1.4. `table_sessions` — Lượt phục vụ

Một lần đón và phục vụ khách tại một bàn (QD-01). Chỉ được tạo khi phục vụ duyệt yêu cầu đầu.

| Cột | Ý nghĩa | Kiểu dữ liệu | Giá trị hợp lệ | NULL | Mặc định | Khóa/ràng buộc |
| --- | --- | --- | --- | --- | --- | --- |
| `session_id` | Mã lượt phục vụ | `BIGINT` | Số nguyên dương | Không | `GENERATED ALWAYS AS IDENTITY` | PK |
| `table_id` | Bàn diễn ra lượt | `BIGINT` | Có trong tables | Không | — | FK → tables(table_id) |
| `status` | Trạng thái lượt | `VARCHAR(10)` | OPEN, CLOSED | Không | `'OPEN'` | CHECK (status IN ('OPEN','CLOSED')) |
| `opened_by` | Phục vụ duyệt mở lượt | `BIGINT` | Có trong users | Không | — | FK → users(user_id) |
| `opened_at` | Thời điểm mở lượt | `TIMESTAMPTZ` | Thời điểm hợp lệ | Không | `now()` | — |
| `closed_by` | Phục vụ kết thúc lượt | `BIGINT` | Có trong users | Có | `NULL` | FK → users(user_id) |
| `closed_at` | Thời điểm kết thúc lượt | `TIMESTAMPTZ` | ≥ opened_at | Có | `NULL` | Xem CHECK ở dưới |
| `close_reason` | PAID: đã trả đủ. NO_CHARGE: lượt rỗng hoặc toàn món hủy (QD-10) | `VARCHAR(10)` | PAID, NO_CHARGE | Có | `NULL` | Xem CHECK ở dưới |

- CHECK ((status = 'OPEN' AND closed_at IS NULL AND closed_by IS NULL AND close_reason IS NULL) OR (status = 'CLOSED' AND closed_at IS NOT NULL AND closed_by IS NOT NULL AND close_reason IN ('PAID','NO_CHARGE') AND closed_at >= opened_at))
- Mỗi bàn tối đa một lượt OPEN: partial unique index uq_open_session_per_table, xem 4.2.1.15.

#### 4.2.1.5. `session_tokens` — Token truy cập của khách theo lượt

Mỗi trình duyệt của khách trong một lượt có một token riêng. Token giải quyết việc nhiều khách cùng bàn và việc trang của lượt cũ không truy cập được lượt mới (TC-11). Cách cấp token cho khách vào sau là đề xuất, chưa chốt (Q-C01).

| Cột | Ý nghĩa | Kiểu dữ liệu | Giá trị hợp lệ | NULL | Mặc định | Khóa/ràng buộc |
| --- | --- | --- | --- | --- | --- | --- |
| `token_id` | Mã token | `BIGINT` | Số nguyên dương | Không | `GENERATED ALWAYS AS IDENTITY` | PK |
| `session_id` | Lượt mà token có quyền truy cập | `BIGINT` | Có trong table_sessions | Không | — | FK → table_sessions(session_id) |
| `token_hash` | SHA-256 (hex) của token. Token gốc chỉ nằm ở trình duyệt khách | `VARCHAR(64)` | Chuỗi hex 64 ký tự | Không | — | UNIQUE; CHECK (length(token_hash) = 64) |
| `issued_at` | Thời điểm cấp | `TIMESTAMPTZ` | Thời điểm hợp lệ | Không | `now()` | — |
| `revoked_at` | Thời điểm thu hồi. Khi lượt đóng, mọi token của lượt bị thu hồi | `TIMESTAMPTZ` | ≥ issued_at | Có | `NULL` | — |

- Token hợp lệ khi revoked_at IS NULL và lượt tương ứng còn OPEN.

#### 4.2.1.6. `categories` — Nhóm món

Nhóm món trên thực đơn (CN-11, QD-03).

| Cột | Ý nghĩa | Kiểu dữ liệu | Giá trị hợp lệ | NULL | Mặc định | Khóa/ràng buộc |
| --- | --- | --- | --- | --- | --- | --- |
| `category_id` | Mã nhóm món | `BIGINT` | Số nguyên dương | Không | `GENERATED ALWAYS AS IDENTITY` | PK |
| `name` | Tên nhóm | `VARCHAR(100)` | Khác rỗng | Không | — | UNIQUE; CHECK (length(trim(name)) > 0) |
| `display_order` | Thứ tự hiển thị | `INTEGER` | ≥ 0 | Không | `0` | CHECK (display_order >= 0) |
| `is_active` | Nhóm còn hiển thị hay không | `BOOLEAN` | TRUE, FALSE | Không | `TRUE` | — |

#### 4.2.1.7. `dishes` — Món trong thực đơn

Món, giá hiện hành và tình trạng phục vụ (CN-01, CN-11, QD-03). Món đã có giao dịch không bị xóa mà chuyển DISCONTINUED. Bản đầu không có bảng tùy chọn (size, topping); yêu cầu riêng của khách ghi ở order_items.note.

| Cột | Ý nghĩa | Kiểu dữ liệu | Giá trị hợp lệ | NULL | Mặc định | Khóa/ràng buộc |
| --- | --- | --- | --- | --- | --- | --- |
| `dish_id` | Mã món | `BIGINT` | Số nguyên dương | Không | `GENERATED ALWAYS AS IDENTITY` | PK |
| `category_id` | Nhóm của món | `BIGINT` | Có trong categories | Không | — | FK → categories(category_id) |
| `name` | Tên món | `VARCHAR(150)` | Khác rỗng | Không | — | CHECK (length(trim(name)) > 0); duy nhất theo lower(name) với món chưa DISCONTINUED, xem 4.2.1.15 |
| `description` | Mô tả món | `TEXT` | Chuỗi bất kỳ | Có | `NULL` | — |
| `price` | Đơn giá hiện hành (VND) | `INTEGER` | Số nguyên dương | Không | — | CHECK (price > 0) |
| `status` | Tình trạng phục vụ | `VARCHAR(15)` | AVAILABLE, OUT_OF_STOCK, DISCONTINUED | Không | `'AVAILABLE'` | CHECK (status IN ('AVAILABLE','OUT_OF_STOCK','DISCONTINUED')) |
| `created_at` | Thời điểm tạo | `TIMESTAMPTZ` | Thời điểm hợp lệ | Không | `now()` | — |
| `updated_at` | Thời điểm đổi giá hoặc tình trạng gần nhất | `TIMESTAMPTZ` | Thời điểm hợp lệ | Không | `now()` | — |

#### 4.2.1.8. `orders` — Đơn hàng

Đơn của một lượt, gồm cả món gọi thêm (QD-01, QD-10). Tạo cùng lượt trong transaction duyệt yêu cầu đầu. Lượt có thể kết thúc mà chưa có đơn, nên quan hệ lượt – đơn là 1 : 0..1.

| Cột | Ý nghĩa | Kiểu dữ liệu | Giá trị hợp lệ | NULL | Mặc định | Khóa/ràng buộc |
| --- | --- | --- | --- | --- | --- | --- |
| `order_id` | Mã đơn | `BIGINT` | Số nguyên dương | Không | `GENERATED ALWAYS AS IDENTITY` | PK |
| `session_id` | Lượt sở hữu đơn | `BIGINT` | Có trong table_sessions | Không | — | FK → table_sessions(session_id); UNIQUE |
| `order_code` | Mã đơn dùng để tra cứu (CN-14) | `VARCHAR(30)` | Khác rỗng | Không | — | UNIQUE |
| `status` | Trạng thái đơn | `VARCHAR(20)` | OPEN, PENDING_PAYMENT, PAID, CANCELLED | Không | `'OPEN'` | CHECK (status IN ('OPEN','PENDING_PAYMENT','PAID','CANCELLED')) |
| `version` | Số phiên bản để phát hiện cập nhật đồng thời (QD-12) | `INTEGER` | ≥ 1 | Không | `1` | CHECK (version >= 1) |
| `created_at` | Thời điểm tạo đơn (mốc tra cứu theo ngày tạo) | `TIMESTAMPTZ` | Thời điểm hợp lệ | Không | `now()` | — |
| `updated_at` | Thời điểm cập nhật gần nhất | `TIMESTAMPTZ` | Thời điểm hợp lệ | Không | `now()` | — |
| `closed_at` | Thời điểm đơn được trả hết hoặc bị hủy (mốc đếm đơn hoàn tất) | `TIMESTAMPTZ` | ≥ created_at | Có | `NULL` | CHECK ((status IN ('PAID','CANCELLED')) = (closed_at IS NOT NULL)) |

#### 4.2.1.9. `order_batches` — Lần ghi nhận món vào đơn

Mỗi lần món được ghi vào đơn: yêu cầu đầu sau khi duyệt hoặc một lần gọi thêm. Giữ khóa chống ghi trùng (QD-12, TC-05, TC-19).

| Cột | Ý nghĩa | Kiểu dữ liệu | Giá trị hợp lệ | NULL | Mặc định | Khóa/ràng buộc |
| --- | --- | --- | --- | --- | --- | --- |
| `batch_id` | Mã lần ghi nhận | `BIGINT` | Số nguyên dương | Không | `GENERATED ALWAYS AS IDENTITY` | PK |
| `order_id` | Đơn nhận món | `BIGINT` | Có trong orders | Không | — | FK → orders(order_id) |
| `source_type` | APPROVED_REQUEST: yêu cầu tạm đã được phục vụ duyệt. ADD_ON: gọi thêm trong lượt đang mở | `VARCHAR(20)` | APPROVED_REQUEST, ADD_ON | Không | — | CHECK (source_type IN ('APPROVED_REQUEST','ADD_ON')) |
| `idempotency_key` | Mã yêu cầu do client sinh (request_id). Gửi lại cùng mã không tạo bản ghi mới | `VARCHAR(100)` | Chuỗi khác rỗng | Không | — | UNIQUE |
| `approved_by` | Phục vụ duyệt. Chỉ có với APPROVED_REQUEST | `BIGINT` | Có trong users | Có | `NULL` | FK → users(user_id); xem CHECK ở dưới |
| `created_at` | Thời điểm ghi nhận chính thức (sau commit) | `TIMESTAMPTZ` | Thời điểm hợp lệ | Không | `now()` | — |

- CHECK ((source_type = 'APPROVED_REQUEST' AND approved_by IS NOT NULL) OR (source_type = 'ADD_ON' AND approved_by IS NULL))

#### 4.2.1.10. `order_items` — Dòng món

Dòng món chính thức của đơn. Lưu giá đã chốt và tiến độ riêng từng dòng (QD-05, QD-06, QD-08). Món gọi thêm khác giá tạo dòng mới. Trạng thái PENDING_ACTION (Chờ xử lý) và CANCELLED (Đã hủy) là mã đề xuất; CONFIRMED, PREPARING, READY, SERVED lấy từ proposal.

| Cột | Ý nghĩa | Kiểu dữ liệu | Giá trị hợp lệ | NULL | Mặc định | Khóa/ràng buộc |
| --- | --- | --- | --- | --- | --- | --- |
| `order_item_id` | Mã dòng món | `BIGINT` | Số nguyên dương | Không | `GENERATED ALWAYS AS IDENTITY` | PK |
| `order_id` | Đơn chứa dòng món | `BIGINT` | Có trong orders | Không | — | FK → orders(order_id) |
| `batch_id` | Lần ghi nhận tạo ra dòng | `BIGINT` | Có trong order_batches | Không | — | FK → order_batches(batch_id) |
| `dish_id` | Món trong thực đơn | `BIGINT` | Có trong dishes | Không | — | FK → dishes(dish_id) |
| `dish_name` | Tên món tại lúc đặt | `VARCHAR(150)` | Khác rỗng | Không | — | CHECK (length(trim(dish_name)) > 0) |
| `unit_price` | Đơn giá đã chốt (VND). Không đổi khi dishes.price đổi (QD-05) | `INTEGER` | Số nguyên dương | Không | — | CHECK (unit_price > 0) |
| `quantity` | Số lượng hiện hành | `INTEGER` | Số nguyên dương | Không | — | CHECK (quantity > 0) |
| `note` | Ghi chú của khách | `VARCHAR(300)` | Chuỗi bất kỳ | Có | `NULL` | — |
| `status` | Tiến độ dòng món (QD-06, QD-08) | `VARCHAR(15)` | CONFIRMED, PREPARING, READY, SERVED, PENDING_ACTION, CANCELLED | Không | `'CONFIRMED'` | CHECK (status IN ('CONFIRMED','PREPARING','READY','SERVED','PENDING_ACTION','CANCELLED')) |
| `unavailable_reason` | Lý do pha chế báo không thể phục vụ | `VARCHAR(255)` | Khác rỗng khi PENDING_ACTION | Có | `NULL` | CHECK (status <> 'PENDING_ACTION' OR length(trim(unavailable_reason)) > 0) |
| `started_by` | Pha chế bắt đầu pha | `BIGINT` | Có trong users | Có | `NULL` | FK → users(user_id) |
| `started_at` | Thời điểm bắt đầu pha (PREPARING) | `TIMESTAMPTZ` | Thời điểm hợp lệ | Có | `NULL` | — |
| `ready_at` | Thời điểm pha xong (READY) | `TIMESTAMPTZ` | ≥ started_at | Có | `NULL` | — |
| `served_by` | Phục vụ xác nhận đã giao | `BIGINT` | Có trong users | Có | `NULL` | FK → users(user_id) |
| `served_at` | Thời điểm giao (SERVED) | `TIMESTAMPTZ` | ≥ ready_at | Có | `NULL` | — |
| `version` | Số phiên bản để phát hiện cập nhật đồng thời (TC-07, TC-17) | `INTEGER` | ≥ 1 | Không | `1` | CHECK (version >= 1) |
| `created_at` | Thời điểm tạo | `TIMESTAMPTZ` | Thời điểm hợp lệ | Không | `now()` | — |
| `updated_at` | Thời điểm cập nhật gần nhất | `TIMESTAMPTZ` | Thời điểm hợp lệ | Không | `now()` | — |

- CHECK (status <> 'SERVED' OR (served_by IS NOT NULL AND served_at IS NOT NULL))
- CHECK ((started_at IS NULL OR ready_at IS NULL OR started_at <= ready_at) AND (ready_at IS NULL OR served_at IS NULL OR ready_at <= served_at))

#### 4.2.1.11. `order_item_logs` — Nhật ký sửa, hủy dòng món

Dấu vết thay đổi dòng món chính thức: người thực hiện, thời điểm, lý do (QD-07, QD-08, TC-07, TC-08). Chỉ ghi thêm.

| Cột | Ý nghĩa | Kiểu dữ liệu | Giá trị hợp lệ | NULL | Mặc định | Khóa/ràng buộc |
| --- | --- | --- | --- | --- | --- | --- |
| `log_id` | Mã bản ghi | `BIGINT` | Số nguyên dương | Không | `GENERATED ALWAYS AS IDENTITY` | PK |
| `order_item_id` | Dòng món bị tác động | `BIGINT` | Có trong order_items | Không | — | FK → order_items(order_item_id) |
| `action` | Loại thay đổi | `VARCHAR(20)` | UPDATE_QUANTITY, UPDATE_NOTE, CANCEL, MARK_UNAVAILABLE, CONFIRM_CANCEL | Không | — | CHECK (action IN ('UPDATE_QUANTITY','UPDATE_NOTE','CANCEL','MARK_UNAVAILABLE','CONFIRM_CANCEL')) |
| `old_quantity` | Số lượng trước khi đổi | `INTEGER` | Số nguyên dương | Có | `NULL` | CHECK (old_quantity > 0) |
| `new_quantity` | Số lượng sau khi đổi | `INTEGER` | Số nguyên dương | Có | `NULL` | CHECK (new_quantity > 0) |
| `old_note` | Ghi chú trước khi đổi | `VARCHAR(300)` | Chuỗi bất kỳ | Có | `NULL` | — |
| `new_note` | Ghi chú sau khi đổi | `VARCHAR(300)` | Chuỗi bất kỳ | Có | `NULL` | — |
| `reason` | Lý do hủy hoặc không thể phục vụ | `VARCHAR(255)` | Khác rỗng với CANCEL, MARK_UNAVAILABLE, CONFIRM_CANCEL | Có | `NULL` | CHECK (action IN ('UPDATE_QUANTITY','UPDATE_NOTE') OR length(trim(reason)) > 0) |
| `actor_type` | Người thực hiện là khách hay nhân viên | `VARCHAR(10)` | CUSTOMER, STAFF | Không | — | CHECK (actor_type IN ('CUSTOMER','STAFF')) |
| `actor_user_id` | Nhân viên thực hiện | `BIGINT` | Có trong users | Có | `NULL` | FK → users(user_id); xem CHECK ở dưới |
| `actor_token_id` | Token của khách thực hiện (cách định danh khách không đăng nhập, Q-C06) | `BIGINT` | Có trong session_tokens | Có | `NULL` | FK → session_tokens(token_id); xem CHECK ở dưới |
| `created_at` | Thời điểm thực hiện | `TIMESTAMPTZ` | Thời điểm hợp lệ | Không | `now()` | — |

- CHECK ((actor_type = 'STAFF' AND actor_user_id IS NOT NULL AND actor_token_id IS NULL) OR (actor_type = 'CUSTOMER' AND actor_token_id IS NOT NULL AND actor_user_id IS NULL))

#### 4.2.1.12. `invoices` — Hóa đơn

Hóa đơn toàn bộ hoặc hóa đơn riêng do phục vụ chốt trước khi thu (QD-09, QD-10). Hủy hóa đơn chờ đổi trạng thái sang VOID, không xóa.

| Cột | Ý nghĩa | Kiểu dữ liệu | Giá trị hợp lệ | NULL | Mặc định | Khóa/ràng buộc |
| --- | --- | --- | --- | --- | --- | --- |
| `invoice_id` | Mã hóa đơn | `BIGINT` | Số nguyên dương | Không | `GENERATED ALWAYS AS IDENTITY` | PK |
| `invoice_code` | Mã hóa đơn hiển thị | `VARCHAR(30)` | Khác rỗng | Không | — | UNIQUE |
| `order_id` | Đơn nguồn | `BIGINT` | Có trong orders | Không | — | FK → orders(order_id) |
| `invoice_type` | FULL: toàn bộ phần chưa trả. SPLIT: hóa đơn riêng theo món và số lượng | `VARCHAR(10)` | FULL, SPLIT | Không | — | CHECK (invoice_type IN ('FULL','SPLIT')) |
| `total_amount` | Tổng tiền (VND), bằng tổng line_amount của invoice_items | `INTEGER` | Số nguyên dương | Không | — | CHECK (total_amount > 0); bằng tổng line_amount được bảo đảm trong transaction |
| `status` | Trạng thái hóa đơn | `VARCHAR(10)` | WAITING (chờ thu), COLLECTED (đã thu), VOID (hủy trước thu) | Không | `'WAITING'` | CHECK (status IN ('WAITING','COLLECTED','VOID')) |
| `created_by` | Phục vụ chốt hóa đơn | `BIGINT` | Có trong users | Không | — | FK → users(user_id) |
| `created_at` | Thời điểm chốt | `TIMESTAMPTZ` | Thời điểm hợp lệ | Không | `now()` | — |
| `voided_by` | Phục vụ hủy hóa đơn chờ | `BIGINT` | Có trong users | Có | `NULL` | FK → users(user_id) |
| `voided_at` | Thời điểm hủy | `TIMESTAMPTZ` | ≥ created_at | Có | `NULL` | — |
| `void_reason` | Lý do hủy | `VARCHAR(255)` | Chuỗi bất kỳ | Có | `NULL` | — |

- CHECK ((status = 'VOID') = (voided_by IS NOT NULL AND voided_at IS NOT NULL))

#### 4.2.1.13. `invoice_items` — Mục thanh toán của hóa đơn

Số lượng của từng dòng món được tính vào hóa đơn. Cho phép trả riêng một phần số lượng của một dòng (QD-09, TC-18).

| Cột | Ý nghĩa | Kiểu dữ liệu | Giá trị hợp lệ | NULL | Mặc định | Khóa/ràng buộc |
| --- | --- | --- | --- | --- | --- | --- |
| `invoice_item_id` | Mã mục thanh toán | `BIGINT` | Số nguyên dương | Không | `GENERATED ALWAYS AS IDENTITY` | PK |
| `invoice_id` | Hóa đơn chứa mục | `BIGINT` | Có trong invoices | Không | — | FK → invoices(invoice_id) |
| `order_item_id` | Dòng món được tính tiền | `BIGINT` | Có trong order_items | Không | — | FK → order_items(order_item_id) |
| `quantity` | Số lượng tính vào hóa đơn này | `INTEGER` | Số nguyên dương | Không | — | CHECK (quantity > 0); không vượt phần chưa phân bổ của dòng, xem 4.2.3 |
| `unit_price` | Bản sao order_items.unit_price tại lúc chốt | `INTEGER` | Số nguyên dương | Không | — | CHECK (unit_price > 0) |
| `line_amount` | Thành tiền của mục | `INTEGER` | = quantity × unit_price | Không | — | CHECK (line_amount = quantity \* unit_price) |

- UNIQUE (invoice_id, order_item_id): mỗi dòng món xuất hiện tối đa một lần trong một hóa đơn.

#### 4.2.1.14. `payments` — Khoản thu

Khoản tiền phục vụ đã kiểm tra và xác nhận thu cho một hóa đơn (QD-10, QD-11, TC-10). Doanh thu tính theo paid_at.

| Cột | Ý nghĩa | Kiểu dữ liệu | Giá trị hợp lệ | NULL | Mặc định | Khóa/ràng buộc |
| --- | --- | --- | --- | --- | --- | --- |
| `payment_id` | Mã khoản thu | `BIGINT` | Số nguyên dương | Không | `GENERATED ALWAYS AS IDENTITY` | PK |
| `invoice_id` | Hóa đơn được thu | `BIGINT` | Có trong invoices | Không | — | FK → invoices(invoice_id); UNIQUE |
| `idempotency_key` | Mã yêu cầu xác nhận thu. Gửi lại cùng mã không tạo khoản thu mới | `VARCHAR(100)` | Chuỗi khác rỗng | Không | — | UNIQUE |
| `amount` | Số tiền thực thu (VND), bằng invoices.total_amount | `INTEGER` | Số nguyên dương | Không | — | CHECK (amount > 0) |
| `method` | Phương thức thu | `VARCHAR(15)` | CASH, BANK_TRANSFER | Không | — | CHECK (method IN ('CASH','BANK_TRANSFER')) |
| `collected_by` | Phục vụ xác nhận đã nhận tiền | `BIGINT` | Có trong users | Không | — | FK → users(user_id) |
| `paid_at` | Thời điểm xác nhận thu | `TIMESTAMPTZ` | Thời điểm hợp lệ | Không | `now()` | — |

#### 4.2.1.15. Chỉ mục và ràng buộc nhiều cột

| Tên | Bảng | Định nghĩa | Mục đích |
| --- | --- | --- | --- |
| `uq_users_username_ci` | `users` | `UNIQUE (lower(username))` | Tên đăng nhập không trùng, không phân biệt hoa thường (TC-14) |
| `uq_open_session_per_table` | `table_sessions` | `UNIQUE (table_id) WHERE status = 'OPEN'` | Mỗi bàn tối đa một lượt mở (QD-01, TC-19) |
| `uq_dishes_name_active` | `dishes` | `UNIQUE (lower(name)) WHERE status <> 'DISCONTINUED'` | Không trùng tên món đang bán, vẫn cho tạo lại tên của món đã ngừng |
| `ix_order_items_order_status` | `order_items` | `(order_id, status)` | Danh sách món theo đơn và tiến độ; hàng chờ KDS và hàng chờ giao |
| `ix_order_items_status_created` | `order_items` | `(status, created_at)` | Hàng đợi KDS theo thứ tự thời gian |
| `ix_orders_created_at` | `orders` | `(created_at)` | Tra cứu đơn theo ngày tạo (CN-14, QD-11) |
| `ix_orders_closed_at` | `orders` | `(closed_at) WHERE status = 'PAID'` | Đếm đơn hoàn tất theo ngày (QD-11) |
| `uq_waiting_invoice_per_order` | `invoices` | `UNIQUE (order_id) WHERE status = 'WAITING'` | Mỗi đơn tối đa một hóa đơn chờ thu tại một thời điểm (QD-10) |
| `ix_invoice_items_order_item` | `invoice_items` | `(order_item_id)` | Tính phần đã phân bổ của một dòng món |
| `ix_payments_paid_at` | `payments` | `(paid_at)` | Doanh thu theo ngày thu (QD-11, TC-16) |

<!-- DICT:END -->

### 4.2.2. Dữ liệu tạm Redis

Tên khóa và TTL dưới đây là đề xuất. PA02 chưa chốt thời hạn của yêu cầu chờ duyệt (Q-C02), nên các giá trị cần được nhóm xác nhận và đặt thành cấu hình.

#### Các khóa

| Khóa | Cấu trúc | TTL đề xuất | Vòng đời |
| --- | --- | --- | --- |
| `pending_req:{request_id}` | String (JSON) | 900 giây | Tạo khi khách gửi yêu cầu đầu. Chỉ xóa sau khi PostgreSQL commit việc duyệt, hoặc khi khách hủy trước duyệt. Hết TTL thì tự biến mất và không bao giờ chuyển sang KDS. |
| `pending_table:{table_id}` | Set của `request_id` | 900 giây, làm mới khi thêm yêu cầu | Cho POS liệt kê yêu cầu đang chờ của một bàn, kể cả khi nhiều khách cùng bàn gửi riêng (QD-04). |
| `lock:approve:{table_id}` | String, `SET NX PX` | 5 giây | Ngăn hai phục vụ duyệt cùng lúc. Giải phóng khi xong, so khớp giá trị khóa trước khi xóa. |
| `idem:{scope}:{key}` | String (JSON) | 1 giờ | Bản sao kết quả theo mã yêu cầu để trả lời nhanh khi client kiểm tra lại. Không phải nguồn chuẩn: nguồn chuẩn là các cột `UNIQUE` trong PostgreSQL. |
| `menu:catalog` | String (JSON) | 5 phút | Cache thực đơn và tình trạng món. Xóa ngay khi quản lý đổi giá/món hoặc pha chế báo món hết. |
| `ratelimit:{ip}:{route}` | String (bộ đếm) | 60 giây | Giới hạn tần suất gửi yêu cầu theo IP. |

#### Cấu trúc JSON của `pending_req:{request_id}`

| Trường | Kiểu | Bắt buộc | Ràng buộc | Ý nghĩa |
| --- | --- | --- | --- | --- |
| `request_id` | string | Có | Chuỗi ngẫu nhiên, tối đa 100 ký tự, trùng với khóa Redis | Mã yêu cầu do client sinh. Trở thành `order_batches.idempotency_key` khi duyệt. |
| `table_id` | integer | Có | Có trong `tables`, `is_active = TRUE` | Bàn của yêu cầu, suy ra từ QR. |
| `client_token_hash` | string | Có | Hex SHA-256, 64 ký tự | Băm token của trình duyệt khách. Khi duyệt, ghi vào `session_tokens.token_hash` làm token đầu của lượt. |
| `status` | string | Có | Luôn là `PENDING` | Trạng thái yêu cầu. Hủy hoặc hết hạn thì khóa bị xóa, không đổi giá trị này. |
| `items` | array | Có | 1 phần tử trở lên | Danh sách món khách gửi. Từ chối cả yêu cầu nếu rỗng (QD-04). |
| `items[].dish_id` | integer | Có | Có trong `dishes` | Món được chọn. |
| `items[].dish_name` | string | Có | Khác rỗng, tối đa 150 ký tự | Tên món khách đã thấy. |
| `items[].quantity` | integer | Có | Số nguyên dương | Số lượng. |
| `items[].unit_price` | integer | Có | Số nguyên dương, VND | Đơn giá khách đã xác nhận lúc gửi. Khi duyệt, ghi nguyên giá này vào `order_items.unit_price` (QD-05). |
| `items[].note` | string hoặc null | Không | Tối đa 300 ký tự | Ghi chú của khách. |
| `total_estimate` | integer | Có | Bằng tổng `quantity × unit_price` | Số tiền tạm tính hiển thị cho khách. |
| `created_at` | string | Có | ISO 8601, UTC | Thời điểm lưu tạm. |
| `expires_at` | string | Có | `created_at` + TTL | Thời điểm hết hạn. |

Ví dụ yêu cầu đầu của bàn 4: 2 cà phê muối (30.000 đ) và 1 trà đào (35.000 đ).

```json
{
  "request_id": "9f1c7a52-3b0e-4d8a-a6f4-52c1e0b7d311",
  "table_id": 4,
  "client_token_hash": "a7f9c2e18d40b3a1f0e2c9d8b7a6f5e4d3c2b1a0987654321fedcba012345678",
  "status": "PENDING",
  "items": [
    { "dish_id": 12, "dish_name": "Cà phê muối", "quantity": 2, "unit_price": 30000, "note": "Ít đường" },
    { "dish_id": 27, "dish_name": "Trà đào", "quantity": 1, "unit_price": 35000, "note": null }
  ],
  "total_estimate": 95000,
  "created_at": "2026-12-02T12:15:00Z",
  "expires_at": "2026-12-02T12:30:00Z"
}
```

Nếu `pending_req` không còn trong Redis (hết hạn, bị hủy hoặc mất bộ nhớ), hệ thống không kết luận yêu cầu chưa được lưu. Trước hết tra `order_batches.idempotency_key = request_id`; chỉ khi không có mới báo khách kiểm tra hoặc gửi lại (QD-12).

### 4.2.3. Ràng buộc và đối chiếu

#### A. Cách bảo đảm các quy tắc chính

**1. Một lượt mở mỗi bàn, quyền theo lượt (QD-01, TC-11).**
Index `uq_open_session_per_table` cho phép tối đa một dòng `OPEN` mỗi `table_id`. Khách chỉ truy cập qua token trong `session_tokens`. Token hợp lệ khi `revoked_at IS NULL` và lượt còn `OPEN`. Khi lượt đóng, mọi token của lượt bị thu hồi. Lượt mới có token mới, nên trang của lượt cũ không đặt hoặc xem được đơn lượt mới. `qr_token` chỉ xác định bàn.

**2. Giá đã chốt (QD-05, TC-04).**
`order_items.unit_price` là bản sao giá tại lúc khách xác nhận, không đổi khi `dishes.price` đổi. Gọi thêm lúc giá đã đổi tạo dòng mới trong một `order_batches` mới (`ADD_ON`); sửa số lượng của dòng cũ giữ giá cũ. Tổng đơn là `SUM(quantity × unit_price)` của các dòng chưa `CANCELLED`.

**3. Chống ghi trùng và mất cập nhật (QD-12, TC-05, TC-17, TC-19).**
- `order_batches.idempotency_key` và `payments.idempotency_key` là `UNIQUE`; `payments.invoice_id` cũng `UNIQUE`. Gửi lại cùng yêu cầu hoặc bấm xác nhận thu hai lần không tạo bản ghi thứ hai.
- Cập nhật tiến độ và sửa dòng món dùng khóa lạc quan bằng `version`:

```sql
UPDATE order_items
SET status = 'PREPARING', started_by = :user_id, started_at = now(),
    version = version + 1, updated_at = now()
WHERE order_item_id = :id AND status = 'CONFIRMED' AND version = :version;
-- 0 dòng bị cập nhật: thao tác không còn hợp lệ, từ chối (TC-07, TC-17)
```

- Duyệt yêu cầu đầu theo thứ tự: lấy `lock:approve:{table_id}`; đọc `pending_req` (không xóa); trong một transaction kiểm tra lại bàn và món còn `AVAILABLE`, tạo `table_sessions`, `session_tokens`, `orders`, `order_batches` (`APPROVED_REQUEST`), `order_items`; `COMMIT`. Sau commit mới xóa `pending_req`, ghi `idem:*` và phát sự kiện sang KDS. Nếu commit lỗi, `pending_req` còn nguyên và KDS không nhận gì.
- Hai phục vụ duyệt cùng một yêu cầu: người thứ hai thấy `idempotency_key` đã tồn tại và nhận lại kết quả cũ. Nếu bàn đã có lượt mở do yêu cầu khác của cùng bàn, yêu cầu này được ghi vào đơn hiện có, không mở lượt thứ hai.

**4. Thanh toán riêng theo món và số lượng (QD-09, QD-10, TC-18).**
Khi chốt hóa đơn, transaction khóa các dòng được chọn bằng `SELECT … FOR UPDATE` và kiểm tra: dòng ở trạng thái `SERVED`; đơn không còn dòng `PENDING_ACTION`; số lượng chọn không vượt phần chưa phân bổ. Phần chưa phân bổ của mỗi dòng tính như sau; hóa đơn `VOID` không được tính:

```sql
SELECT oi.order_item_id,
       oi.quantity - COALESCE(SUM(ii.quantity), 0) AS remaining_qty
FROM order_items oi
LEFT JOIN invoices inv ON inv.order_id = oi.order_id AND inv.status IN ('WAITING', 'COLLECTED')
LEFT JOIN invoice_items ii ON ii.invoice_id = inv.invoice_id AND ii.order_item_id = oi.order_item_id
WHERE oi.order_id = :order_id AND oi.status = 'SERVED'
GROUP BY oi.order_item_id, oi.quantity;
```

CSDL không tự ngăn một đơn vị món nằm trong hai hóa đơn khác nhau (cần so sánh giữa nhiều dòng); điều này được bảo đảm bằng khóa dòng và kiểm tra trên trong transaction. Chuyển trạng thái:

| Sự kiện | Hóa đơn | Đơn | Lượt |
| --- | --- | --- | --- |
| Chốt hóa đơn | `WAITING` | `PENDING_PAYMENT` | `OPEN` |
| Hủy hóa đơn chờ | `VOID` | `OPEN` | `OPEN` |
| Xác nhận thu, chưa đủ điều kiện đóng | `COLLECTED` | `OPEN` | `OPEN` |
| Xác nhận thu phần cuối, đủ điều kiện đóng | `COLLECTED` | `PAID`, ghi `closed_at` | `CLOSED`, `close_reason = 'PAID'`, thu hồi token |
| Lượt rỗng hoặc toàn món hủy (QD-10) | — | `CANCELLED` nếu đã có đơn | `CLOSED`, `close_reason = 'NO_CHARGE'` |

Điều kiện đóng: mọi dòng chưa `CANCELLED` đã `SERVED`, không còn dòng `PENDING_ACTION`, không còn yêu cầu chờ duyệt của bàn, và `remaining_qty = 0` ở mọi dòng.

**5. Doanh thu và số đơn hoàn tất theo giờ Việt Nam (QD-11, TC-15, TC-16).**
Doanh thu tính trên `payments.paid_at`, số đơn hoàn tất tính trên `orders.closed_at`. Dùng khoảng nửa mở để tận dụng index, ngày đầu và ngày cuối tính trọn:

```sql
SELECT COALESCE(SUM(amount), 0) AS revenue
FROM payments
WHERE paid_at >= (:from_date::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh')
  AND paid_at <  ((:to_date::date + 1)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh');

SELECT COUNT(*) AS completed_orders
FROM orders
WHERE status = 'PAID'
  AND closed_at >= (:from_date::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh')
  AND closed_at <  ((:to_date::date + 1)::timestamp AT TIME ZONE 'Asia/Ho_Chi_Minh');
```

Ngày bắt đầu sau ngày kết thúc được từ chối ở backend trước khi truy vấn. Khoảng không có giao dịch trả 0.

#### B. Đối chiếu tiêu chí

| TC | Tình huống trong proposal | Thiết kế đáp ứng |
| --- | --- | --- |
| TC-04 | Giá đổi 30.000 → 35.000 trước khi gửi thì phải xác nhận lại; đơn đã lưu 2 món giữ 60.000, gọi thêm 1 món giá mới thành 95.000. | Khi gửi, backend so `dishes.price` với giá khách đang xem; khác thì yêu cầu xác nhận lại và `pending_req.items[].unit_price` giữ giá đã xác nhận. Hai món cũ giữ `unit_price = 30000` (60.000). Món gọi thêm là dòng mới `unit_price = 35000` trong `order_batches` loại `ADD_ON`. `SUM(quantity × unit_price) = 95.000`. |
| TC-11 | Lượt A đóng, lượt B mở cùng bàn: trang lượt A không đặt hoặc xem được đơn lượt B. | `session_tokens` gắn token với đúng một lượt. Lượt A đóng thì token bị thu hồi; token của lượt A không có quyền với lượt B. `qr_token` không cho tra đơn. |
| TC-16 | Đơn tạo 01/10, thu riêng 30.000 ngày 02/10, thu nốt 35.000 ngày 03/10: doanh thu 30.000 và 35.000; số đơn hoàn tất 0 và 1. | Hai dòng `payments` có `paid_at` ngày 02/10 và 03/10. `orders.closed_at` chỉ có giá trị ngày 03/10 khi đơn `PAID`. Truy vấn mục A.5 cho kết quả đúng. Khoảng không có thanh toán trả 0. |
| TC-18 | Cà phê 30.000 và trà 35.000 đã giao: thu riêng cà phê còn nợ 35.000, bàn mở; thu trà thì tổng 65.000, bàn đóng. Dòng 2 ly trả riêng được 1 ly, không phân bổ trùng. | Hai hóa đơn có `invoice_items` riêng; `remaining_qty` của dòng 2 ly giảm từ 2 xuống 1 sau hóa đơn đầu nên chỉ chọn được 1 ly tiếp theo. Sau khoản thu đầu: đơn về `OPEN`, lượt còn `OPEN`. Sau khoản thu cuối: tổng `payments.amount = 65.000`, đơn `PAID`, lượt `CLOSED`. Món đã trả vẫn nằm trong `order_items`. |
| TC-19 | Hai phục vụ duyệt cùng yêu cầu chỉ tạo một lượt, một đơn; yêu cầu hết hạn không chuyển pha chế; lưu PostgreSQL lỗi thì không báo thành công hay phát KDS. | `lock:approve`, `uq_open_session_per_table`, `orders.session_id UNIQUE` và `order_batches.idempotency_key UNIQUE` chặn tạo thêm lượt, đơn. `pending_req` hết TTL thì mất, không ghi vào `orders`. Chỉ xóa `pending_req` và phát KDS sau `COMMIT`. |

#### C. Kiểm tra bằng tình huống xuyên suốt

1. Khách quét QR bàn 4, gửi 2 ly cà phê muối: tạo `pending_req`. `table_sessions`, `orders`, `order_items` chưa có dòng nào; KDS chưa nhận gì.
2. Phục vụ duyệt: một transaction tạo `table_sessions` (`OPEN`), `session_tokens` (token của khách), `orders` (`OPEN`), `order_batches` (`APPROVED_REQUEST`), `order_items` (`quantity = 2`, `unit_price = 30000`, `CONFIRMED`). Sau commit, xóa `pending_req` và phát KDS.
3. Pha chế cập nhật `CONFIRMED → PREPARING → READY`; phục vụ xác nhận `SERVED`. Mỗi bước ghi người và thời điểm.
4. Khách trả riêng 1 ly: hóa đơn `SPLIT` có một `invoice_items` (`quantity = 1`, `line_amount = 30000`), đơn `PENDING_PAYMENT`. Xác nhận thu: ghi `payments` 30.000, hóa đơn `COLLECTED`, đơn về `OPEN`, lượt còn `OPEN`, `remaining_qty = 1`.
5. Trả nốt ly còn lại: hóa đơn thứ hai 30.000. Mọi món đã `SERVED`, `remaining_qty = 0`: đơn `PAID`, lượt `CLOSED` với `close_reason = 'PAID'`, token bị thu hồi.

#### D. Giả định và điểm cần đối chiếu khi ghép

- **Thời hạn Redis** (900 giây, 5 giây, 1 giờ, 5 phút, 60 giây) là đề xuất; PA02 chưa chốt (Q-C02).
- **`session_tokens`** là cách đề xuất để gắn quyền khách với lượt. Cách cấp token cho khách vào sau khi lượt đã mở chưa chốt (Q-C01); bảng không áp đặt một cách cụ thể.
- **Mã trạng thái** là mã kỹ thuật đề xuất. TV1 (API, sự kiện) và TV4 (nhãn trên màn hình) cần dùng cùng bộ mã với Mục 4.2.1.
- **Tùy chọn món** (size, topping) không có bảng riêng vì proposal chưa có giá cho tùy chọn; yêu cầu của khách ghi ở `order_items.note`. Nếu nhóm bổ sung topping có phụ phí, cần thêm bảng tùy chọn và tính vào đơn giá đã chốt.
- **Giới hạn độ dài** (`note` 300 ký tự, `unavailable_reason` 255 ký tự) là giới hạn kỹ thuật tạm, chưa phải quy định nghiệp vụ (Q-C04, Q-B04).
- **Chuyển bàn và máy in hóa đơn** không có trong thiết kế dữ liệu vì PA02 đặt chúng ngoài luồng bắt buộc của bản đầu.
- **TV3 (EER):** tên thực thể ở Mục 4.1.4 cần khớp với EER; các cột kỹ thuật như `version`, `token_version`, `idempotency_key` chỉ xuất hiện ở lược đồ vật lý.
