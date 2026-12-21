# Phần bổ sung cho Báo cáo PA03 — Cập nhật Giao diện (4 khu vực) & Trạng thái Tổng hợp

> File này tách riêng các nội dung mới cập nhật để bạn tự copy/chèn vào **Phụ lục giao diện** và **Báo cáo tổng hợp PA03** (Word/PDF/Markdown) mà không ghi đè file của thành viên khác.

---

## Phần A — Nội dung bổ sung cho Phụ lục giao diện (`apps/web/`)

### A.1. Thống nhất hệ thiết kế (Design System) trên toàn ứng dụng
Toàn bộ ứng dụng web (`apps/web/`) đã được đồng bộ giao diện vận hành thực tế cho **4 khu vực vai trò** với thanh điều hướng thống nhất trên cùng (**G18 COFFEE** — `Khách hàng`, `Phục vụ POS`, `Pha chế KDS`, `Quản lý`):
- **Bảng màu chuẩn:** Nền giấy sáng `#f5f3ed`, thẻ trắng `#ffffff`, thanh điều hướng xanh đậm `#16241f`, màu nhấn chính `#245942`, viền `#c8d1c8`; màu trạng thái nhất quán gồm xanh lá (`#245942`), hổ phách (`#8a5a08`), đỏ (`#9a302d`) và xanh dương (`#1e5bb2`).
- **Tối ưu hiển thị responsive:** Hỗ trợ tốt từ màn hình điện thoại (khách hàng quét QR tại bàn) đến tablet/desktop (POS, KDS, Quản trị).

### A.2. Bổ sung khu vực Quản lý (`/admin`)
Khu vực `/admin` (`apps/web/src/areas/admin/Admin.tsx`) đã được hoàn thiện giao diện tương tác gồm **6 chức năng quản trị**:

| Màn hình (`/admin`) | Chức năng tương ứng | Nội dung & ràng buộc hiển thị |
| --- | --- | --- |
| **Thực đơn & Giá bán** | `CN-11`, `QD-03`, `QD-05` | Danh sách món theo nhóm, cập nhật giá bán (chỉ áp dụng cho món mới), đổi tình trạng (`Còn món` / `Tạm hết` / `Ngừng bán`), chặn xóa cứng món đã phát sinh giao dịch. |
| **Bàn & Mã QR** | `CN-12`, `QD-01`, `TC-14` | Danh sách bàn theo khu vực, mã QR tĩnh duy nhất, trạng thái lượt hiện tại (`Đang có khách` / `Trống`), chặn chuyển sang `Ngừng dùng` khi bàn đang có lượt mở. |
| **Tài khoản nhân viên** | `CN-13`, `QD-02`, `TC-13` | Quản lý tài khoản theo 3 vai trò rời nhau (`Quản lý`, `Phục vụ`, `Pha chế`), khóa/mở khóa tài khoản (thu hồi ngay các phiên đang hoạt động). |
| **Tra cứu đơn hàng** | `CN-14`, `QD-11`, `TC-15` | Bảng đơn hàng kèm mã đơn, bàn, thời điểm tạo, trạng thái (`Đã thanh toán`, `Đang mở`, `Đã hủy`), tổng đơn, số tiền đã thu và số hóa đơn tách. |
| **Thống kê doanh thu** | `CN-15`, `QD-11`, `TC-16` | Bộ lọc `Từ ngày` – `Đến ngày` (báo lỗi nếu ngày bắt đầu > ngày kết thúc), hiển thị 3 chỉ số KPI: Tổng doanh thu đã thu, Số đơn hoàn tất, Số giao dịch thu tiền. |
| **Đăng nhập nội bộ** | `CN-10`, `QD-02` | Biểu mẫu đăng nhập cho nhân viên (Quản lý / Phục vụ / Pha chế); khách hàng quét QR không cần tài khoản. |

### A.3. Bảng ánh xạ 4 khu vực giao diện ↔ Chức năng (`CN-01`–`CN-15`)

| Khu vực / Route | Đối tượng sử dụng | Chức năng bao phủ | Vị trí ảnh chụp chèn vào báo cáo |
| --- | --- | --- | --- |
| `/menu` | Khách hàng (quét QR) | `CN-01`, `CN-02`, `CN-03`, `CN-04`, `CN-05` | *(Chèn ảnh chụp `/menu`)* |
| `/pos` | Nhân viên phục vụ | `CN-02` (duyệt), `CN-08`, `CN-09`, `CN-12` (lượt) | *(Chèn ảnh chụp `/pos`)* |
| `/kds` | Nhân viên pha chế | `CN-06`, `CN-07` | *(Chèn ảnh chụp `/kds`)* |
| `/admin` | Quản lý quán | `CN-10`, `CN-11`, `CN-12` (bàn/QR), `CN-13`, `CN-14`, `CN-15` | *(Chèn ảnh chụp `/admin`)* |

---

## Phần B — Cập nhật trạng thái ghép Báo cáo PA03 & Điểm đối chiếu TV1 ↔ TV2

### B.1. Trạng thái hoàn thành các mục báo cáo
1. **Mục 1 — Bảng đánh giá thành viên:** Đã có khung (`docs/pa03/01-danh-gia/01-danh-gia-thanh-vien.md`) — chỉ cần điền % đóng góp và ký tên.
2. **Mục 2 — Mô hình quan niệm (EER):** Đã hoàn thành (`docs/pa03/02-mo-hinh-quan-niem/`).
3. **Mục 3 — Thiết kế kiến trúc:** Đã hoàn thành kèm 3 bộ sơ đồ `.mmd` / `.svg` / `.png` (`docs/pa03/03-kien-truc/`).
4. **Mục 4 — Thiết kế dữ liệu:** TV2 đã hoàn thành và đẩy lên nhánh `origin/pa03/thiet-ke-du-lieu` (`docs/pa03/04-thiet-ke-du-lieu/04-thiet-ke-du-lieu.md`, kèm sơ đồ `erd-postgresql.*` và `redis-postgresql-boundary.*`).
5. **Phụ lục — Thiết kế giao diện:** Đã có mô tả giao diện `/menu`, `/pos`, `/kds` (TV4) và phần bổ sung giao diện `/admin` ở Phần A trên.

### B.2. 3 điểm kỹ thuật cần thống nhất tên gọi giữa Mục 3 (TV1) và Mục 4 (TV2) trước khi xuất PDF cuối

| Hạng mục | Quy ước hiện tại ở Mục 3 (TV1) | Quy ước hiện tại ở Mục 4 (TV2) | Đề xuất khi ghép báo cáo cuối |
| --- | --- | --- | --- |
| **Tên khóa Redis** | `cafe:pending:req:<id>`, `cafe:lock:approve:<id>` | `pending_req:{request_id}`, `lock:approve:...` | Chốt 1 quy ước chung (hoặc ghi chú tiền tố `cafe:` là namespace môi trường). |
| **Trạng thái đơn chờ thanh toán** | `PAYMENT_PENDING` | `PENDING_PAYMENT` | Thống nhất dùng chung 1 mã (khuyến nghị `PENDING_PAYMENT` theo schema PostgreSQL của TV2). |
| **Trạng thái món không thể phục vụ** | `UNAVAILABLE` | `PENDING_ACTION` | Thống nhất dùng chung 1 mã trong cả Mục 3 và Mục 4 để tránh lệch từ điển dữ liệu. |
