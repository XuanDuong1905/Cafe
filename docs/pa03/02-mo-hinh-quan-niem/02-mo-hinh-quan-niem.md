# 2. Mô hình quan niệm

> **Căn cứ tham chiếu:** *Project Proposal — Hệ thống quản lý quán cà phê (Nhóm 18)* (Mục 2 và Mục 3.1.1) và biểu mẫu *Tài liệu thiết kế (PA03, Mục 2)*.  
> **Nguồn sơ đồ đính kèm:** [eer.png](so-do/eer.png) · [eer.svg](so-do/eer.svg) · [eer.drawio](so-do/eer.drawio) · [eer-mysql-workbench.sql](so-do/eer-mysql-workbench.sql)

---

## 2.1. Tổng quan và ranh giới mô hình hóa

Mô hình quan niệm biểu diễn toàn bộ các **thực thể ngữ nghĩa (semantic entities)**, **thuộc tính nghiệp vụ cốt lõi**, **mối quan hệ**, **bội số (cardinality)**, **tính bắt buộc (participation)** và **các ràng buộc toàn vẹn nghiệp vụ** của *Hệ thống quản lý quán cà phê* ở mức khái niệm, độc lập với chi tiết cài đặt cơ sở dữ liệu vật lý. Tên bảng vật lý, khóa ngoại (FK), kiểu dữ liệu cột, chỉ mục PostgreSQL và cấu trúc khóa bộ nhớ đệm Redis chi tiết được đặc tả tại **Mục 4 (Thiết kế dữ liệu)**.

Hệ thống được mô hình hóa gồm **16 thực thể ngữ nghĩa** phân chia thành **6 cụm miền nghiệp vụ**:

1. **Định danh & Phân quyền (3 thực thể):** `Vai trò`, `Tài khoản nội bộ`, `Phiên đăng nhập`.
2. **Thực đơn & Giá bán (2 thực thể):** `Nhóm món`, `Món`.
3. **Bàn, Mã QR & Lượt phục vụ (3 thực thể):** `Bàn`, `Lượt phục vụ`, `Quyền tham gia lượt`.
4. **Yêu cầu đặt món chờ duyệt — Thực thể tạm có TTL (2 thực thể tạm):** `Yêu cầu đặt món chờ duyệt`, `Dòng yêu cầu tạm` *(phản ánh dữ liệu tạm thời ở bộ nhớ đệm Redis trước khi phục vụ duyệt, chưa phải đơn hàng chính thức)*.
5. **Đơn hàng, Tiến độ & Nhật ký xử lý (3 thực thể):** `Đơn hàng`, `Dòng món`, `Nhật ký thay đổi dòng món`.
6. **Hóa đơn tách món & Thanh toán (3 thực thể):** `Hóa đơn`, `Mục phân bổ hóa đơn`, `Giao dịch thanh toán`.

### Phạm vi và điểm giản lược bản đầu được phản ánh trong mô hình

Đối chiếu phạm vi triển khai bản đầu (một địa điểm quán, phục vụ tại bàn qua mã QR tĩnh, đáp ứng `CN-01` đến `CN-15` và `QD-01` đến `QD-12`), mô hình quan niệm **chủ động không đưa vào** các thực thể ngoài phạm vi cam kết:

- **Không có thực thể `Tùy chọn / Topping có cấu trúc (Modifier)`:** yêu cầu tùy chỉnh của khách được biểu diễn bằng thuộc tính *ghi chú tự do* trên `Dòng yêu cầu tạm` và `Dòng món`.
- **Không có thực thể `Chi nhánh`, `Kho nguyên liệu`, `Khách hàng thành viên`, `Khuyến mãi / Phụ phí`, `Đơn mang đi / Giao hàng`, `Hóa đơn điện tử`, `Hoàn tiền`:** tổng tiền tính thuần theo `số lượng × đơn giá đã chốt` bằng VND (QD-09).
- **Không có thực thể `Phiếu chuyển bàn`:** chuyển bàn là đề xuất mở rộng sau bản đầu; mỗi `Lượt phục vụ` gắn cố định với đúng một `Bàn`.
- **Thanh toán xác nhận thủ công:** `Giao dịch thanh toán` ghi nhận hai phương thức là *Tiền mặt* hoặc *Chuyển khoản* do nhân viên phục vụ tự kiểm tra và xác nhận; không tích hợp cổng thanh toán tự động, xác thực ngân hàng hay VietQR động bắt buộc ở bản đầu.

---

## 2.2. Sơ đồ mô hình quan niệm (EER)

Sơ đồ dưới đây sử dụng ký hiệu **EER (Enhanced Entity-Relationship) theo chuẩn Crow's Foot (Information Engineering)** tương thích với MySQL Workbench và Draw.io, phân tách rõ thực thể chính thức, thực thể yếu/liên kết N–M và thực thể tạm chờ duyệt.

![Sơ đồ mô hình quan niệm EER — Hệ thống quản lý quán cà phê](so-do/eer.png)

> **Ghi chú nguồn sơ đồ:**
> - Ảnh hiển thị trực tiếp: [so-do/eer.png](so-do/eer.png) (bản vector sắc nét: [so-do/eer.svg](so-do/eer.svg)).
> - Tệp nguồn chỉnh sửa bằng Draw.io / diagrams.net: [so-do/eer.drawio](so-do/eer.drawio).
> - Script SQL tham khảo để dựng nhanh sơ đồ EER bằng tính năng *Reverse Engineer* trong MySQL Workbench: [so-do/eer-mysql-workbench.sql](so-do/eer-mysql-workbench.sql) *(chỉ mang tính minh họa EER, không thay thế đặc tả vật lý tại Mục 4)*.

### Phiên bản Mermaid nhúng trực tiếp

```mermaid
erDiagram
    VAI_TRO ||--o{ TAI_KHOAN : "gán vai trò (disjoint)"
    TAI_KHOAN ||--o{ PHIEN_DANG_NHAP : "duy trì phiên"

    NHOM_MON ||--o{ MON : "phân loại món"

    BAN ||--o{ LUOT_PHUC_VU : "mở lượt (tối đa 1 đang mở)"
    TAI_KHOAN ||--o{ LUOT_PHUC_VU : "Phục vụ duyệt mở"
    TAI_KHOAN |o--o{ LUOT_PHUC_VU : "Phục vụ xác nhận đóng"
    LUOT_PHUC_VU ||--o{ QUYEN_THAM_GIA_LUOT : "cấp quyền lượt"

    BAN ||--o{ YEU_CAU_CHO_DUYET : "gửi yêu cầu chờ duyệt (Redis TTL)"
    YEU_CAU_CHO_DUYET ||--|{ DONG_YEU_CAU_TAM : "gồm món tạm (>=1)"
    MON ||--o{ DONG_YEU_CAU_TAM : "tham chiếu món"

    LUOT_PHUC_VU ||--o| DON_HANG : "tạo đơn (1..1; 0..1 lượt rỗng)"
    DON_HANG ||--|{ DONG_MON : "chứa dòng món"
    MON ||--o{ DONG_MON : "đặt món (chốt đơn giá)"
    DONG_MON ||--o{ NHAT_KY_DONG_MON : "ghi dấu vết thay đổi"
    TAI_KHOAN |o--o{ NHAT_KY_DONG_MON : "Nhân viên tác động (XOR)"
    QUYEN_THAM_GIA_LUOT |o--o{ NHAT_KY_DONG_MON : "Khách sửa/hủy (XOR)"

    DON_HANG ||--o{ HOA_DON : "xuất 1 hoặc nhiều hóa đơn"
    TAI_KHOAN ||--o{ HOA_DON : "Phục vụ lập hóa đơn"
    HOA_DON ||--|{ CHI_TIET_HOA_DON : "gồm mục phân bổ"
    DONG_MON ||--o{ CHI_TIET_HOA_DON : "tách trả theo số lượng"
    HOA_DON ||--o| GIAO_DICH_THANH_TOAN : "xác nhận thu (<=1 GD)"
    TAI_KHOAN ||--o{ GIAO_DICH_THANH_TOAN : "Phục vụ xác nhận thu"

    VAI_TRO {
        dinh_danh ma_vai_tro "ĐD: QUAN_LY | PHUC_VU | PHA_CHE"
        van_ban ten_vai_tro "Duy nhất"
        van_ban mo_ta_quyen_han "Phạm vi quyền hạn"
    }
    TAI_KHOAN {
        dinh_danh ma_tai_khoan "ĐD"
        van_ban ten_dang_nhap "Duy nhất"
        van_ban mat_khau_xac_thuc "Thông tin xác thực"
        van_ban ho_ten "Tên hiển thị"
        trang_thai trang_thai "HOAT_DONG | BI_KHOA"
        thoi_diem thoi_diem_tao "Thời điểm tạo tài khoản"
    }
    PHIEN_DANG_NHAP {
        dinh_danh ma_phien "ĐD (thực thể yếu)"
        trang_thai trang_thai_phien "HIEU_LUC | DA_THU_HOI"
        thoi_diem thoi_diem_bat_dau "Lúc đăng nhập"
        thoi_diem thoi_diem_het_han "Lúc hết hạn phiên"
        thoi_diem thoi_diem_thu_hoi "Khi đăng xuất/khóa"
    }
    NHOM_MON {
        dinh_danh ma_nhom_mon "ĐD"
        van_ban ten_nhom_mon "Duy nhất"
        so_nguyen thu_tu_hien_thi "Sắp xếp menu"
        trang_thai trang_thai_hien_thi "HOAT_DONG | AN"
    }
    MON {
        dinh_danh ma_mon "ĐD"
        van_ban ten_mon "Tên món"
        van_ban mo_ta "Mô tả món"
        tien_vnd gia_ban_hien_hanh "Nguyên dương (VND)"
        trang_thai tinh_trang "CON_MON | TAM_HET | NGUNG_BAN"
    }
    BAN {
        dinh_danh ma_ban "ĐD"
        van_ban so_hieu_ban "Duy nhất"
        van_ban ma_qr_tinh "Duy nhất, định danh bàn"
        trang_thai tinh_trang_dung "DANG_DUNG | NGUNG_DUNG"
        trang_thai trang_thai_ban "TRONG | CO_KHACH | CHO_THANH_TOAN"
    }
    LUOT_PHUC_VU {
        dinh_danh ma_luot "ĐD"
        trang_thai trang_thai_luot "DANG_MO | DA_KET_THUC"
        thoi_diem thoi_diem_mo "Lúc duyệt mở lượt"
        thoi_diem thoi_diem_dong "Lúc đóng lượt"
        van_ban ly_do_ket_thuc "Thu đủ / rỗng / hủy hết"
    }
    QUYEN_THAM_GIA_LUOT {
        dinh_danh ma_quyen_luot "ĐD (thực thể yếu)"
        trang_thai trang_thai "HIEU_LUC | HET_HIEU_LUC"
        thoi_diem thoi_diem_cap "Cấp theo đúng lượt"
    }
    YEU_CAU_CHO_DUYET {
        dinh_danh ma_yeu_cau_tam "ĐD [TẠM - Redis TTL]"
        trang_thai trang_thai "PENDING | DA_DUYET | DA_HUY | HET_HAN"
        thoi_diem thoi_diem_gui "Lúc khách gửi"
        thoi_diem thoi_diem_het_han "Hết hạn theo TTL"
    }
    DONG_YEU_CAU_TAM {
        dinh_danh stt_dong "ĐD cục bộ [TẠM - Redis]"
        so_nguyen so_luong "Nguyên dương"
        tien_vnd don_gia_xac_nhan "Giá xác nhận lúc gửi"
        van_ban ghi_chu "Ghi chú tự do"
    }
    DON_HANG {
        dinh_danh ma_don_hang "ĐD"
        trang_thai trang_thai_don "DANG_MO | CHO_THANH_TOAN | DA_THANH_TOAN | DA_HUY"
        thoi_diem thoi_diem_tao "Căn cứ tra cứu CN-14"
        thoi_diem thoi_diem_hoan_tat "Căn cứ đếm đơn CN-15"
    }
    DONG_MON {
        dinh_danh ma_dong_mon "ĐD (thực thể yếu)"
        van_ban ma_yeu_cau_gui_va_vi_tri "Duy nhất trong đơn (chống trùng gửi/duyệt lại)"
        so_nguyen so_luong "Nguyên dương"
        tien_vnd don_gia_chot "Bất biến sau chốt (QD-05)"
        van_ban ghi_chu "Ghi chú tự do"
        trang_thai tien_do "CONFIRMED | PREPARING | READY | SERVED"
        trang_thai tinh_trang_xu_ly "BINH_THUONG | CHO_XU_LY | DA_HUY"
        thoi_diem thoi_diem_ghi_nhan "Thời điểm ghi nhận dòng món"
    }
    NHAT_KY_DONG_MON {
        dinh_danh ma_nhat_ky "ĐD (thực thể yếu)"
        van_ban loai_su_kien "Sửa/Hủy/Báo hết/Đổi tiến độ"
        van_ban gia_tri_truoc_sau "Giá trị trước và sau thay đổi"
        van_ban ly_do "Ghi khi sửa/hủy; bắt buộc khi báo không thể phục vụ"
        thoi_diem thoi_diem "Thời điểm thực hiện"
    }
    HOA_DON {
        dinh_danh ma_hoa_don "ĐD"
        trang_thai trang_thai_hd "CHO_THU | DA_THU | DA_HUY"
        tien_vnd tong_tien "VND, không giảm giá/phụ phí"
        thoi_diem thoi_diem_lap "Thời điểm lập hóa đơn"
    }
    CHI_TIET_HOA_DON {
        dinh_danh cap_hoa_don_dong_mon "ĐD (Liên kết N-M)"
        so_nguyen so_luong_phan_bo "Tổng phân bổ <= số lượng dòng món"
        tien_vnd don_gia_chot "Đối chiếu từ Dòng món"
        tien_vnd thanh_tien "so_luong_phan_bo * don_gia_chot"
    }
    GIAO_DICH_THANH_TOAN {
        dinh_danh ma_giao_dich "ĐD"
        van_ban ma_yeu_cau_thu "Duy nhất, chống thu trùng (QD-12)"
        tien_vnd so_tien_thu "Khớp tổng tiền hóa đơn"
        trang_thai phuong_thuc "TIEN_MAT | CHUYEN_KHOAN"
        thoi_diem thoi_diem_thu "Căn cứ tính doanh thu (QD-11)"
    }
```

### Quy ước ký hiệu trong sơ đồ EER

- **Thực thể chính thức (khung viền đơn liền):** tồn tại bền vững trong dữ liệu nghiệp vụ chính thức của hệ thống.
- **Thực thể yếu & thực thể liên kết N–M (khung viền kép liền):** phụ thuộc tồn tại vào thực thể chủ sở hữu (`Phiên đăng nhập`, `Quyền tham gia lượt`, `Dòng món`, `Nhật ký thay đổi dòng món`, `Mục phân bổ hóa đơn`).
- **Thực thể tạm thời (khung viền nét đứt màu vàng hổ phách):** thực thể ngữ nghĩa ngắn hạn trong bộ nhớ đệm Redis có thời hạn sống (TTL), chưa được công nhận là đơn hàng chính thức (`Yêu cầu đặt món chờ duyệt`, `Dòng yêu cầu tạm`).
- **Nhãn thuộc tính ngữ nghĩa:** `ĐD` = thuộc tính định danh nghiệp vụ; `DN` = thuộc tính duy nhất trong miền nghiệp vụ; `TT` = thuộc tính trạng thái / tiến độ.
- **Bội số & tính bắt buộc:** `1` (đúng một, bắt buộc), `0..1` (không hoặc một, tùy chọn), `1..*` (một hoặc nhiều, bắt buộc), `0..*` (không hoặc nhiều, tùy chọn).
- **Chuyên biệt hóa vai trò rời nhau (Disjoint & Total):** mỗi `Tài khoản nội bộ` thuộc **đúng một** `Vai trò` (`Quản lý`, `Nhân viên phục vụ` hoặc `Nhân viên pha chế`); các vai trò không chồng lấn và `Quản lý` không mặc nhiên thao tác thay vai trò khác (QD-02).

---

## 2.3. Mô tả các thực thể ngữ nghĩa

### Cụm 1 — Định danh & Phân quyền

| Thực thể nghiệp vụ | Phân loại | Thuộc tính ngữ nghĩa chính | Ý nghĩa và quy tắc nghiệp vụ | Đối chiếu |
| --- | --- | --- | --- | --- |
| **Vai trò** (`VAI_TRO`) | Thực thể mạnh | `mã vai trò` *(ĐD)*, `tên vai trò` *(DN)*, `mô tả quyền hạn` | Phân định tập quyền nghiệp vụ cho nhân sự nội bộ gồm 3 vai trò cố định: *Quản lý*, *Nhân viên phục vụ* (tương ứng POS/Cashier trong Proposal) và *Nhân viên pha chế* (Barista). | CN-10, CN-13 · QD-02 |
| **Tài khoản nội bộ** (`TAI_KHOAN`) | Thực thể mạnh | `mã tài khoản` *(ĐD)*, `tên đăng nhập` *(DN)*, `mật khẩu xác thực`, `họ tên`, `trạng thái` (`HOAT_DONG` / `BI_KHOA`), `thời điểm tạo` | Đại diện cho người làm việc tại quán đăng nhập vào hệ thống. Khách hàng không có tài khoản. Khi khóa tài khoản, lịch sử giao dịch cũ vẫn được bảo toàn. | CN-10, CN-13 · QD-02 · TC-13, TC-14 |
| **Phiên đăng nhập** (`PHIEN_DANG_NHAP`) | Thực thể yếu | `mã phiên đăng nhập` *(ĐD)*, `trạng thái phiên` (`HIEU_LUC` / `DA_THU_HOI`), `thời điểm bắt đầu`, `thời điểm hết hạn`, `thời điểm thu hồi` | Theo dõi phiên làm việc phía máy chủ để bảo đảm ngay khi nhân viên đăng xuất hoặc bị Quản lý khóa tài khoản, mọi thao tác từ phiên cũ bị chấm dứt lập tức. | CN-10, CN-13 · QD-02 · TC-13 |

### Cụm 2 — Thực đơn & Giá bán

| Thực thể nghiệp vụ | Phân loại | Thuộc tính ngữ nghĩa chính | Ý nghĩa và quy tắc nghiệp vụ | Đối chiếu |
| --- | --- | --- | --- | --- |
| **Nhóm món** (`NHOM_MON`) | Thực thể mạnh | `mã nhóm món` *(ĐD)*, `tên nhóm món` *(DN)*, `thứ tự hiển thị`, `trạng thái hiển thị` (`HOAT_DONG` / `AN`) | Phân loại đồ uống/món ăn để khách dễ duyệt thực đơn khi quét QR và quản lý dễ sắp xếp danh mục. | CN-01, CN-11 · QD-03 |
| **Món** (`MON`) | Thực thể mạnh | `mã món` *(ĐD)*, `tên món`, `mô tả`, `giá bán hiện hành` *(VND, nguyên dương)*, `tình trạng phục vụ` (`CON_MON` / `TAM_HET` / `NGUNG_BAN`) | Thông tin mặt hàng kinh doanh. Món `TAM_HET` hoặc `NGUNG_BAN` không được đặt mới hoặc tăng số lượng. Ràng buộc lịch sử: món đã phát sinh giao dịch không được xóa cứng khỏi hệ thống (QD-03). | CN-01, CN-11 · QD-03, QD-05 · TC-03, TC-14 |

### Cụm 3 — Bàn, Mã QR & Lượt phục vụ

| Thực thể nghiệp vụ | Phân loại | Thuộc tính ngữ nghĩa chính | Ý nghĩa và quy tắc nghiệp vụ | Đối chiếu |
| --- | --- | --- | --- | --- |
| **Bàn** (`BAN`) | Thực thể mạnh | `mã bàn` *(ĐD)*, `số hiệu bàn` *(DN)*, `mã QR tĩnh` *(DN)*, `tình trạng sử dụng` (`DANG_DUNG` / `NGUNG_DUNG`), `trạng thái phục vụ` (`TRONG` / `CO_KHACH` / `CHO_THANH_TOAN`) | Đại diện bàn vật lý tại quán. Mỗi bàn gắn 1 mã QR tĩnh định danh duy nhất. Không cho chuyển bàn sang `NGUNG_DUNG` khi bàn đang có `Lượt phục vụ` mở. | CN-01, CN-12 · QD-01 · TC-01, TC-14 |
| **Lượt phục vụ** (`LUOT_PHUC_VU`) | Thực thể mạnh | `mã lượt` *(ĐD)*, `trạng thái lượt` (`DANG_MO` / `DA_KET_THUC`), `thời điểm mở`, `thời điểm kết thúc`, `lý do kết thúc` *(thu đủ / lượt rỗng / hủy toàn bộ)* | Đại diện một lần đón và phục vụ khách tại một bàn, tách biệt hoàn toàn dữ liệu giữa lượt khách trước và lượt khách sau trên cùng một bàn. | CN-02, CN-12 · QD-01, QD-10 · TC-11, TC-12 |
| **Quyền tham gia lượt** (`QUYEN_THAM_GIA_LUOT`) | Thực thể yếu | `mã quyền tham gia lượt` *(ĐD)*, `trạng thái` (`HIEU_LUC` / `HET_HIEU_LUC`), `thời điểm cấp quyền` | Định danh phiên truy cập của thiết bị khách gắn với đúng 1 `Lượt phục vụ`. Một lượt có thể có nhiều thiết bị khách ngồi chung bàn cùng tham gia; toàn bộ quyền tự động hết hiệu lực khi lượt kết thúc. | CN-01–CN-05, CN-12 · QD-01 · TC-05, TC-11 |

### Cụm 4 — Yêu cầu đặt món chờ duyệt *(Thực thể tạm — Bộ nhớ đệm Redis có TTL)*

| Thực thể nghiệp vụ | Phân loại | Thuộc tính ngữ nghĩa chính | Ý nghĩa và quy tắc nghiệp vụ | Đối chiếu |
| --- | --- | --- | --- | --- |
| **Yêu cầu đặt món chờ duyệt** (`YEU_CAU_CHO_DUYET`) | Thực thể tạm (TTL) | `mã yêu cầu tạm` *(ĐD, chống trùng)*, `trạng thái` (`PENDING` / `DA_DUYET` / `DA_HUY` / `HET_HAN`), `thời điểm gửi`, `thời điểm hết hạn (TTL)` | Lưu tạm yêu cầu đặt món từ khách chưa có quyền tham gia lượt (lần đặt đầu khi bàn trống hoặc khách mới quét QR cần phục vụ xác nhận có mặt tại bàn) để chống đơn ảo/spam từ xa. Chưa phải đơn chính thức và chưa gửi xuống màn hình pha chế (KDS). | CN-02, CN-12 · QD-01, QD-04, QD-12 · TC-02, TC-19 |
| **Dòng yêu cầu tạm** (`DONG_YEU_CAU_TAM`) | Thực thể yếu / tạm | `số thứ tự dòng` *(ĐD cục bộ)*, `số lượng` *(nguyên dương)*, `đơn giá xác nhận lúc gửi` *(VND)*, `ghi chú tự do` | Chi tiết từng món trong yêu cầu chờ duyệt; lưu giữ mức giá khách đã xác nhận khi gửi để chốt vào `Dòng món` chính thức sau khi phục vụ duyệt (QD-05). | CN-02 · QD-04, QD-05 · TC-02, TC-04 |

### Cụm 5 — Đơn hàng, Dòng món & Nhật ký xử lý

| Thực thể nghiệp vụ | Phân loại | Thuộc tính ngữ nghĩa chính | Ý nghĩa và quy tắc nghiệp vụ | Đối chiếu |
| --- | --- | --- | --- | --- |
| **Đơn hàng** (`DON_HANG`) | Thực thể mạnh | `mã đơn hàng` *(ĐD)*, `trạng thái đơn` (`DANG_MO` / `CHO_THANH_TOAN` / `DA_THANH_TOAN` / `DA_HUY`), `thời điểm tạo`, `thời điểm hoàn tất` | Tập hợp mọi món đã đặt chính thức (gồm các yêu cầu đã duyệt và các lần gọi thêm) trong một `Lượt phục vụ`. `thời điểm tạo` là căn cứ tra cứu (CN-14); `thời điểm hoàn tất` là căn cứ đếm số đơn trả hết (CN-15). | CN-02–CN-09, CN-14, CN-15 · QD-01, QD-10, QD-11 |
| **Dòng món** (`DONG_MON`) | Thực thể yếu | `mã dòng món` *(ĐD)*, `mã yêu cầu gửi + vị trí dòng` *(DN trong đơn, chống tạo trùng khi gửi lại/duyệt lại)*, `số lượng`, `đơn giá đã chốt` *(VND, bất biến)*, `ghi chú tự do`, `tiến độ` (`CONFIRMED` → `PREPARING` → `READY` → `SERVED`), `tình trạng xử lý` (`BINH_THUONG` / `CHO_XU_LY` / `DA_HUY`), `thời điểm ghi nhận` | Đơn vị theo dõi độc lập của từng lần đặt/gọi thêm món. Giữ cố định đơn giá đã chốt bất kể thực đơn đổi giá sau đó. Dòng đã hủy vẫn lưu trong lịch sử nhưng không tính vào tổng tiền. | CN-02–CN-08 · QD-04–QD-08, QD-12 · TC-04–TC-08 |
| **Nhật ký thay đổi dòng món** (`NHAT_KY_DONG_MON`) | Thực thể yếu | `mã bản ghi nhật ký` *(ĐD)*, `loại sự kiện`, `giá trị trước / sau`, `lý do`, `thời điểm thực hiện` | Lưu dấu vết đầy đủ người thực hiện, thời điểm và lý do cho mọi thay đổi món chính thức (sửa số lượng/ghi chú, hủy món, báo không thể phục vụ hoặc cập nhật tiến độ); `lý do` bắt buộc không được trống khi báo không thể phục vụ hoặc hủy món (QD-07, QD-08, TC-08). | CN-05–CN-08 · QD-07, QD-08 · TC-07, TC-08 |

### Cụm 6 — Hóa đơn tách món & Thanh toán

| Thực thể nghiệp vụ | Phân loại | Thuộc tính ngữ nghĩa chính | Ý nghĩa và quy tắc nghiệp vụ | Đối chiếu |
| --- | --- | --- | --- | --- |
| **Hóa đơn** (`HOA_DON`) | Thực thể mạnh | `mã hóa đơn` *(ĐD)*, `trạng thái` (`CHO_THU` / `DA_THU` / `DA_HUY`), `tổng tiền` *(VND)*, `thời điểm lập` | Phiếu thanh toán cho toàn bộ đơn hoặc một phần món/số lượng được tách riêng (Split Bill). Tại mỗi thời điểm một đơn hàng có tối đa 01 hóa đơn `CHO_THU`; khi ở `CHO_THU`, đơn tạm khóa gọi thêm/sửa/hủy và phục vụ có thể hủy hóa đơn chờ trước khi thu để mở lại phần chưa trả. | CN-09, CN-14, CN-15 · QD-09, QD-10 · TC-09, TC-18 |
| **Mục phân bổ hóa đơn** (`CHI_TIET_HOA_DON`) | Thực thể liên kết N–M | `cặp (Hóa đơn, Dòng món)` *(ĐD)*, `số lượng phân bổ` *(nguyên dương)*, `đơn giá đã chốt` *(VND)*, `thành tiền` *(VND)* | Tách quan hệ N–M giữa `Hóa đơn` và `Dòng món`, cho phép một dòng nhiều đơn vị (ví dụ 2 ly cà phê) được phân bổ vào nhiều hóa đơn riêng mà không trùng đơn vị món. | CN-09 · QD-09, QD-10 · TC-18 |
| **Giao dịch thanh toán** (`GIAO_DICH_THANH_TOAN`) | Thực thể mạnh | `mã giao dịch` *(ĐD)*, `mã yêu cầu thu` *(DN, chống thu trùng)*, `số tiền đã thu` *(VND)*, `phương thức` (`TIEN_MAT` / `CHUYEN_KHOAN`), `thời điểm xác nhận thu` | Ghi nhận sự kiện thu tiền thực tế do phục vụ xác nhận cho một `Hóa đơn`. `thời điểm xác nhận thu` là căn cứ duy nhất để cộng doanh thu theo khoảng ngày (QD-11). | CN-09, CN-15 · QD-10, QD-11, QD-12 · TC-10, TC-15, TC-16 |

---

## 2.4. Đặc tả các quan hệ, bội số và tính bắt buộc

| STT | Thực thể nguồn | Quan hệ nghiệp vụ | Thực thể đích | Bội số & bắt buộc (Nguồn : Đích) | Diễn giải ngữ nghĩa và ràng buộc toàn vẹn |
| :-: | --- | --- | --- | :-: | --- |
| 1 | `Vai trò` | gán vai trò | `Tài khoản nội bộ` | `1 : 0..*` | Một vai trò có thể gán cho nhiều tài khoản; mỗi tài khoản phải có **đúng 1** vai trò duy nhất (ràng buộc rời nhau theo QD-02). |
| 2 | `Tài khoản nội bộ` | duy trì phiên | `Phiên đăng nhập` | `1 : 0..*` | Một tài khoản có thể có nhiều phiên đăng nhập theo thời gian; mỗi phiên thuộc đúng 1 tài khoản và bị thu hồi ngay khi đăng xuất hoặc khóa tài khoản (TC-13). |
| 3 | `Nhóm món` | phân loại | `Món` | `1 : 0..*` | Một nhóm món chứa không hoặc nhiều món; mỗi món bắt buộc thuộc đúng 1 nhóm món (QD-03). |
| 4 | `Bàn` | mở lượt | `Lượt phục vụ` | `1 : 0..*` | Một bàn trải qua nhiều lượt phục vụ theo lịch sử; mỗi lượt diễn ra tại đúng 1 bàn. **Ràng buộc động:** tại mọi thời điểm, mỗi bàn có **tối đa 1** lượt ở trạng thái `DANG_MO` (QD-01). |
| 5 | `Tài khoản nội bộ` | Phục vụ duyệt mở | `Lượt phục vụ` | `1 : 0..*` | Mỗi lượt phục vụ phải do đúng 1 nhân viên vai trò *Phục vụ* kiểm tra khách thực và duyệt mở (QD-01, CN-12). |
| 6 | `Tài khoản nội bộ` | Phục vụ xác nhận đóng | `Lượt phục vụ` | `0..1 : 0..*` | Lượt đang mở chưa có người đóng (`0`); khi kết thúc (thu đủ hoặc đóng lượt rỗng/hủy hết), ghi nhận đúng 1 nhân viên *Phục vụ* xác nhận đóng (`1`). |
| 7 | `Lượt phục vụ` | cấp quyền lượt | `Quyền tham gia lượt` | `1 : 0..*` | Thông thường mỗi lượt mở có ít nhất 1 phiên khách tham gia (từ khách gửi yêu cầu đầu) và có thể cấp thêm cho khách ngồi chung bàn; tổng quát `0..*` để nhất quán hoàn toàn với trường hợp lượt rỗng theo QD-10. Mỗi quyền gắn chặt với đúng 1 lượt và hết hiệu lực khi lượt đóng (TC-11). |
| 8 | `Bàn` | gửi yêu cầu chờ duyệt | `Yêu cầu đặt món chờ duyệt` | `1 : 0..*` | Khi bàn đang dùng và khách chưa có quyền tham gia lượt, khách quét QR gửi yêu cầu tạm gắn với bàn đó (có thể nhiều khách cùng bàn gửi trước khi duyệt); mỗi yêu cầu tạm chỉ thuộc đúng 1 bàn. |
| 9 | `Yêu cầu đặt món chờ duyệt` | gồm món tạm | `Dòng yêu cầu tạm` | `1 : 1..*` | Mỗi lượt gửi yêu cầu đầu bắt buộc có **ít nhất 1** dòng món với số lượng nguyên dương (QD-04, TC-02); không tồn tại dòng tạm ngoài yêu cầu tạm. |
| 10 | `Món` | tham chiếu món | `Dòng yêu cầu tạm` | `1 : 0..*` | Mỗi dòng yêu cầu tạm chọn đúng 1 món đang ở tình trạng `CON_MON` tại thời điểm kiểm tra. |
| 11 | `Lượt phục vụ` | tạo đơn hàng | `Đơn hàng` | `1 : 0..1` | Một lượt phục vụ có **tối đa 1** đơn hàng: thông thường là `1..1` khi duyệt yêu cầu đầu mở lượt; tổng quát hóa `0..1` để bao phủ trường hợp lượt rỗng kết thúc không phát sinh đơn theo QD-10. Mỗi đơn hàng bắt buộc thuộc đúng 1 lượt. |
| 12 | `Đơn hàng` | chứa dòng món | `Dòng món` | `1 : 1..*` | Một đơn hàng chính thức chứa ít nhất 1 dòng món (từ các yêu cầu đã duyệt và các lần gọi thêm); mỗi dòng món phụ thuộc tồn tại vào đúng 1 đơn hàng. |
| 13 | `Món` | đặt món | `Dòng món` | `1 : 0..*` | Mỗi dòng món tham chiếu đúng 1 món gốc trong thực đơn và sao chép đơn giá chốt tại thời điểm xác nhận (QD-05). Một món đã xuất hiện trong bất kỳ dòng món nào không được xóa cứng (QD-03). |
| 14 | `Dòng món` | ghi dấu vết thay đổi | `Nhật ký thay đổi dòng món` | `1 : 0..*` | Một dòng món có 0 hoặc nhiều bản ghi nhật ký khi có thao tác sửa, hủy, báo không thể phục vụ hoặc đổi tiến độ; mỗi bản ghi thuộc đúng 1 dòng món. |
| 15 | `Tài khoản nội bộ` | nhân viên tác động *(XOR)* | `Nhật ký thay đổi dòng món` | `0..1 : 0..*` | Ghi nhận nhân viên (Pha chế hoặc Phục vụ) thực hiện thao tác trên dòng món. |
| 16 | `Quyền tham gia lượt` | khách sửa/hủy *(XOR)* | `Nhật ký thay đổi dòng món` | `0..1 : 0..*` | Ghi nhận khách hàng tự sửa/hủy khi còn điều kiện hoặc xác nhận hủy món không thể phục vụ. **Ràng buộc XOR:** mỗi bản ghi nhật ký bắt buộc gắn với **hoặc** `Tài khoản nội bộ` **hoặc** `Quyền tham gia lượt`, không đồng thời cả hai và không đồng thời rỗng. |
| 17 | `Đơn hàng` | xuất hóa đơn | `Hóa đơn` | `1 : 0..*` | Một đơn hàng có 0 hóa đơn (chưa thanh toán hoặc toàn bộ món đã hủy — TC-12), 1 hóa đơn (trả trọn bàn) hoặc nhiều hóa đơn (tách trả riêng); tại mỗi thời điểm có **tối đa 1** hóa đơn ở trạng thái `CHO_THU`. Mỗi hóa đơn thuộc đúng 1 đơn hàng. |
| 18 | `Tài khoản nội bộ` | Phục vụ lập hóa đơn | `Hóa đơn` | `1 : 0..*` | Mỗi hóa đơn do đúng 1 nhân viên vai trò *Phục vụ* kiểm tra và khởi tạo chốt thanh toán (CN-09). |
| 19 | `Hóa đơn` | gồm mục phân bổ | `Mục phân bổ hóa đơn` | `1 : 1..*` | Mỗi hóa đơn chốt thanh toán bắt buộc có ít nhất 1 mục món hợp lệ có tổng tiền dương (QD-10). |
| 20 | `Dòng món` | tách trả theo số lượng | `Mục phân bổ hóa đơn` | `1 : 0..*` | Một dòng món có thể được phân bổ vào 0, 1 hoặc nhiều hóa đơn riêng (khi `số lượng >= 2`). **Ràng buộc bảo toàn đơn vị món (QD-09, TC-18):** tổng `số lượng phân bổ` của một dòng món trên tất cả hóa đơn ở trạng thái `CHO_THU` hoặc `DA_THU` luôn ≤ `số lượng` hiệu lực của dòng món đó. |
| 21 | `Hóa đơn` | xác nhận thu tiền | `Giao dịch thanh toán` | `1 : 0..1` | Hóa đơn ở trạng thái `CHO_THU` hoặc `DA_HUY` chưa có giao dịch (`0`); hóa đơn đã thu (`DA_THU`) gắn với **đúng 1** giao dịch thanh toán (`1`), ngăn ghi nhận thu trùng hai lần (QD-12, TC-10). |
| 22 | `Tài khoản nội bộ` | Phục vụ xác nhận thu | `Giao dịch thanh toán` | `1 : 0..*` | Mỗi giao dịch thanh toán bắt buộc ghi nhận đúng 1 nhân viên *Phục vụ* đã kiểm tra tiền mặt/chuyển khoản và bấm xác nhận thu (QD-10). |

---

## 2.5. Giải thích các cơ chế nghiệp vụ trọng tâm trong mô hình

### 2.5.1. Định danh bàn qua mã QR và cô lập quyền theo Lượt phục vụ (`QD-01`, `TC-01`, `TC-05`, `TC-11`, `TC-14`)

- **Ánh xạ QR – Bàn:** Mỗi `Bàn` sở hữu một `mã QR tĩnh` duy nhất. Khi khách quét mã QR, hệ thống chỉ dùng mã QR để **xác định đúng bàn mục tiêu** và kiểm tra bàn đang ở tình trạng `DANG_DUNG`. Nếu mã QR không tồn tại hoặc bàn ở trạng thái `NGUNG_DUNG`, yêu cầu bị từ chối và hệ thống không tự chuyển khách sang bàn khác (TC-01). Ràng buộc quản trị cấm chuyển bàn sang `NGUNG_DUNG` nếu tồn tại `Lượt phục vụ` có trạng thái `DANG_MO` gắn với bàn đó (TC-14).
- **Tách biệt quyền truy cập khỏi mã QR tĩnh:** Biết mã QR của bàn hay thấy bàn đang có khách (`CO_KHACH`) **không tự động cấp quyền** xem đơn hoặc gọi thêm món. Quyền thao tác của khách được mô hình hóa riêng bằng thực thể yếu `Quyền tham gia lượt` gắn chặt với đúng một `Lượt phục vụ`.
- **Nhiều khách ngồi chung bàn & cô lập giữa hai lượt kế tiếp:**
  - Nếu nhiều khách cùng ngồi một bàn và cùng gửi yêu cầu trước khi phục vụ duyệt, hoặc khách thứ hai mới đến chưa có `Quyền tham gia lượt` quét QR gửi yêu cầu, các yêu cầu hợp lệ khi được phục vụ xác nhận đều được gộp vào cùng `Đơn hàng` của lượt đang mở và cấp `Quyền tham gia lượt` gắn cùng `Lượt phục vụ`, không tạo hai đơn đang mở và không ghi đè yêu cầu của nhau (QD-01, TC-05).
  - Khi Lượt A kết thúc (`DA_KET_THUC`), mọi `Quyền tham gia lượt` thuộc Lượt A chuyển sang `HET_HIEU_LUC`. Khi Lượt B được mở sau đó tại chính bàn đó, trang đang mở từ Lượt A không thể xem hoặc gọi món vào `Đơn hàng` của Lượt B, đồng thời khách Lượt B cũng không truy cập được lịch sử `Đơn hàng` của Lượt A (TC-11).

### 2.5.2. Vòng đời Yêu cầu đặt món chờ duyệt (`PENDING`) và chuyển thành Đơn hàng chính thức (`QD-01`, `QD-04`, `QD-05`, `QD-12`, `TC-02`, `TC-03`, `TC-05`, `TC-19`)

Để ngăn đơn ảo/spam từ xa khi khách chưa thực sự có mặt tại bàn mà vẫn bảo vệ toàn vẹn dữ liệu bán hàng chính thức, mô hình tách biệt rõ **thực thể tạm chờ duyệt** (`Yêu cầu đặt món chờ duyệt`, `Dòng yêu cầu tạm` — lưu đệm trong Redis kèm thời hạn TTL) khỏi **thực thể đơn chính thức** (`Lượt phục vụ`, `Đơn hàng`, `Dòng món` — lưu bền vững trong PostgreSQL):

```mermaid
flowchart LR
    A["Khách quét QR (chưa có quyền lượt) - Gửi yêu cầu (>= 1 món)"] --> B{"Kiểm tra thực đơn và giá hiển thị"}
    B -- "Món hết / ngừng bán / giá đổi" --> R1["Từ chối cả lượt gửi - Yêu cầu chỉnh / xác nhận lại"]
    B -- "Hợp lệ" --> P["YEU_CAU_CHO_DUYET - Trạng thái: PENDING (Redis TTL), chưa chuyển KDS"]

    P -- "Khách hủy trước duyệt" --> C1["DA_HUY (Xóa khỏi Redis) - Không tạo Lượt / Đơn"]
    P -- "Quá hạn TTL" --> C2["HET_HAN (Tự giải phóng) - Báo khách kiểm tra / gửi lại"]
    P -- "Phục vụ kiểm tra khách thực & duyệt" --> V{"Kiểm tra lại món còn và trạng thái bàn"}

    V -- "Món vừa hết hoặc đơn đang CHO_THANH_TOAN" --> R2["Từ chối duyệt cả lượt - Nêu rõ lý do (TC-03)"]
    V -- "Bàn chưa có lượt mở" --> DB1["Giao dịch chính thức: Mở LUOT_PHUC_VU -> Cấp QUYEN_THAM_GIA_LUOT -> Tạo DON_HANG -> Ghi DONG_MON (CONFIRMED, giữ giá xác nhận)"]
    V -- "Bàn đã có lượt & đơn DANG_MO (TC-05)" --> DB2["Giao dịch chính thức: Gộp DONG_MON vào DON_HANG đang mở (không mở lượt thứ 2) -> Cấp QUYEN_THAM_GIA_LUOT"]
    DB1 -- "Lưu chính thức thất bại" --> ERR["Không xóa bản tạm Redis - Không chuyển KDS (TC-19)"]
    DB2 -- "Lưu chính thức thất bại" --> ERR
    DB1 -- "Lưu chính thức thành công" --> OK["Xóa bản tạm Redis (DA_DUYET) - Chuyển DONG_MON sang quầy pha chế"]
    DB2 -- "Lưu chính thức thành công" --> OK
```

Các nguyên tắc nghiệp vụ quan trọng của vòng đời này:
1. **Chưa là đơn chính thức khi còn `PENDING`:** ở trạng thái này hệ thống chỉ thông báo đã lưu tạm chờ xác nhận; màn hình pha chế (KDS) chưa nhìn thấy các `Dòng yêu cầu tạm` (TC-02).
2. **Bảo toàn đơn giá khách đã xác nhận:** `Dòng yêu cầu tạm` lưu `đơn giá xác nhận lúc gửi`; khi phục vụ duyệt hợp lệ, `Dòng món` chính thức thừa kế mức giá đã xác nhận đó (QD-05). Nếu trước khi gửi giá thực đơn đã đổi, hệ thống buộc khách xác nhận lại giá mới (TC-04).
3. **Chống trùng duyệt và đảm bảo thứ tự lưu – xóa:** khi hai nhân viên phục vụ cùng bấm duyệt một yêu cầu hoặc gửi lại cùng thao tác duyệt, ràng buộc tối đa 1 lượt `DANG_MO` trên mỗi `Bàn` kết hợp tính duy nhất của `mã yêu cầu gửi + vị trí dòng` trên `Dòng món` (kế thừa từ `mã yêu cầu tạm`) bảo đảm chỉ tạo duy nhất 1 `Lượt phục vụ`, 1 `Đơn hàng` và không nhân đôi dòng món. Nếu lưu dữ liệu chính thức thất bại, bản tạm không bị xóa và không phát sự kiện xuống quầy pha chế (QD-12, TC-19).

### 2.5.3. Gọi thêm món vào đơn đang mở, tách bạch 3 chiều trạng thái và xử lý ngoại lệ (`QD-04`–`QD-08`, `TC-04`–`TC-08`)

- **Cơ chế gọi thêm món:** Khi bàn đã có `Lượt phục vụ` ở trạng thái `DANG_MO`, khách mang `Quyền tham gia lượt` hợp lệ của chính lượt đó và `Đơn hàng` đang ở `DANG_MO` (chưa khóa `CHO_THANH_TOAN`), lượt đặt bổ sung hợp lệ **không qua bước chờ duyệt**, mà tạo trực tiếp các `Dòng món` mới gắn vào cùng `Đơn hàng`.
  - Mỗi lượt gửi bổ sung mang một `mã yêu cầu gửi` riêng để gửi lại cùng yêu cầu không sinh trùng dòng (QD-12, TC-05).
  - Đơn giá của dòng gọi thêm lấy theo **giá bán hiện hành của `Món` lúc gọi thêm**; vì là dòng riêng nên dù giá món đã thay đổi so với lần đặt đầu, đơn giá đã chốt của các dòng cũ vẫn giữ nguyên tuyệt đối (QD-05, TC-04).
  - Mỗi `Dòng món` theo dõi tiến độ độc lập nên món gọi thêm ở trạng thái `CONFIRMED` không làm ảnh hưởng các món đợt trước đã ở trạng thái `READY` hoặc `SERVED` (QD-06).
- **Tách bạch 3 chiều trạng thái cốt lõi (kèm trạng thái xử lý ngoại lệ của dòng món)** *(tránh gộp sai `PENDING` hay `PAID` vào tiến độ pha chế)*:

| Chiều trạng thái | Thực thể mang trạng thái | Tập giá trị / Chuyển đổi hợp lệ | Quy định liên quan |
| --- | --- | --- | --- |
| **1. Trạng thái yêu cầu chờ duyệt** | `Yêu cầu đặt món chờ duyệt` | `PENDING` → `DA_DUYET` \| `DA_HUY` \| `HET_HAN` | QD-01, QD-06 |
| **2a. Vòng đời dòng món — Tiến độ pha chế & giao** *(1 chiều, không nhảy bước, không quay ngược)* | `Dòng món` | `CONFIRMED` (Chờ pha chế) → `PREPARING` (Đang pha chế) → `READY` (Đã pha xong) → `SERVED` (Đã giao) | QD-06, TC-06 |
| **2b. Vòng đời dòng món — Xử lý ngoại lệ** | `Dòng món` *(dấu vết tại `Nhật ký thay đổi dòng món`)* | `BINH_THUONG` → `DA_HUY` *(khi còn `CONFIRMED`)*; hoặc `BINH_THUONG` → `CHO_XU_LY` *(Pha chế báo không thể phục vụ kèm lý do khi còn `CONFIRMED`/`PREPARING`)* → `DA_HUY` *(khi khách xác nhận hủy)* | QD-07, QD-08, TC-07, TC-08 |
| **3. Trạng thái thanh toán** | `Đơn hàng` & `Hóa đơn` | Đơn hàng: `DANG_MO` ↔ `CHO_THANH_TOAN` → `DA_THANH_TOAN` *(hoặc `DA_HUY`)*; Hóa đơn: `CHO_THU` → `DA_THU` \| `DA_HUY` | QD-09, QD-10, TC-09, TC-10 |

- **Điều kiện sửa, hủy và món không thể phục vụ:**
  - Khách (hoặc Phục vụ hỗ trợ theo yêu cầu khách) chỉ được sửa số lượng, sửa ghi chú hoặc hủy khi `Dòng món` còn ở tiến độ `CONFIRMED` và `Đơn hàng` ở `DANG_MO` (tăng số lượng phải kiểm tra lại `Món` còn `CON_MON`, vẫn giữ đơn giá đã chốt của dòng đó). Khi Pha chế đã bấm bắt đầu (`PREPARING`), mọi thao tác sửa/hủy thông thường đều bị chặn (TC-07). Mọi thay đổi trên dòng món chính thức đều lưu người thực hiện, thời điểm và lý do tại `Nhật ký thay đổi dòng món` (QD-07).
  - Nếu Pha chế không thể làm món (đang ở `CONFIRMED` hoặc `PREPARING`), bắt buộc nhập lý do vào `Nhật ký thay đổi dòng món`, chuyển `tình trạng xử lý` sang `CHO_XU_LY`. Đơn hàng **không được chốt thanh toán** khi còn bất kỳ dòng món nào ở `CHO_XU_LY`. Hệ thống không tự đổi món: khách (trực tiếp trên thiết bị hoặc qua nhân viên phục vụ ghi nhận sau khi khách xác nhận) hủy dòng đó (không tính tiền), và nếu muốn đổi thì đặt một `Dòng món` mới theo giá hiện hành (QD-08, TC-08).

### 2.5.4. Quan hệ giữa Hóa đơn thanh toán riêng với số lượng Dòng món, đóng lượt và doanh thu (`QD-09`–`QD-11`, `TC-09`, `TC-10`, `TC-12`, `TC-15`, `TC-16`, `TC-18`)

Trong nghiệp vụ thực tế, một nhóm khách ngồi chung bàn có thể chia tiền theo từng món hoặc chia lẻ ngay trên một `Dòng món` có số lượng lớn hơn 1 (ví dụ: một dòng gồm `2 ly Cà phê × 30.000đ`, khách A về trước trả riêng `1 ly`, khách B trả nốt `1 ly` sau). Vì một `Hóa đơn` gồm nhiều `Dòng món` và một `Dòng món` có thể xuất hiện ở nhiều `Hóa đơn` khác nhau, mô hình tách quan hệ N–M này bằng thực thể liên kết **`Mục phân bổ hóa đơn` (`CHI_TIET_HOA_DON`)**:

```mermaid
flowchart LR
    DH["DON_HANG #D01 - Tổng tính tiền: 95.000đ"]
    DM1["DONG_MON #1: Cà phê (SL = 2, giá chốt 30.000đ, SERVED)"]
    DM2["DONG_MON #2: Trà đào (SL = 1, giá chốt 35.000đ, SERVED)"]

    CT1["MỤC PHÂN BỔ #1a (SL = 1, 30.000đ)"]
    CT2["MỤC PHÂN BỔ #1b (SL = 1, 30.000đ)"]
    CT3["MỤC PHÂN BỔ #2 (SL = 1, 35.000đ)"]

    HD1["HOA_DON #HD01 (Khách A) - 30.000đ (DA_THU)"]
    HD2["HOA_DON #HD02 (Khách B) - 65.000đ (DA_THU)"]

    GD1["GIAO_DICH #GD01 - 30.000đ (Chuyển khoản) - Lượt vẫn DANG_MO"]
    GD2["GIAO_DICH #GD02 - 65.000đ (Tiền mặt) - Đủ điều kiện đóng lượt"]

    DH --> DM1
    DH --> DM2
    DM1 -- "1 ly cho HĐ1" --> CT1 --> HD1 --> GD1
    DM1 -- "1 ly còn lại cho HĐ2" --> CT2 --> HD2
    DM2 -- "1 ly cho HĐ2" --> CT3 --> HD2 --> GD2
```

Các bất biến toàn vẹn được đảm bảo nhờ cấu trúc này:
1. **Không thu trùng đơn vị món:** Với mỗi `Dòng món` chưa hủy, tại mọi thời điểm:

   $$
   \sum_{\text{HĐ} \in \lbrace \text{chờ thu}, \text{đã thu} \rbrace} \text{số lượng phân bổ}(\text{HĐ}, \text{Dòng món}) \le \text{số lượng}(\text{Dòng món})
   $$

   Số lượng còn có thể tách thanh toán của dòng món bằng `số lượng` trừ tổng đã phân bổ trong các hóa đơn `CHO_THU` và `DA_THU`. Phần đã nằm trong hóa đơn `DA_THU` vẫn được lưu giữ đầy đủ trong lịch sử đơn hàng và không cho sửa hoặc thu lại (QD-09, TC-18).
2. **Điều kiện chốt hóa đơn & khóa thao tác tạm thời:** Chỉ cho lập `Hóa đơn` (`CHO_THU`) với các đơn vị thuộc `Dòng món` đã đạt tiến độ `SERVED`, không bị hủy (`DA_HUY`), và toàn bộ `Đơn hàng` không còn dòng nào ở trạng thái `CHO_XU_LY`. Tại mỗi thời điểm, một `Đơn hàng` có **tối đa 01 `Hóa đơn` đang `CHO_THU`**; trong lúc tồn tại hóa đơn `CHO_THU`, `Đơn hàng` chuyển sang `CHO_THANH_TOAN` để chặn gọi thêm/sửa/hủy. Nếu khách đổi ý trước khi thu tiền, Phục vụ hủy `Hóa đơn` (`DA_HUY` — giải phóng lại số lượng phân bổ) và `Đơn hàng` quay về `DANG_MO` (QD-10, TC-09).
3. **Phân biệt thu một phần, thu phần cuối và lượt không thu tiền:**
   - **Thu một phần:** khi xác nhận thu `Hóa đơn` sinh `Giao dịch thanh toán` nhưng vẫn còn món chưa giao hoặc tổng số lượng phân bổ đã thu chưa bằng tổng số lượng các dòng chưa hủy → `Đơn hàng` quay về `DANG_MO`, `Lượt phục vụ` giữ `DANG_MO` (TC-10, TC-18).
   - **Thu đủ phần cuối:** khi mọi dòng chưa hủy đều `SERVED`, **không còn `Yêu cầu đặt món chờ duyệt` ở trạng thái `PENDING` trên bàn**, không còn dòng `CHO_XU_LY` hay hóa đơn `CHO_THU` khác và tổng đã thu bằng tổng tiền đơn → xác nhận `Giao dịch thanh toán` cuối đồng thời chuyển `Đơn hàng` sang `DA_THANH_TOAN` (ghi `thời điểm hoàn tất`), đóng `Lượt phục vụ` (`DA_KET_THUC`), thu hồi toàn bộ `Quyền tham gia lượt` và chuyển `Bàn` về `TRONG` (QD-10, TC-10).
   - **Lượt rỗng hoặc toàn bộ món đã hủy:** kết thúc `Lượt phục vụ` không thu tiền (khi không còn yêu cầu `PENDING`), không sinh `Hóa đơn` hay `Giao dịch thanh toán`; nếu đã có `Đơn hàng` thì chuyển sang `DA_HUY`, không cộng vào doanh thu hoặc số đơn hoàn tất (QD-10, TC-12).
4. **Tính nhất quán cho tra cứu và thống kê doanh thu (`QD-11`, `TC-15`, `TC-16`):**
   - **Doanh thu theo khoảng ngày (giờ Việt Nam):** tổng `so_tien_thu` của các `Giao dịch thanh toán` có `thoi_diem_thu` nằm trong khoảng chọn (bao gồm cả hóa đơn riêng đã thu của bàn hiện vẫn đang mở).
   - **Số đơn hoàn tất:** đếm số `Đơn hàng` có trạng thái `DA_THANH_TOAN` và `thoi_diem_hoan_tat` nằm trong khoảng chọn — dù một đơn được tách thành 2 hay 3 hóa đơn, đơn đó chỉ được đếm **đúng 1 lần** vào ngày hoàn tất thu phần cuối (TC-16).

---

## 2.6. Kiểm chứng mô hình qua tình huống xuyên suốt và ma trận đối chiếu

### 2.6.1. Kiểm chứng trên kịch bản xuyên suốt

Kiểm chứng mô hình trên kịch bản nghiệp vụ xuyên suốt *(khách đặt 2 ly cà phê → phục vụ duyệt → pha chế & giao → tách trả riêng 1 ly → trả nốt 1 ly cuối và đóng bàn)*:

| Bước | Sự kiện nghiệp vụ | Thực thể được tạo / cập nhật & trạng thái tương ứng | Quy định thỏa mãn |
| :-: | --- | --- | --- |
| **1** | Khách quét mã QR tại Bàn 04 xem thực đơn | Tra cứu `BAN` *(Bàn 04, `DANG_DUNG`, `TRONG`)*; đọc `NHOM_MON` và `MON` *(Cà phê: `30.000đ`, `CON_MON`)*. | QD-01, QD-03 · TC-01 |
| **2** | Khách đặt 2 ly Cà phê *(bàn chưa có lượt mở)* | Tạo `YEU_CAU_CHO_DUYET` *(`PENDING`, TTL)* gắn Bàn 04 + `DONG_YEU_CAU_TAM` *(`SL=2`, `đơn giá xác nhận=30.000đ`)*. Chưa tạo `LUOT_PHUC_VU`, `DON_HANG` hay `DONG_MON`; KDS chưa thấy món. | QD-01, QD-04, QD-05 · TC-02 |
| **3** | Phục vụ kiểm tra khách thực tại Bàn 04 và bấm duyệt | Kiểm tra lại `MON` còn `CON_MON`; mở `LUOT_PHUC_VU` *(`DANG_MO`, ghi NV phục vụ duyệt)* → cấp `QUYEN_THAM_GIA_LUOT` *(`HIEU_LUC`)* → tạo `DON_HANG` *(`DANG_MO`)* → tạo `DONG_MON #1` *(`SL=2`, `đơn giá chốt=30.000đ`, `tien_do=CONFIRMED`, `tinh_trang_xu_ly=BINH_THUONG`)* → đổi `BAN` sang `CO_KHACH` → sau khi lưu chính thức thành công mới chuyển `YEU_CAU_CHO_DUYET` sang `DA_DUYET`/xóa bản tạm. | QD-01, QD-05, QD-12 · TC-02, TC-19 |
| **4** | Pha chế bắt đầu pha rồi hoàn tất pha chế | Cập nhật `DONG_MON #1`: `CONFIRMED` → `PREPARING` → `READY`; mỗi mốc ghi nhận `NHAT_KY_DONG_MON` gắn `TAI_KHOAN` *(vai trò Pha chế)*. Từ lúc chuyển `PREPARING`, khóa thao tác khách sửa/hủy. | QD-06, QD-07 · TC-06, TC-07 |
| **5** | Phục vụ bưng 2 ly ra Bàn 04 và xác nhận giao | Cập nhật `DONG_MON #1`: `READY` → `SERVED`; ghi `NHAT_KY_DONG_MON` gắn `TAI_KHOAN` *(vai trò Phục vụ)*. | QD-06 · TC-06 |
| **6** | Khách yêu cầu tách trả riêng 1 ly Cà phê | Phục vụ lập `HOA_DON #1` *(`CHO_THU`, `30.000đ`)* + `CHI_TIET_HOA_DON` *(`DONG_MON #1`, `SL phân bổ=1`, `30.000đ`)*; `DON_HANG` tạm sang `CHO_THANH_TOAN`. Sau khi nhận tiền, tạo `GIAO_DICH_THANH_TOAN #1` *(`30.000đ`, ghi NV thu & thời điểm)*, đổi `HOA_DON #1` → `DA_THU`. Do `DONG_MON #1` còn 1 ly chưa thu, `DON_HANG` quay về `DANG_MO`, `LUOT_PHUC_VU` vẫn `DANG_MO` và Bàn 04 vẫn `CO_KHACH`. | QD-09, QD-10 · TC-10, TC-18 |
| **7** | Khách trả nốt 1 ly còn lại và kết thúc lượt | Phục vụ lập `HOA_DON #2` *(`CHO_THU`, `30.000đ`)* + `CHI_TIET_HOA_DON` *(`DONG_MON #1`, `SL phân bổ=1`, `30.000đ`)*; xác nhận thu tạo `GIAO_DICH_THANH_TOAN #2` *(`30.000đ`)*, đổi `HOA_DON #2` → `DA_THU`. Kiểm tra 2/2 ly đã `SERVED` và đã trả đủ (`60.000đ`), không còn yêu cầu `PENDING` hay món `CHO_XU_LY` → đồng thời chuyển `DON_HANG` → `DA_THANH_TOAN` *(ghi `thời điểm hoàn tất`)*, đóng `LUOT_PHUC_VU` → `DA_KET_THUC` *(ghi NV đóng)*, chuyển `QUYEN_THAM_GIA_LUOT` → `HET_HIEU_LUC` và Bàn 04 → `TRONG`. Doanh thu ghi nhận `60.000đ` (2 giao dịch), số đơn hoàn tất tăng thêm `1`. | QD-09, QD-10, QD-11 · TC-10, TC-11, TC-16, TC-18 |

### 2.6.2. Ma trận truy vết thực thể với chức năng (CN), quy định (QD) và tiêu chí (TC)

| Mã CN | Tên chức năng | Thực thể quan niệm tham gia | QD & TC đối chiếu |
| :-: | --- | --- | --- |
| **CN-01** | Truy cập bàn và xem thực đơn qua QR | `BAN`, `NHOM_MON`, `MON` | QD-01, QD-03 · TC-01 |
| **CN-02** | Chọn món và gửi yêu cầu đặt món | `BAN`, `MON`, `YEU_CAU_CHO_DUYET`, `DONG_YEU_CAU_TAM`, `LUOT_PHUC_VU`, `DON_HANG`, `DONG_MON` | QD-01, QD-03–05, QD-12 · TC-02–05, TC-19 |
| **CN-03** | Gọi thêm món | `QUYEN_THAM_GIA_LUOT`, `LUOT_PHUC_VU`, `DON_HANG`, `MON`, `DONG_MON` | QD-01, QD-03–05, QD-10, QD-12 · TC-02–05 |
| **CN-04** | Xem đơn và tiến độ món | `QUYEN_THAM_GIA_LUOT`, `LUOT_PHUC_VU`, `DON_HANG`, `DONG_MON`, `CHI_TIET_HOA_DON`, `HOA_DON` | QD-01, QD-06, QD-08, QD-09 · TC-06, TC-11 |
| **CN-05** | Điều chỉnh hoặc hủy món đã đặt | `YEU_CAU_CHO_DUYET`, `DON_HANG`, `DONG_MON`, `NHAT_KY_DONG_MON`, `QUYEN_THAM_GIA_LUOT`, `TAI_KHOAN` | QD-05–08, QD-10, QD-12 · TC-07, TC-08, TC-17 |
| **CN-06** | Tiếp nhận và cập nhật tiến độ pha chế | `DON_HANG`, `DONG_MON`, `NHAT_KY_DONG_MON`, `TAI_KHOAN`, `VAI_TRO` | QD-02, QD-06, QD-07, QD-12 · TC-06, TC-07, TC-17 |
| **CN-07** | Báo món không thể phục vụ | `DONG_MON`, `NHAT_KY_DONG_MON`, `TAI_KHOAN`, `VAI_TRO` | QD-02, QD-06, QD-08, QD-12 · TC-08 |
| **CN-08** | Theo dõi và xác nhận giao nước | `BAN`, `LUOT_PHUC_VU`, `DON_HANG`, `DONG_MON`, `NHAT_KY_DONG_MON`, `TAI_KHOAN` | QD-02, QD-06, QD-12 · TC-06, TC-17 |
| **CN-09** | Kiểm tra đơn, tách hóa đơn và ghi nhận thanh toán | `DON_HANG`, `DONG_MON`, `HOA_DON`, `CHI_TIET_HOA_DON`, `GIAO_DICH_THANH_TOAN`, `TAI_KHOAN`, `LUOT_PHUC_VU`, `BAN` | QD-02, QD-08–10, QD-12 · TC-09, TC-10, TC-12, TC-17, TC-18 |
| **CN-10** | Đăng nhập và đăng xuất | `VAI_TRO`, `TAI_KHOAN`, `PHIEN_DANG_NHAP` | QD-02 · TC-13 |
| **CN-11** | Quản lý thực đơn và giá bán | `NHOM_MON`, `MON`, `TAI_KHOAN`, `VAI_TRO` | QD-02, QD-03, QD-05 · TC-03, TC-04, TC-14 |
| **CN-12** | Quản lý bàn, mã QR và lượt phục vụ | `BAN`, `YEU_CAU_CHO_DUYET`, `LUOT_PHUC_VU`, `QUYEN_THAM_GIA_LUOT`, `TAI_KHOAN` | QD-01, QD-02, QD-10, QD-12 · TC-01, TC-02, TC-10–12, TC-14, TC-19 |
| **CN-13** | Quản lý tài khoản và quyền nhân viên | `VAI_TRO`, `TAI_KHOAN`, `PHIEN_DANG_NHAP` | QD-02 · TC-13, TC-14 |
| **CN-14** | Tra cứu đơn hàng | `BAN`, `LUOT_PHUC_VU`, `DON_HANG`, `DONG_MON`, `HOA_DON`, `GIAO_DICH_THANH_TOAN` | QD-02, QD-05, QD-10, QD-11 · TC-15 |
| **CN-15** | Thống kê doanh thu | `DON_HANG`, `HOA_DON`, `GIAO_DICH_THANH_TOAN` | QD-02, QD-09, QD-11 · TC-15, TC-16 |

---

## 2.7. Giả định thiết kế và liên kết với các phần thiết kế chi tiết

Nhằm bảo đảm thống nhất xuyên suốt toàn bộ tài liệu thiết kế, các giả định và điểm chuyển giao từ Mô hình quan niệm sang các mục thiết kế chi tiết được chốt như sau:

### 1. Chuyển giao sang Mục 4 *(Thiết kế dữ liệu — PostgreSQL & Redis)*
- **Ánh xạ thực thể sang lược đồ vật lý:** 14 thực thể bền vững được hiện thực hóa thành các bảng dữ liệu trong PostgreSQL; 2 thực thể tạm (`Yêu cầu đặt món chờ duyệt`, `Dòng yêu cầu tạm`) lưu dạng cấu trúc JSON có thời hạn sống (TTL, đề xuất mặc định 15 phút) trong Redis và không tạo bảng đơn chính thức ở PostgreSQL.
- **Ánh xạ `Vai trò`:** ở mức quan niệm mô hình hóa bằng thực thể `VAI_TRO` (`QUAN_LY`, `PHUC_VU`, `PHA_CHE`) để thể hiện rõ tính rời nhau; ở mức vật lý Mục 4 có thể hiện thực hóa bằng bảng danh mục hoặc kiểu liệt kê `ENUM` (`MANAGER`, `SERVER`, `BARISTA`) miễn giữ đúng ràng buộc 1 tài khoản = 1 vai trò.
- **Các ràng buộc toàn vẹn trọng yếu cần bảo đảm ở tầng dữ liệu:**
  1. Tối đa 01 `Lượt phục vụ` ở trạng thái `DANG_MO` trên mỗi `Bàn`.
  2. Tối đa 01 `Hóa đơn` ở trạng thái `CHO_THU` tại cùng thời điểm trên mỗi `Đơn hàng`.
  3. Chống tạo trùng bản ghi khi gửi lại, duyệt lại hoặc thu lại (`mã yêu cầu gửi + vị trí dòng` duy nhất trong đơn; `mã yêu cầu thu` và liên kết `Hóa đơn` duy nhất trên `Giao dịch thanh toán`).
  4. Kiểm soát cập nhật đồng thời trên `Mục phân bổ hóa đơn` trong giao dịch để hai thao tác tách hóa đơn song song không phân bổ trùng cùng một đơn vị món (TC-17, TC-18).
- **Trạng thái hiển thị `BAN.trang_thai_ban`:** ở mức quan niệm giữ làm thuộc tính trạng thái nghiệp vụ cho sơ đồ bàn; ở mức vật lý Mục 4 có thể lưu đồng bộ trong giao dịch hoặc suy xuất trực tiếp từ trạng thái `LUOT_PHUC_VU` và `DON_HANG` để tránh lệch dữ liệu.

### 2. Liên kết với Mục 3 *(Thiết kế kiến trúc)*
- **Chuẩn hóa thuật ngữ vai trò:** `Nhân viên phục vụ` trong mô hình quan niệm tương ứng trực tiếp với vai trò `POS / Cashier` trong kiến trúc tổng thể.
- **Ranh giới lưu tạm – lưu chính thức:** `Yêu cầu đặt món chờ duyệt` chỉ chuyển thành `Lượt phục vụ`, `Đơn hàng` và `Dòng món` sau khi giao dịch ghi chính thức hoàn tất; chỉ sau mốc đó hệ thống mới xóa bản tạm Redis và phát sự kiện thời gian thực sang quầy pha chế KDS (TC-19).
- **Phạm vi bản đầu:** Không phát sinh thực thể cho cache thực đơn hay VietQR động ở bản đầu; hai thành phần này có thể mở rộng về sau mà không phá vỡ cấu trúc thực thể cốt lõi.

### 3. Liên kết với Phụ lục *(Thiết kế giao diện người dùng)*
- **Khách hàng:** tách bạch màn hình trạng thái chờ duyệt (`PENDING`, kèm thông báo hết hạn/từ chối) với màn hình đơn đang phục vụ; chỉ bật nút sửa/hủy khi `Dòng món` còn `CONFIRMED` và `Đơn hàng` ở `DANG_MO`; hiển thị nổi bật món ở `CHO_XU_LY` kèm lý do từ `Nhật ký thay đổi dòng món` để khách xác nhận hủy.
- **Pha chế (KDS):** chỉ hiển thị các `Dòng món` đã lưu chính thức (`CONFIRMED`, `PREPARING`, `READY`), không hiển thị `Yêu cầu đặt món chờ duyệt`; bắt buộc nhập lý do khi báo không thể phục vụ.
- **Phục vụ (POS):** tách danh sách `Yêu cầu đặt món chờ duyệt` và danh sách bàn đang có `Lượt phục vụ`; màn hình tách hóa đơn chỉ cho chọn phần số lượng chưa phân bổ của các `Dòng món` đã `SERVED` và khóa chốt khi còn món `CHO_XU_LY` hoặc đã có hóa đơn `CHO_THU`.
- **Quản lý (Admin):** chặn ngừng dùng bàn đang có lượt `DANG_MO`; màn hình doanh thu phân biệt rõ *Tổng doanh thu từ `Giao dịch thanh toán` theo ngày thu* và *Số `Đơn hàng` hoàn tất (`DA_THANH_TOAN`) theo ngày hoàn tất*.
