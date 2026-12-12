# BÁO CÁO THIẾT KẾ HỆ THỐNG (PA03)

> Cập nhật triển khai 12/12/2026: [Backend handoff](../BACKEND-HANDOFF.md) thay thế quy tắc thanh toán từng phần và cách tính tiền món `UNAVAILABLE` trong bản thiết kế này. Các phần còn lại được giữ làm hồ sơ thiết kế.

**Đề tài:** Hệ thống Quản lý Quán Cà phê  
**Nhóm thực hiện:** Nhóm 18  
**Trạng thái:** Bản tổng hợp PA03 (đã có đủ 5 phần từ các nhánh thành viên; cập nhật giao diện 4 khu vực `/menu`, `/pos`, `/kds`, `/admin` trên ứng dụng web).

---

## Mục lục báo cáo (theo biểu mẫu PA03)

1. **1. Bảng đánh giá thành viên** — **TV1 (Đã có khung, chờ cả nhóm điền % & ký tên)**
2. **2. Mô hình quan niệm (EER)** — **TV3 (Đã hoàn thành trên nhánh `origin/pa03/mo-hinh-quan-niem`)**
3. **3. Thiết kế kiến trúc** — **TV1 (Đã hoàn thành kèm 3 bộ sơ đồ `.mmd`/`.svg`/`.png`)**
4. **4. Thiết kế dữ liệu (4.1 Sơ đồ CSDL + 4.2 Từ điển dữ liệu & Redis)** — **TV2 (Đã hoàn thành trên nhánh `origin/pa03/thiet-ke-du-lieu`)**
5. **Phụ lục. Thiết kế giao diện** — **TV4 & TV3 (Đã có đủ 4 khu vực `/menu`, `/pos`, `/kds`, `/admin` trên `apps/web/`)**

---

## Checklist rà soát chéo trước khi ghép bản cuối

- [ ] **TV3 ↔ TV2:** Đối chiếu 16 thực thể ngữ nghĩa trong `02-mo-hinh-quan-niem.md` với sơ đồ PostgreSQL & từ điển dữ liệu trong Mục 4.
- [ ] **TV1 ↔ TV2:** Thống nhất TTL Redis (`900s`), quy ước khóa (`cafe:pending:*`, `cafe:idem:*`, `cafe:lock:*`), thời điểm commit PostgreSQL trước khi xóa bản tạm Redis và phát sự kiện sang KDS (`TC-19`).
- [ ] **TV4 ↔ TV1:** Đối chiếu quyền, trạng thái màn hình, header (`x-session-token`, `Idempotency-Key`), mã lỗi (`PRICE_CHANGED`, `REQUEST_EXPIRED`) và sự kiện Socket.IO.
- [ ] **Cả nhóm:** Chạy kiểm tra tình huống xuyên suốt (Quét QR → Đặt 2 ly → Chờ duyệt → Phục vụ duyệt → KDS pha → Phục vụ giao → Tách hóa đơn trả riêng 1 ly → Trả nốt ly còn lại → Đóng lượt), xác nhận tỷ lệ % đóng góp và ký tên tại Mục 1.
