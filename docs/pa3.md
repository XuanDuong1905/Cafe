# TÀI LIỆU THIẾT KẾ (PA03)

## ĐỒ ÁN: HỆ THỐNG QUẢN LÝ QUÁN CÀ PHÊ

**Học phần:** Nhập môn Công nghệ phần mềm  
**Nhóm thực hiện:** Nhóm 18

</div>

---

## Mục lục

1. [Bảng đánh giá thành viên](#1-bảng-đánh-giá-thành-viên)
2. [Mô hình quan niệm](#2-mô-hình-quan-niệm)
3. [Thiết kế kiến trúc](#3-thiết-kế-kiến-trúc)
4. [Thiết kế dữ liệu](#4-thiết-kế-dữ-liệu)
   - [4.1. Sơ đồ dữ liệu](#41-sơ-đồ-dữ-liệu)
   - [4.2. Đặc tả dữ liệu](#42-đặc-tả-dữ-liệu)
5. [Phụ lục — Thiết kế giao diện](#phụ-lục--thiết-kế-giao-diện)

> **Tài liệu tham chiếu:** Project Proposal · Báo cáo phân tích PA02 · Biểu mẫu PA03.pdf

---

# 1. Bảng đánh giá thành viên

> **Đồ án:** Hệ thống quản lý quán cà phê — Nhóm 18  
> **Học phần:** Nhập môn Công nghệ phần mềm  
> **Đợt nộp:** PA03 — Tài liệu thiết kế

| MSSV | Họ Tên | Phần thực hiện | % đóng góp (tối đa 100%) | Chữ ký |
| --- | --- | --- | ---: | --- |
| 24120292 | Cao Xuân Dương | Mục 3 (Thiết kế kiến trúc), Mục 1 và tổng hợp tài liệu | 100% | |
| 24120463 | Nguyễn Hồ Quang Tiến | Mục 4.1 & 4.2 (Sơ đồ dữ liệu PostgreSQL, từ điển dữ liệu, đặc tả Redis) | 100% | |
| 24120389 | Từ Quốc Nghĩa | Mục 2 (Mô hình quan niệm EER và diễn giải quan hệ nghiệp vụ) | 100% | |
| 24120137 | Lê Hùng Thắng | Phụ lục thiết kế giao diện (Wireframe & bảng đối chiếu CN/QD/TC) | 100% | |

---

# 2. Mô hình quan niệm

**Căn cứ:** Project Proposal (bản cập nhật tại PA02) (Mục 2 và Mục 3.1.1: CN-01–CN-15, QD-01–QD-12, TC-01–TC-19), Báo cáo phân tích PA02

---

## 2.1. Sơ đồ EER

### 2.1.1. Tổng quan và ranh giới mô hình hóa

Mô hình quan niệm biểu diễn toàn bộ các **thực thể ngữ nghĩa (semantic entities)**, **thuộc tính nghiệp vụ cốt lõi**, **mối quan hệ**, **bội số (cardinality)**, **tính bắt buộc (participation)** và **các ràng buộc toàn vẹn nghiệp vụ** của *Hệ thống quản lý quán cà phê* ở mức khái niệm, độc lập với hệ quản trị cơ sở dữ liệu. Tên bảng vật lý, kiểu dữ liệu cột, khóa ngoại (FK), chỉ mục, cột kỹ thuật (`version`, `token_version`, `idempotency_key`…) và cấu trúc lưu đệm chi tiết được đặc tả tại **Mục 4 (Thiết kế dữ liệu)**.

Hệ thống gồm **16 thực thể ngữ nghĩa** phân chia thành **6 cụm miền nghiệp vụ**, gồm **14 thực thể chính thức (bền vững)** và **2 thực thể tạm chờ duyệt (vòng đời ngắn trước khi duyệt)**; bảng ánh xạ 1–1 sang lược đồ vật lý tại Mục 4 được trình bày ở **Mục 2.4.3**:

1. **Định danh & Phân quyền (2 thực thể):** `Vai trò`, `Tài khoản nội bộ`.
2. **Thực đơn & Giá bán (2 thực thể):** `Nhóm món`, `Món`.
3. **Bàn, Mã QR & Lượt phục vụ (3 thực thể):** `Bàn`, `Lượt phục vụ`, `Quyền truy cập của khách theo lượt`.
4. **Yêu cầu đặt món chờ duyệt — Thực thể tạm (2 thực thể tạm):** `Yêu cầu đặt món chờ duyệt`, `Dòng yêu cầu tạm` *(phản ánh yêu cầu tạm chờ phục vụ xác minh khách thực trước khi duyệt, có thời hạn hết hạn tự động và chưa phải đơn chính thức)*.
5. **Đơn hàng, Lần ghi nhận món, Tiến độ & Dấu vết (4 thực thể):** `Đơn hàng`, `Lần ghi nhận món vào đơn`, `Dòng món`, `Dấu vết thay đổi dòng món`.
6. **Hóa đơn, Mục thanh toán & Khoản thu (3 thực thể):** `Hóa đơn`, `Mục thanh toán của hóa đơn`, `Khoản thu`.

### 2.1.2. Sơ đồ mô hình quan niệm (EER — Crow's Foot)

### 2.1.3. Phiên bản Mermaid nhúng trực tiếp

```mermaid
erDiagram
    VAI_TRO ||--o{ TAI_KHOAN : "gán vai trò (1 vai trò/TK)"

    NHOM_MON ||--o{ MON : "phân loại món"

    BAN ||--o{ LUOT_PHUC_VU : "mở lượt (tối đa 1 đang mở)"
    TAI_KHOAN ||--o{ LUOT_PHUC_VU : "Phục vụ duyệt mở"
    TAI_KHOAN |o--o{ LUOT_PHUC_VU : "Phục vụ xác nhận đóng"
    LUOT_PHUC_VU ||--o{ QUYEN_TRUY_CAP_LUOT : "cấp quyền lượt"

    BAN ||--o{ YEU_CAU_CHO_DUYET : "gửi yêu cầu chờ duyệt (tạm)"
    YEU_CAU_CHO_DUYET ||--|{ DONG_YEU_CAU_TAM : "gồm món tạm (>=1)"
    MON ||--o{ DONG_YEU_CAU_TAM : "tham chiếu món"

    LUOT_PHUC_VU ||--o| DON_HANG : "tạo đơn (1..1; 0..1 lượt rỗng)"
    DON_HANG ||--|{ LAN_GHI_NHAN_MON : "ghi nhận đợt món"
    TAI_KHOAN |o--o{ LAN_GHI_NHAN_MON : "Phục vụ duyệt đợt món"
    DON_HANG ||--|{ DONG_MON : "chứa dòng món"
    LAN_GHI_NHAN_MON ||--|{ DONG_MON : "tạo dòng món"
    MON ||--o{ DONG_MON : "đặt món (chốt đơn giá)"
    DONG_MON ||--o{ DAU_VET_DONG_MON : "ghi dấu vết thay đổi"
    TAI_KHOAN |o--o{ DAU_VET_DONG_MON : "Nhân viên ghi dấu vết (XOR)"
    QUYEN_TRUY_CAP_LUOT |o--o{ DAU_VET_DONG_MON : "Khách sửa/hủy (XOR)"

    DON_HANG ||--o{ HOA_DON : "xuất 1 hoặc nhiều hóa đơn"
    TAI_KHOAN ||--o{ HOA_DON : "Phục vụ lập hóa đơn"
    TAI_KHOAN |o--o{ HOA_DON : "Phục vụ hủy hóa đơn chờ"
    HOA_DON ||--|{ MUC_THANH_TOAN : "gồm mục thanh toán"
    DONG_MON ||--o{ MUC_THANH_TOAN : "tách trả theo số lượng"
    HOA_DON ||--o| KHOAN_THU : "xác nhận thu (<=1 GD)"
    TAI_KHOAN ||--o{ KHOAN_THU : "Phục vụ xác nhận thu"

    VAI_TRO {
        dinh_danh ma_vai_tro "ĐD: Quản lý | Phục vụ | Pha chế"
        van_ban ten_vai_tro "Duy nhất"
        van_ban mo_ta_quyen_han "Phạm vi quyền hạn"
    }
    TAI_KHOAN {
        dinh_danh ma_tai_khoan "ĐD"
        van_ban ten_dang_nhap "Duy nhất (không phân biệt hoa thường)"
        van_ban mat_khau_xac_thuc "Thông tin xác thực"
        van_ban ho_ten "Họ tên nhân viên"
        trang_thai trang_thai "HOAT_DONG | BI_KHOA"
        thoi_diem thoi_diem_tao_cap_nhat "Thời điểm tạo / cập nhật"
    }
    NHOM_MON {
        dinh_danh ma_nhom_mon "ĐD"
        van_ban ten_nhom_mon "Duy nhất"
        so_nguyen thu_tu_hien_thi "Sắp xếp thực đơn"
        trang_thai trang_thai_hien_thi "HOAT_DONG | AN"
    }
    MON {
        dinh_danh ma_mon "ĐD"
        van_ban ten_mon "Duy nhất trên thực đơn đang bán"
        van_ban mo_ta "Mô tả món"
        tien_vnd gia_ban_hien_hanh "Nguyên dương (VND)"
        trang_thai tinh_trang "CON_MON | TAM_HET | NGUNG_BAN"
    }
    BAN {
        dinh_danh ma_ban "ĐD"
        van_ban khu_vuc_va_ten_ban "Duy nhất theo cặp (khu vực, tên bàn)"
        van_ban ma_qr_tinh "Duy nhất, định danh bàn"
        trang_thai tinh_trang_dung "DANG_DUNG | NGUNG_DUNG"
        trang_thai trang_thai_phuc_vu "Suy xuất từ lượt đang mở"
    }
    LUOT_PHUC_VU {
        dinh_danh ma_luot "ĐD"
        trang_thai trang_thai_luot "DANG_MO | DA_KET_THUC"
        thoi_diem thoi_diem_mo "Lúc phục vụ duyệt mở lượt"
        thoi_diem thoi_diem_dong "Lúc đóng lượt"
        van_ban ly_do_ket_thuc "Đã thu đủ | Không thu (rỗng/hủy hết)"
    }
    QUYEN_TRUY_CAP_LUOT {
        dinh_danh ma_quyen_luot "ĐD (thực thể yếu)"
        trang_thai trang_thai "HIEU_LUC | DA_THU_HOI"
        thoi_diem thoi_diem_cap_va_thu_hoi "Cấp theo đúng lượt, thu hồi khi đóng"
    }
    YEU_CAU_CHO_DUYET {
        dinh_danh ma_yeu_cau_tam "ĐD [TẠM] tra cứu kết quả gửi"
        trang_thai trang_thai "PENDING (xóa khi duyệt/hủy/hết hạn)"
        tien_vnd tong_tam_tinh "Tạm tính hiển thị (VND)"
        dinh_danh dinh_danh_trinh_duyet "Định danh phiên trình duyệt gửi yêu cầu"
        thoi_diem thoi_diem_gui_va_het_han "Thời điểm gửi & thời điểm hết hạn"
    }
    DONG_YEU_CAU_TAM {
        dinh_danh vi_tri_dong "ĐD cục bộ [YẾU / TẠM]"
        van_ban ten_mon_va_so_luong "Tên món đã thấy, số lượng nguyên dương"
        tien_vnd don_gia_xac_nhan "Giá xác nhận lúc gửi (VND)"
        van_ban ghi_chu "Ghi chú tự do"
    }
    DON_HANG {
        dinh_danh ma_don_hang "ĐD"
        van_ban ma_don_tra_cuu "Duy nhất (tra cứu CN-14)"
        trang_thai trang_thai_don "DANG_MO | CHO_THANH_TOAN | DA_THANH_TOAN | DA_HUY"
        thoi_diem thoi_diem_tao_va_hoan_tat "Mốc tra cứu CN-14 & đếm đơn CN-15"
    }
    LAN_GHI_NHAN_MON {
        dinh_danh ma_lan_ghi_nhan "ĐD (thực thể yếu)"
        trang_thai nguon_ghi_nhan "DA_DUYET | GOI_THEM"
        thoi_diem thoi_diem_ghi_nhan "Thời điểm lưu chính thức"
    }
    DONG_MON {
        dinh_danh ma_dong_mon "ĐD (thực thể yếu)"
        van_ban ten_mon_luc_dat "Bản sao tên món bảo toàn lịch sử"
        tien_vnd don_gia_chot "Bất biến sau chốt (QD-05)"
        so_nguyen so_luong_va_ghi_chu "Nguyên dương + ghi chú tự do"
        trang_thai trang_thai_dong "CONFIRMED | PREPARING | READY | SERVED | Chờ xử lý | Đã hủy"
        van_ban ly_do_khong_phuc_vu "Bắt buộc khi báo không thể phục vụ (QD-08)"
        thoi_diem moc_pha_che_va_giao "Pha chế bắt đầu / xong · Phục vụ giao"
        thoi_diem thoi_diem_tao "Thời điểm tạo dòng món"
    }
    DAU_VET_DONG_MON {
        dinh_danh ma_dau_vet "ĐD (thực thể yếu, chỉ ghi thêm)"
        van_ban loai_thay_doi "Sửa số lượng / ghi chú / Hủy / Báo hết / Xác nhận hủy"
        van_ban gia_tri_truoc_sau "Số lượng và ghi chú trước / sau"
        van_ban ly_do "Bắt buộc khi hủy hoặc báo không thể phục vụ"
        thoi_diem thoi_diem_va_nguon_tac_nhan "Thời điểm + Nhân viên XOR Khách thuộc lượt"
    }
    HOA_DON {
        dinh_danh ma_hoa_don "ĐD"
        van_ban ma_hoa_don_hien_thi "Duy nhất"
        trang_thai loai_va_tong_tien "TOAN_BO | TACH_RIENG · tổng tiền (VND)"
        trang_thai trang_thai_hd "CHO_THU | DA_THU | DA_HUY"
        thoi_diem thoi_diem_lap_va_huy "Thời điểm lập · thời điểm & lý do hủy trước thu"
    }
    MUC_THANH_TOAN {
        dinh_danh cap_hoa_don_dong_mon "ĐD (Liên kết N-M, tối đa 1 dòng/HĐ)"
        so_nguyen so_luong_phan_bo "Tổng phân bổ <= số lượng dòng món"
        tien_vnd don_gia_chot "Bản sao đơn giá đã chốt của Dòng món"
        tien_vnd thanh_tien "so_luong_phan_bo * don_gia_chot"
    }
    KHOAN_THU {
        dinh_danh ma_khoan_thu "ĐD"
        tien_vnd so_tien_thuc_thu "Khớp tổng tiền hóa đơn (VND)"
        trang_thai phuong_thuc "TIEN_MAT | CHUYEN_KHOAN"
        thoi_diem thoi_diem_thu "Căn cứ tính doanh thu (QD-11)"
    }
```

### Quy ước ký hiệu EER

- **Thực thể chính thức (viền đơn liền):** tồn tại bền vững trong dữ liệu nghiệp vụ chính thức.
- **Thực thể yếu & thực thể liên kết N–M (viền kép liền):** phụ thuộc tồn tại vào thực thể chủ sở hữu (`Quyền truy cập của khách theo lượt`, `Lần ghi nhận món vào đơn`, `Dòng món`, `Dấu vết thay đổi dòng món`, `Mục thanh toán của hóa đơn`).
- **Thực thể tạm thời (viền nét đứt màu vàng hổ phách):** tồn tại ngắn hạn kèm thời hạn hết hạn trước khi phục vụ duyệt, chưa phải đơn hàng chính thức (`Yêu cầu đặt món chờ duyệt`, `Dòng yêu cầu tạm`).
- **Nhãn thuộc tính ngữ nghĩa:** `ĐD` = định danh nghiệp vụ; `DN` = duy nhất; `TT` = trạng thái / tiến độ.
- **Ràng buộc đơn vai trò (không kiêm nhiệm, không kế thừa quyền):** mỗi `Tài khoản nội bộ` gắn với đúng một `Vai trò` (`Quản lý`, `Phục vụ`, `Pha chế`); `Phục vụ` bao gồm cả công việc thu ngân và `Quản lý` không mặc nhiên thao tác thay vai trò khác (`QD-02`).

---

## 2.2. Thực thể và quan hệ

### 2.2.1. Đặc tả 16 thực thể ngữ nghĩa

| Cụm | Thực thể nghiệp vụ | Phân loại | Thuộc tính ngữ nghĩa chính | Ý nghĩa và quy tắc nghiệp vụ | Đối chiếu |
| --- | --- | --- | --- | --- | --- |
| 1 | **Vai trò** | Mạnh | `mã vai trò` *(ĐD)*, `tên vai trò` *(DN)*, `mô tả quyền hạn` | Phân định tập quyền nghiệp vụ cố định cho nhân sự nội bộ: *Quản lý*, *Nhân viên phục vụ* (gồm cả thu ngân — POS/Cashier) và *Nhân viên pha chế*. | CN-10, CN-13 · QD-02 |
| 1 | **Tài khoản nội bộ** | Mạnh | `mã tài khoản` *(ĐD)*, `tên đăng nhập` *(DN, không phân biệt hoa thường)*, `mật khẩu xác thực`, `họ tên`, `trạng thái` (`HOAT_DONG` / `BI_KHOA`), `thời điểm tạo / cập nhật` | Tài khoản đăng nhập của nhân viên và quản lý (khách hàng không có tài khoản). Đăng xuất hoặc khóa tài khoản phải vô hiệu ngay phiên cũ; lịch sử giao dịch cũ luôn được bảo toàn (TC-13). | CN-10, CN-13 · QD-02 · TC-13, TC-14 |
| 2 | **Nhóm món** | Mạnh | `mã nhóm món` *(ĐD)*, `tên nhóm món` *(DN)*, `thứ tự hiển thị`, `trạng thái hiển thị` (`HOAT_DONG` / `AN`) | Phân loại đồ uống/món ăn để khách duyệt thực đơn nhanh khi quét QR và quản lý sắp xếp danh mục. | CN-01, CN-11 · QD-03 |
| 2 | **Món** | Mạnh | `mã món` *(ĐD)*, `tên món` *(DN trên thực đơn đang bán, không phân biệt hoa thường)*, `mô tả`, `giá bán hiện hành` *(VND, > 0)*, `tình trạng phục vụ` (`CON_MON` / `TAM_HET` / `NGUNG_BAN`) | Mặt hàng kinh doanh của quán. Món `TAM_HET` hoặc `NGUNG_BAN` không được đặt mới hoặc tăng số lượng; vẫn cho tạo lại tên của món đã ngừng bán. Món đã phát sinh giao dịch không xóa cứng khỏi lịch sử (QD-03). | CN-01, CN-11 · QD-03, QD-05 · TC-03, TC-14 |
| 3 | **Bàn** | Mạnh | `mã bàn` *(ĐD)*, `khu vực + tên/số bàn` *(DN theo khu vực)*, `mã QR tĩnh` *(DN)*, `tình trạng sử dụng` (`DANG_DUNG` / `NGUNG_DUNG`), `trạng thái phục vụ` *(suy từ lượt mở)* | Bàn phục vụ tại quán; mỗi bàn gắn 1 mã QR tĩnh duy nhất (theo PA02 FR-S02, tên bàn không trùng trong cùng khu vực). Không ngừng dùng bàn đang có lượt mở (TC-14). | CN-01, CN-12 · QD-01 · TC-01, TC-14 |
| 3 | **Lượt phục vụ** | Mạnh | `mã lượt` *(ĐD)*, `trạng thái lượt` (`DANG_MO` / `DA_KET_THUC`), `thời điểm mở`, `thời điểm kết thúc`, `lý do kết thúc` (`đã thu đủ` / `không thu`) | Một lần đón và phục vụ khách tại một bàn, tách biệt hoàn toàn lượt khách cũ với lượt khách mới trên cùng bàn (QD-01, TC-11). | CN-02, CN-12 · QD-01, QD-10 · TC-11, TC-12 |
| 3 | **Quyền truy cập của khách theo lượt** | Yếu | `mã quyền truy cập lượt` *(ĐD)*, `trạng thái` (`HIEU_LUC` / `DA_THU_HOI`), `thời điểm cấp`, `thời điểm thu hồi` | Định danh phiên truy cập trình duyệt của khách gắn với đúng 1 `Lượt phục vụ`. Một lượt có thể có nhiều khách cùng bàn; mọi quyền tự thu hồi khi lượt đóng (TC-11). | CN-01–CN-05, CN-12 · QD-01 · TC-05, TC-11 |
| 4 | **Yêu cầu đặt món chờ duyệt** | Tạm *(có thời hạn)* | `mã yêu cầu tạm` *(ĐD, tra cứu kết quả gửi)*, `trạng thái` (`PENDING`), `tổng tạm tính` *(VND)*, `định danh phiên trình duyệt`, `thời điểm gửi`, `thời điểm hết hạn` | Lưu tạm yêu cầu đặt món trước khi phục vụ xác minh khách thực tại bàn để chống đơn ảo/spam từ xa. Chưa là đơn chính thức và chưa gửi xuống màn hình pha chế (KDS); lưu ở bộ nhớ đệm có TTL tại Mục 4. | CN-02, CN-12 · QD-01, QD-04, QD-12 · TC-02, TC-19 |
| 4 | **Dòng yêu cầu tạm** | Yếu / Tạm | `vị trí dòng` *(ĐD cục bộ)*, `tên món đã xem`, `số lượng` *(> 0)*, `đơn giá xác nhận lúc gửi` *(VND)*, `ghi chú tự do` | Chi tiết từng món trong yêu cầu chờ duyệt; lưu đơn giá khách xác nhận lúc gửi để giữ nguyên khi chuyển thành `Dòng món` chính thức sau duyệt (QD-05). | CN-02 · QD-04, QD-05 · TC-02, TC-04 |
| 5 | **Đơn hàng** | Mạnh | `mã đơn hàng` *(ĐD)*, `mã đơn tra cứu` *(DN)*, `trạng thái đơn` (`DANG_MO` / `CHO_THANH_TOAN` / `DA_THANH_TOAN` / `DA_HUY`), `thời điểm tạo`, `thời điểm hoàn tất / hủy` | Tập hợp toàn bộ món chính thức trong một `Lượt phục vụ`. `thời điểm tạo` làm căn cứ tra cứu (CN-14); `thời điểm hoàn tất` khi `DA_THANH_TOAN` làm căn cứ đếm số đơn hoàn tất (CN-15). | CN-02–CN-09, CN-14, CN-15 · QD-01, QD-10, QD-11 |
| 5 | **Lần ghi nhận món vào đơn** | Yếu | `mã lần ghi nhận` *(ĐD)*, `nguồn ghi nhận` (`DA_DUYET` / `GOI_THEM`), `thời điểm ghi nhận chính thức` | Nhóm các món được gửi trong cùng một đợt (yêu cầu đầu sau khi phục vụ duyệt hoặc một lần gọi thêm trực tiếp), ghi nhận rõ nhân viên duyệt khi là đợt `DA_DUYET`; khóa kỹ thuật chống tạo trùng (`idempotency_key`) đặc tả ở Mục 4 (QD-12, TC-05, TC-19). | CN-02, CN-03, CN-12 · QD-04, QD-12 · TC-02, TC-05, TC-19 |
| 5 | **Dòng món** | Yếu | `mã dòng món` *(ĐD)*, `tên món lúc đặt`, `đơn giá đã chốt` *(VND, bất biến)*, `số lượng` *(> 0)*, `ghi chú tự do`, `trạng thái dòng món` (`CONFIRMED` → `PREPARING` → `READY` → `SERVED` \| `Chờ xử lý` \| `Đã hủy`), `lý do không thể phục vụ`, `mốc & người cập nhật pha/giao`, `thời điểm tạo` | Đơn vị theo dõi tiến độ và tính tiền độc lập cho từng món trong đợt đặt. Giữ bất biến đơn giá đã chốt và tên món lúc đặt; dòng đã hủy giữ nguyên lịch sử nhưng không tính tiền (QD-05–QD-08). | CN-02–CN-08 · QD-04–QD-08 · TC-04–TC-08 |
| 5 | **Dấu vết thay đổi dòng món** | Yếu | `mã dấu vết` *(ĐD, chỉ ghi thêm)*, `loại thay đổi` *(sửa SL / sửa ghi chú / hủy / báo hết / xác nhận hủy)*, `giá trị trước / sau`, `lý do`, `thời điểm thực hiện` | Lưu đầy đủ người thực hiện, thời điểm và lý do cho mọi thao tác điều chỉnh/hủy/báo không thể phục vụ trên dòng món chính thức (QD-07, QD-08, TC-07, TC-08). | CN-05, CN-07 · QD-07, QD-08 · TC-07, TC-08 |
| 6 | **Hóa đơn** | Mạnh | `mã hóa đơn` *(ĐD)*, `mã hóa đơn hiển thị` *(DN)*, `loại hóa đơn` (`TOAN_BO` / `TACH_RIENG`), `tổng tiền` *(VND)*, `trạng thái` (`CHO_THU` / `DA_THU` / `DA_HUY`), `thời điểm lập`, `thời điểm & lý do hủy` | Phiếu chốt thanh toán toàn bộ phần chưa trả hoặc tách riêng theo món/số lượng. Tối đa 01 hóa đơn `CHO_THU` mỗi đơn tại một thời điểm; có thể hủy trước thu để mở lại đơn (QD-09, QD-10, TC-09). | CN-09, CN-14, CN-15 · QD-09, QD-10 · TC-09, TC-18 |
| 6 | **Mục thanh toán của hóa đơn** | Liên kết N–M | `cặp (Hóa đơn, Dòng món)` *(ĐD)*, `số lượng phân bổ` *(> 0, ≤ chưa trả)*, `đơn giá đã chốt` *(VND)*, `thành tiền` *(VND)* | Tách quan hệ N–M giữa `Hóa đơn` và `Dòng món`, cho phép tách lẻ từng đơn vị trong dòng có số lượng ≥ 2 vào nhiều hóa đơn khác nhau mà không trùng đơn vị món (QD-09, TC-18). | CN-09 · QD-09, QD-10 · TC-18 |
| 6 | **Khoản thu** *(Giao dịch thanh toán)* | Mạnh | `mã khoản thu` *(ĐD)*, `số tiền thực thu` *(VND)*, `phương thức` (`TIEN_MAT` / `CHUYEN_KHOAN`), `thời điểm xác nhận thu` | Ghi nhận sự kiện phục vụ kiểm tra tiền thực nhận và xác nhận thu cho một `Hóa đơn`; khóa kỹ thuật chống thu trùng (`idempotency_key`) đặc tả ở Mục 4. `thời điểm xác nhận thu` là căn cứ duy nhất tổng hợp doanh thu theo khoảng ngày (QD-11, QD-12, TC-10, TC-16). | CN-09, CN-15 · QD-10–QD-12 · TC-10, TC-15, TC-16 |

### 2.2.2. Bội số, tính bắt buộc và ràng buộc của 25 quan hệ chính

| STT | Thực thể nguồn | Quan hệ nghiệp vụ | Thực thể đích | Bội số & bắt buộc (Nguồn : Đích) | Diễn giải ngữ nghĩa và ràng buộc toàn vẹn |
| :-: | --- | --- | --- | :-: | --- |
| 1 | `Vai trò` | gán vai trò | `Tài khoản nội bộ` | `1 : 0..*` | Một vai trò gán cho nhiều tài khoản; mỗi tài khoản có **đúng 1** vai trò duy nhất (ràng buộc đơn vai trò, không kiêm nhiệm, QD-02). |
| 2 | `Nhóm món` | phân loại | `Món` | `1 : 0..*` | Một nhóm món chứa không hoặc nhiều món; mỗi món bắt buộc thuộc đúng 1 nhóm món (QD-03). |
| 3 | `Bàn` | mở lượt | `Lượt phục vụ` | `1 : 0..*` | Một bàn có nhiều lượt theo lịch sử; mỗi lượt gắn đúng 1 bàn. **Ràng buộc động:** mỗi bàn có **tối đa 1** lượt đang mở (`DANG_MO`, QD-01). |
| 4 | `Tài khoản nội bộ` | Phục vụ duyệt mở | `Lượt phục vụ` | `1 : 0..*` | Mỗi lượt phục vụ do đúng 1 nhân viên vai trò *Phục vụ* kiểm tra khách thực và duyệt mở (CN-12, QD-01). |
| 5 | `Tài khoản nội bộ` | Phục vụ xác nhận đóng | `Lượt phục vụ` | `0..1 : 0..*` | Lượt đang mở chưa có người đóng (`0`); khi kết thúc (đã thu đủ hoặc đóng không thu), ghi đúng 1 nhân viên *Phục vụ* xác nhận đóng (`1`). |
| 6 | `Lượt phục vụ` | cấp quyền lượt | `Quyền truy cập của khách theo lượt` | `1 : 0..*` | Khi mở lượt từ yêu cầu đầu của khách thì cấp tối thiểu 1 quyền và có thể cấp thêm cho khách cùng bàn; tổng quát `0..*` để nhất quán với trường hợp lượt rỗng ở QD-10. Mọi quyền thu hồi khi lượt đóng (TC-11). |
| 7 | `Bàn` | gửi yêu cầu chờ duyệt | `Yêu cầu đặt món chờ duyệt` | `1 : 0..*` | Khi khách chưa có quyền tham gia lượt quét QR tại bàn đang dùng, yêu cầu tạm được gắn với đúng 1 bàn (cho phép nhiều khách cùng bàn gửi riêng trước khi duyệt, QD-04). |
| 8 | `Yêu cầu đặt món chờ duyệt` | gồm món tạm | `Dòng yêu cầu tạm` | `1 : 1..*` | Mỗi yêu cầu chờ duyệt phải có **ít nhất 1** dòng món với số lượng nguyên dương (QD-04, TC-02). |
| 9 | `Món` | tham chiếu món | `Dòng yêu cầu tạm` | `1 : 0..*` | Mỗi dòng tạm tham chiếu đúng 1 món còn phục vụ (`CON_MON`) tại thời điểm kiểm tra. |
| 10 | `Lượt phục vụ` | tạo đơn hàng | `Đơn hàng` | `1 : 0..1` | Mỗi lượt có tối đa 1 đơn hàng (`1..1` khi duyệt yêu cầu đầu; `0..1` khi lượt rỗng kết thúc không phát sinh đơn theo QD-10). Mỗi đơn thuộc đúng 1 lượt. |
| 11 | `Đơn hàng` | ghi nhận đợt món | `Lần ghi nhận món vào đơn` | `1 : 1..*` | Một đơn hàng chính thức có ít nhất 1 đợt ghi nhận (đợt duyệt đầu tiên và 0 hoặc nhiều đợt gọi thêm); mỗi đợt thuộc đúng 1 đơn hàng. |
| 12 | `Tài khoản nội bộ` | Phục vụ duyệt đợt món | `Lần ghi nhận món vào đơn` | `0..1 : 0..*` | Với đợt nguồn `DA_DUYET`, bắt buộc có đúng 1 nhân viên *Phục vụ* duyệt (`1`); với đợt nguồn `GOI_THEM` của khách trong lượt mở, không cần duyệt lại (`0`). |
| 13 | `Đơn hàng` | chứa dòng món | `Dòng món` | `1 : 1..*` | Một đơn hàng chính thức chứa ít nhất 1 dòng món; mỗi dòng món thuộc đúng 1 đơn hàng (giữ cạnh trực tiếp để tổng hợp tiền và đối chiếu hóa đơn của đơn). |
| 14 | `Lần ghi nhận món vào đơn` | tạo dòng món | `Dòng món` | `1 : 1..*` | Mỗi lần ghi nhận (duyệt hoặc gọi thêm) tạo ít nhất 1 dòng món; mỗi dòng món sinh từ đúng 1 lần ghi nhận. **Ràng buộc đồng nhất đường đi:** `Dòng món` bắt buộc thuộc cùng `Đơn hàng` với `Lần ghi nhận món vào đơn` đã tạo ra nó. |
| 15 | `Món` | đặt món | `Dòng món` | `1 : 0..*` | Mỗi dòng món tham chiếu đúng 1 món gốc và lưu bản sao `tên món lúc đặt`, `đơn giá đã chốt` (QD-05). Món đã có dòng món không bị xóa cứng (QD-03). |
| 16 | `Dòng món` | ghi dấu vết thay đổi | `Dấu vết thay đổi dòng món` | `1 : 0..*` | Một dòng món có 0 hoặc nhiều bản ghi dấu vết (chỉ ghi thêm) khi sửa số lượng/ghi chú, hủy hoặc báo không thể phục vụ. |
| 17 | `Tài khoản nội bộ` | nhân viên ghi dấu vết *(XOR)* | `Dấu vết thay đổi dòng món` | `0..1 : 0..*` | Ghi nhận Pha chế (báo không thể phục vụ) hoặc Phục vụ (hỗ trợ hủy theo yêu cầu khách). |
| 18 | `Quyền truy cập của khách theo lượt` | khách sửa/hủy *(XOR)* | `Dấu vết thay đổi dòng món` | `0..1 : 0..*` | Ghi nhận khách tự sửa/hủy khi còn `CONFIRMED` hoặc xác nhận hủy món chờ xử lý. **Ràng buộc XOR:** mỗi bản ghi dấu vết bắt buộc có đúng 1 tác nhân — hoặc `Tài khoản nội bộ`, hoặc `Quyền truy cập của khách theo lượt`. |
| 19 | `Đơn hàng` | xuất hóa đơn | `Hóa đơn` | `1 : 0..*` | Một đơn hàng có 0 hóa đơn (chưa thu hoặc hủy hết — TC-12), 1 hóa đơn (trả trọn) hoặc nhiều hóa đơn (tách trả riêng); tại mỗi thời điểm có **tối đa 1** hóa đơn `CHO_THU`. |
| 20 | `Tài khoản nội bộ` | Phục vụ lập hóa đơn | `Hóa đơn` | `1 : 0..*` | Mỗi hóa đơn bắt buộc do đúng 1 nhân viên *Phục vụ* chốt lập (CN-09, QD-10). |
| 21 | `Tài khoản nội bộ` | Phục vụ hủy hóa đơn chờ | `Hóa đơn` | `0..1 : 0..*` | Hóa đơn `CHO_THU` hoặc `DA_THU` chưa có người hủy (`0`); nếu hủy trước khi thu tiền (`DA_HUY`), ghi đúng 1 nhân viên *Phục vụ* thực hiện hủy (`1`, có thể khác người lập). |
| 22 | `Hóa đơn` | gồm mục thanh toán | `Mục thanh toán của hóa đơn` | `1 : 1..*` | Mỗi hóa đơn chốt thanh toán phải có ít nhất 1 mục thanh toán với tổng tiền dương (QD-10). |
| 23 | `Dòng món` | tách trả theo số lượng | `Mục thanh toán của hóa đơn` | `1 : 0..*` | Một dòng món có thể chia vào nhiều hóa đơn riêng (mỗi cặp `(Hóa đơn, Dòng món)` xuất hiện tối đa 1 lần). **Hai ràng buộc toàn vẹn:** (1) mọi `Dòng món` trong `Mục thanh toán` phải thuộc đúng `Đơn hàng` của `Hóa đơn` đó; (2) tổng `số lượng phân bổ` trên mọi hóa đơn `CHO_THU` và `DA_THU` luôn ≤ `số lượng` hiệu lực của dòng món đó (QD-09, TC-18). |
| 24 | `Hóa đơn` | xác nhận thu | `Khoản thu` | `1 : 0..1` | Hóa đơn `CHO_THU` hoặc `DA_HUY` chưa có khoản thu (`0`); hóa đơn `DA_THU` gắn **đúng 1** khoản thu (`1`), chống thu trùng hai lần (QD-12, TC-10). |
| 25 | `Tài khoản nội bộ` | Phục vụ xác nhận thu | `Khoản thu` | `1 : 0..*` | Mỗi khoản thu bắt buộc ghi nhận đúng 1 nhân viên *Phục vụ* đã kiểm tra tiền mặt/chuyển khoản và bấm xác nhận thu (QD-10). |

*(Lưu ý về tác nhân tiến độ trên `Dòng món`: theo `QD-06` và `TC-06`, thao tác bắt đầu pha gắn với 0..1 nhân viên Pha chế và thao tác xác nhận giao gắn với 0..1 nhân viên Phục vụ; để sơ đồ tổng thể giữ gọn gàng dễ đọc, hai tham chiếu này được thể hiện ở thuộc tính mốc & người cập nhật của `Dòng món` thay vì vẽ thêm hai dây phụ cắt ngang sơ đồ.)*

---

## 2.3. Quy tắc nghiệp vụ và giả định

### 2.3.1. Định danh bàn qua mã QR và cô lập quyền theo Lượt phục vụ (`QD-01`, `TC-01`, `TC-05`, `TC-11`, `TC-14`)

- **QR chỉ định danh bàn, không tự cấp quyền:** Mỗi `Bàn` có 1 `mã QR tĩnh` duy nhất. Khi khách quét mã, hệ thống chỉ xác định bàn mục tiêu và kiểm tra bàn đang `DANG_DUNG`. QR sai hoặc bàn `NGUNG_DUNG` bị từ chối và không tự chuyển sang bàn khác (TC-01). Không cho chuyển bàn sang `NGUNG_DUNG` khi còn `Lượt phục vụ` đang `DANG_MO` (TC-14).
- **Quyền khách gắn chặt với Lượt phục vụ:** Biết mã QR hoặc thấy bàn đang có khách không tự cấp quyền xem đơn hay gọi thêm. Quyền khách được biểu diễn bằng thực thể yếu `Quyền truy cập của khách theo lượt` gắn đúng 1 `Lượt phục vụ`.
- **Nhiều khách chung bàn & cô lập lượt cũ – lượt mới:** Nhiều thiết bị cùng bàn có thể gửi yêu cầu riêng hoặc cùng tham gia một `Lượt phục vụ`, các món hợp lệ đều ghi vào cùng `Đơn hàng` qua các `Lần ghi nhận món vào đơn` riêng biệt mà không ghi đè nhau (TC-05). Khi Lượt A đóng (`DA_KET_THUC`), mọi `Quyền truy cập của khách theo lượt` của Lượt A bị thu hồi (`DA_THU_HOI`); khi Lượt B mở sau đó trên cùng bàn, trang của khách Lượt A hoàn toàn không xem hoặc đặt thêm được vào đơn Lượt B, và khách Lượt B không tra cứu được đơn Lượt A (TC-11).

### 2.3.2. Vòng đời Yêu cầu đặt món chờ duyệt (`PENDING`) và chuyển thành Đơn chính thức (`QD-01`, `QD-04`, `QD-05`, `QD-12`, `TC-02`, `TC-03`, `TC-19`)

```mermaid
flowchart TD
    A["Khách quét QR (chưa có quyền lượt) — Gửi yêu cầu (≥ 1 món)"] --> B{"Kiểm tra thực đơn và giá hiển thị"}
    B -->|Món hết, ngừng bán hoặc giá đổi| R1["Từ chối cả lượt gửi - Yêu cầu chỉnh hoặc xác nhận lại"]
    B -->|Hợp lệ| P["YEU_CAU_CHO_DUYET - Trạng thái PENDING (Redis TTL), chưa chuyển KDS"]

    P -->|Khách hủy trước duyệt| C1["Xóa khỏi Redis - Không tạo Lượt hoặc Đơn"]
    P -->|Quá hạn TTL| C2["Tự giải phóng khỏi Redis - Báo khách kiểm tra hoặc gửi lại"]
    P -->|Phục vụ kiểm tra khách thực và duyệt| V{"Kiểm tra lại món còn và trạng thái bàn"}

    V -->|Món vừa hết hoặc đơn đang CHO_THANH_TOAN| R2["Từ chối duyệt cả lượt - Nêu rõ lý do (TC-03)"]
    V -->|Bàn chưa có lượt mở| DB1["Giao dịch chính thức: Mở LUOT_PHUC_VU, cấp QUYEN_TRUY_CAP_LUOT, tạo DON_HANG, LAN_GHI_NHAN_MON (DA_DUYET) và DONG_MON (CONFIRMED, giữ giá xác nhận)"]
    V -->|Bàn đã có lượt và đơn DANG_MO - TC-05| DB2["Giao dịch chính thức: Gộp vào DON_HANG đang mở qua LAN_GHI_NHAN_MON (DA_DUYET) và cấp QUYEN_TRUY_CAP_LUOT"]
    DB1 -->|Lưu chính thức thất bại| ERR["Giữ nguyên bản tạm Redis - Không chuyển KDS (TC-19)"]
    DB2 -->|Lưu chính thức thất bại| ERR
    DB1 -->|Lưu chính thức thành công| OK["Xóa bản tạm Redis - Chuyển DONG_MON sang quầy pha chế"]
    DB2 -->|Lưu chính thức thành công| OK
```

1. **Chưa là đơn chính thức khi còn `PENDING`:** chỉ lưu tạm trong bộ nhớ đệm Redis có TTL; khách chỉ thấy trạng thái chờ xác nhận, màn hình pha chế (KDS) chưa hiển thị món tạm (TC-02).
2. **Giữ nguyên đơn giá khách xác nhận lúc gửi:** `Dòng yêu cầu tạm` lưu `đơn giá xác nhận lúc gửi`; khi duyệt, `Dòng món` chính thức kế thừa nguyên mức giá này (QD-05). Nếu giá đã đổi trước khi gửi, buộc khách xác nhận lại giá mới (TC-04).
3. **Chống duyệt trùng & đảm bảo thứ tự lưu trước – xóa sau:** ràng buộc tối đa 1 lượt mở/bàn kết hợp đối chiếu định danh yêu cầu (`mã yêu cầu tạm` → khóa chống trùng `idempotency_key` ở Mục 4) bảo đảm hai phục vụ duyệt đồng thời chỉ tạo 1 lượt, 1 đơn và không nhân đôi dòng món. Nếu lưu chính thức lỗi thì không xóa bản tạm Redis và không phát sự kiện xuống KDS (TC-19).

### 2.3.3. Gọi thêm món, tách bạch 3 chiều trạng thái và điều chỉnh/xử lý ngoại lệ (`QD-04`–`QD-08`, `TC-04`–`TC-08`)

- **Gọi thêm món vào đơn đang mở:** Khách có `Quyền truy cập của khách theo lượt` hợp lệ (lượt `DANG_MO`, đơn `DANG_MO`) gọi thêm không cần duyệt lại; hệ thống kiểm tra món và giá hiện hành rồi tạo `Lần ghi nhận món vào đơn` loại `GOI_THEM` cùng các `Dòng món` mới vào cùng `Đơn hàng`. Nếu giá món đã đổi so với lần đặt trước, dòng mới lưu giá mới còn các dòng cũ giữ nguyên đơn giá đã chốt (QD-05, TC-04). Mỗi dòng có tiến độ riêng để không làm thay đổi trạng thái món đã giao (QD-06).
- **Tách bạch 3 chiều trạng thái cốt lõi (cùng hai trạng thái ngoại lệ trên `Dòng món`):**

| Chiều trạng thái | Thực thể mang trạng thái | Tập giá trị / Chuyển đổi hợp lệ | Quy định |
| --- | --- | --- | --- |
| **1. Yêu cầu chờ duyệt** | `Yêu cầu đặt món chờ duyệt` | `PENDING` (xóa khi duyệt thành công, khách hủy trước duyệt hoặc hết hạn) | QD-01, QD-06 |
| **2a. Dòng món — Tiến độ chuẩn** *(1 chiều, không bỏ bước/quay ngược)* | `Dòng món` *(thuộc tính `trạng thái dòng món`)* | `CONFIRMED` (Chờ pha chế) → `PREPARING` (Đang pha chế) → `READY` (Đã pha xong) → `SERVED` (Đã giao) | QD-06, TC-06 |
| **2b. Dòng món — Ngoại lệ xử lý** *(cùng thuộc tính trạng thái, lưu vết tại `Dấu vết thay đổi dòng món`)* | `Dòng món` | Hủy khi còn `CONFIRMED` và đơn `DANG_MO` → `Đã hủy`; hoặc Pha chế báo không thể phục vụ kèm lý do (khi `CONFIRMED`/`PREPARING`) → `Chờ xử lý` → khách xác nhận hủy → `Đã hủy` *(mã kỹ thuật đề xuất ở Mục 4: `PENDING_ACTION`, `CANCELLED`)* | QD-07, QD-08, TC-07, TC-08 |
| **3. Thanh toán** | `Đơn hàng` & `Hóa đơn` | Đơn hàng: `DANG_MO` ↔ `CHO_THANH_TOAN` → `DA_THANH_TOAN` *(hoặc `DA_HUY`)*; Hóa đơn: `CHO_THU` → `DA_THU` \| `DA_HUY` | QD-09, QD-10, TC-09, TC-10 |

- **Điều kiện sửa, hủy và báo không thể phục vụ:** Sửa số lượng giữ nguyên đơn giá đã chốt (tăng số lượng phải kiểm tra món còn `CON_MON`). Khi Pha chế đã bắt đầu pha (`PREPARING`), chặn sửa/hủy thông thường (TC-07). Khi có món ở trạng thái `Chờ xử lý` (do Pha chế báo không thể phục vụ kèm lý do bắt buộc), hệ thống không tự đổi món và chặn chốt thanh toán cho tới khi khách xác nhận hủy dòng đó; muốn đổi món thì đặt dòng mới theo giá hiện hành (QD-08, TC-08).

### 2.3.4. Quan hệ giữa Hóa đơn thanh toán riêng với số lượng Dòng món, đóng lượt và doanh thu (`QD-09`–`QD-11`, `TC-09`, `TC-10`, `TC-12`, `TC-15`, `TC-16`, `TC-18`)

Để hỗ trợ nhiều khách chung bàn trả riêng theo từng món hoặc chia lẻ ngay trên một `Dòng món` có số lượng ≥ 2 (ví dụ dòng `2 ly Cà phê × 30.000đ` tách trả 1 ly ở Hóa đơn 1, 1 ly ở Hóa đơn 2), quan hệ N–M giữa `Hóa đơn` và `Dòng món` được tách bằng thực thể liên kết **`Mục thanh toán của hóa đơn`**:

```mermaid
flowchart LR
    DH["DON_HANG D01 - Tổng tính tiền: 95.000đ"]
    DM1["DONG_MON 1: Cà phê (SL = 2, giá chốt 30.000đ, SERVED)"]
    DM2["DONG_MON 2: Trà đào (SL = 1, giá chốt 35.000đ, SERVED)"]

    CT1["Mục thanh toán 1a (SL = 1, 30.000đ)"]
    CT2["Mục thanh toán 1b (SL = 1, 30.000đ)"]
    CT3["Mục thanh toán 2 (SL = 1, 35.000đ)"]

    HD1["HOA_DON HD01 (TACH_RIENG) - 30.000đ (DA_THU)"]
    HD2["HOA_DON HD02 (TACH_RIENG) - 65.000đ (DA_THU)"]

    GD1["KHOAN_THU KT01 - 30.000đ (Chuyển khoản) - Lượt vẫn DANG_MO"]
    GD2["KHOAN_THU KT02 - 65.000đ (Tiền mặt) - Đủ điều kiện đóng lượt"]

    DH --> DM1
    DH --> DM2
    DM1 -->|1 ly cho HĐ 1| CT1
    CT1 --> HD1
    HD1 --> GD1
    DM1 -->|1 ly còn lại cho HĐ 2| CT2
    CT2 --> HD2
    DM2 -->|1 ly cho HĐ 2| CT3
    CT3 --> HD2
    HD2 --> GD2
```

1. **Bất biến bảo toàn đơn vị món:** Với mỗi `Dòng món` chưa hủy, tại mọi thời điểm:

   $$
   \sum_{\text{HĐ} \in \lbrace \text{chờ thu}, \text{đã thu} \rbrace} \text{số lượng phân bổ}(\text{HĐ}, \text{Dòng món}) \le \text{số lượng}(\text{Dòng món})
   $$

   Số lượng còn có thể tách trả bằng `số lượng` trừ tổng đã phân bổ trên các hóa đơn `CHO_THU` và `DA_THU` (hóa đơn `DA_HUY` không tính). **Ràng buộc đồng nhất đơn hàng:** mọi `Dòng món` xuất hiện trong `Mục thanh toán của hóa đơn` bắt buộc thuộc đúng `Đơn hàng` của `Hóa đơn` đó. Món đã thanh toán vẫn lưu nguyên trong lịch sử đơn hàng và không cho sửa hoặc thu lại (QD-09, TC-18).
2. **Chốt hóa đơn & khóa thao tác tạm thời:** Chỉ lập hóa đơn (`CHO_THU`) cho các đơn vị thuộc `Dòng món` đã `SERVED`, chưa hủy, khi toàn đơn không còn dòng `Chờ xử lý` và số tiền cần thu dương. Mỗi `Đơn hàng` có **tối đa 01 `Hóa đơn` `CHO_THU`** tại một thời điểm; trong thời gian chờ thu, đơn ở trạng thái `CHO_THANH_TOAN` khóa gọi thêm/sửa/hủy. Trước khi thu, phục vụ có thể hủy hóa đơn chờ (`DA_HUY`) để mở lại phần chưa trả (QD-10, TC-09).
3. **Thu một phần, thu phần cuối và lượt không thu tiền:**
   - **Thu riêng chưa hết:** sinh `Khoản thu`, hóa đơn sang `DA_THU`, `Đơn hàng` quay về `DANG_MO`, `Lượt phục vụ` giữ `DANG_MO` (TC-10, TC-18).
   - **Thu phần cuối đủ điều kiện:** khi mọi dòng chưa hủy đều `SERVED`, không còn dòng `Chờ xử lý`, **không còn `Yêu cầu đặt món chờ duyệt` của bàn** và toàn bộ số lượng tính tiền đã thu đủ → xác nhận `Khoản thu` cuối đồng thời chuyển `Đơn hàng` → `DA_THANH_TOAN` (ghi `thời điểm hoàn tất`), đóng `Lượt phục vụ` → `DA_KET_THUC` (`đã thu đủ`) và thu hồi mọi `Quyền truy cập của khách theo lượt` (QD-10, TC-10).
   - **Lượt rỗng hoặc toàn món hủy:** kết thúc lượt với lý do `không thu`, không tạo `Hóa đơn` hay `Khoản thu`; nếu đã có `Đơn hàng` thì chuyển `DA_HUY`, không cộng doanh thu hay số đơn hoàn tất (TC-12).
4. **Doanh thu và số đơn hoàn tất (`QD-11`, `TC-15`, `TC-16`):** Doanh thu cộng `so_tien_thuc_thu` của các `Khoản thu` theo `thoi_diem_thu` (giờ Việt Nam, kể cả hóa đơn riêng của bàn còn mở). Số đơn hoàn tất đếm `Đơn hàng` ở trạng thái `DA_THANH_TOAN` theo `thoi_diem_hoan_tat`, mỗi đơn chỉ đếm đúng 1 lần dù tách nhiều hóa đơn.

### 2.3.5. Phạm vi, điểm khác biệt giữa PA01 – PA02 và các giả định cần chốt

Đối chiếu giữa *Project Proposal (PA01)* và *Báo cáo phân tích (PA02)* (theo yêu cầu ghi nhận tại tham-chieu/README.md):

- **Các điểm PA02 và đối chiếu nhóm đã làm rõ hơn PA01 (đã tích hợp vào EER):**
  1. `Bàn` có thêm thuộc tính `khu vực` và ràng buộc tên bàn không trùng trong cùng khu vực (`PA02 · FR-S02`).
  2. `Món` áp dụng ràng buộc `tên món` duy nhất trên toàn thực đơn đối với các món chưa ngừng bán (không phân biệt hoa thường, cho phép tạo lại tên của món đã ngừng bán), thống nhất với chỉ mục `uq_dishes_name_active` ở Mục 4.
  3. Khẳng định không tách thêm vai trò Thu ngân: `Phục vụ` bao gồm cả công việc thu ngân (`PA02 · Mục 3.1`), khớp với quy ước chung PA03.
  4. Khẳng định bản đầu **không** đưa vào thực thể `Tùy chọn / Topping có cấu trúc (Modifier)`, `Chuyển bàn`, `Chi nhánh`, `Kho`, `Khuyến mãi / Phụ phí`, `Mua mang đi / Giao hàng`, `Hóa đơn điện tử`, `Hoàn tiền` hay xác thực ngân hàng tự động (`PA02 · Mục 2.5`). Yêu cầu riêng của khách lưu bằng ghi chú tự do trên `Dòng món`.
- **Các điểm mở từ PA02 giữ dưới dạng giả định để nhóm thống nhất trước khi cài đặt:**
  - `Q-C01` (*cách cấp quyền cho khách thứ hai vào bàn đã mở lượt*): mô hình biểu diễn bằng thực thể yếu `Quyền truy cập của khách theo lượt` gắn với `Lượt phục vụ` (cho phép nhiều quyền trên 1 lượt), không khóa cứng cơ chế cấp phát cụ thể.
  - *Trường hợp lượt rỗng (`QD-10`):* lượt không có đơn hàng (`0` đơn, `0` quyền truy cập) chỉ phát sinh nếu hệ thống cho phép phục vụ mở lượt thủ công không qua yêu cầu đầu; do đó EER đặt tổng quát `Lượt phục vụ (1) : (0..1) Đơn hàng` và `Lượt phục vụ (1) : (0..*) Quyền truy cập của khách theo lượt`. Nếu nhóm chốt mọi lượt đều sinh từ duyệt yêu cầu đầu thì cả hai quan hệ đều trở thành bắt buộc (`1 : 1` và `1 : 1..*`).
  - `Q-C02` (*TTL của `Yêu cầu đặt món chờ duyệt`*): đặt là cấu hình (Mục 4 đề xuất 900 giây / 15 phút).
  - `Q-C03` (*sửa trực tiếp yêu cầu `PENDING`*): mô hình chỉ hỗ trợ khách hủy yêu cầu tạm trước duyệt rồi gửi lại theo `QD-07`.
  - `Q-C06` (*định danh khách trong `Dấu vết thay đổi dòng món`*): dùng ràng buộc `XOR` giữa `Tài khoản nội bộ` và `Quyền truy cập của khách theo lượt` để truy vết khách không đăng nhập.

---

## 2.4. Đối chiếu

### 2.4.1. Kiểm chứng trên kịch bản xuyên suốt của nhóm

Đối chiếu kịch bản nghiệp vụ xuyên suốt *(khách đặt 2 ly cà phê → phục vụ duyệt → pha chế & giao → tách trả riêng 1 ly → trả nốt 1 ly cuối và đóng bàn)*:

| Bước | Sự kiện nghiệp vụ | Thực thể được tạo / cập nhật | Quy định & TC |
| :-: | --- | --- | --- |
| **1** | Khách quét QR Bàn 04 xem thực đơn | Đọc `Bàn` *(Bàn 04, `DANG_DUNG`, chưa có lượt mở)*, `Nhóm món` và `Món` *(Cà phê: `30.000đ`, `CON_MON`)*. | QD-01, QD-03 · TC-01 |
| **2** | Khách đặt 2 ly Cà phê | Tạo `Yêu cầu đặt món chờ duyệt` *(`PENDING`, TTL)* gắn Bàn 04 + `Dòng yêu cầu tạm` *(`SL=2`, `đơn giá xác nhận=30.000đ`)*. Chưa tạo `Lượt phục vụ`, `Đơn hàng`, `Dòng món`; KDS chưa thấy món. | QD-01, QD-04, QD-05 · TC-02 |
| **3** | Phục vụ kiểm tra khách thực tại Bàn 04 và bấm duyệt | Kiểm tra lại `Món` còn `CON_MON`; trong giao dịch chính thức: mở `Lượt phục vụ` *(`DANG_MO`, ghi NV duyệt)* → cấp `Quyền truy cập của khách theo lượt` *(`HIEU_LUC`)* → tạo `Đơn hàng` *(`DANG_MO`)* → tạo `Lần ghi nhận món vào đơn` *(`DA_DUYET`, ghi NV duyệt)* → tạo `Dòng món #1` *(`SL=2`, `đơn giá chốt=30.000đ`, `CONFIRMED`)*. Lưu chính thức thành công mới xóa bản tạm và chuyển KDS. | QD-01, QD-05, QD-12 · TC-02, TC-19 |
| **4** | Pha chế cập nhật bắt đầu và pha xong | Cập nhật `Dòng món #1`: `CONFIRMED` → `PREPARING` *(ghi NV pha chế & mốc bắt đầu)* → `READY` *(ghi mốc pha xong)*. Khóa sửa/hủy thông thường từ mốc `PREPARING`. | QD-06, QD-07 · TC-06, TC-07 |
| **5** | Phục vụ giao 2 ly ra Bàn 04 và xác nhận | Cập nhật `Dòng món #1`: `READY` → `SERVED` *(ghi NV phục vụ & mốc giao)*. | QD-06 · TC-06 |
| **6** | Khách yêu cầu tách trả riêng 1 ly | Phục vụ lập `Hóa đơn #1` *(`TACH_RIENG`, `CHO_THU`, `30.000đ`)* + `Mục thanh toán` *(`Dòng món #1`, `SL phân bổ=1`, `30.000đ`)*; `Đơn hàng` sang `CHO_THANH_TOAN`. Xác nhận thu tiền → tạo `Khoản thu #1` *(`30.000đ`, NV thu, thời điểm thu)*, đổi `Hóa đơn #1` → `DA_THU`. Do `Dòng món #1` còn 1 ly chưa thu, `Đơn hàng` về `DANG_MO`, `Lượt phục vụ` vẫn `DANG_MO`. | QD-09, QD-10 · TC-10, TC-18 |
| **7** | Khách trả nốt 1 ly còn lại và kết thúc lượt | Phục vụ lập `Hóa đơn #2` *(`30.000đ`)* + `Mục thanh toán` *(`SL phân bổ=1`)*; xác nhận thu tạo `Khoản thu #2` *(`30.000đ`)*, đổi `Hóa đơn #2` → `DA_THU`. Kiểm tra 2/2 ly đã `SERVED` và trả đủ (`60.000đ`), không còn món `Chờ xử lý` hay yêu cầu `PENDING` → chuyển `Đơn hàng` → `DA_THANH_TOAN` *(ghi thời điểm hoàn tất)*, đóng `Lượt phục vụ` → `DA_KET_THUC` *(`đã thu đủ`, ghi NV đóng)*, thu hồi `Quyền truy cập của khách theo lượt`. Doanh thu: `60.000đ` (2 khoản thu); số đơn hoàn tất tăng thêm `1`. | QD-09–QD-11 · TC-10, TC-11, TC-16, TC-18 |

### 2.4.2. Ma trận truy vết thực thể với CN, QD và TC

| Mã CN | Tên chức năng | Thực thể quan niệm tham gia | QD & TC đối chiếu |
| :-: | --- | --- | --- |
| **CN-01** | Truy cập bàn và xem thực đơn qua QR | `Bàn`, `Nhóm món`, `Món` | QD-01, QD-03 · TC-01 |
| **CN-02** | Chọn món và gửi yêu cầu đặt món | `Bàn`, `Món`, `Yêu cầu đặt món chờ duyệt`, `Dòng yêu cầu tạm`, `Lượt phục vụ`, `Đơn hàng`, `Lần ghi nhận món vào đơn`, `Dòng món` | QD-01, QD-03–05, QD-12 · TC-02–05, TC-19 |
| **CN-03** | Gọi thêm món | `Quyền truy cập của khách theo lượt`, `Lượt phục vụ`, `Đơn hàng`, `Lần ghi nhận món vào đơn`, `Món`, `Dòng món` | QD-01, QD-03–05, QD-10, QD-12 · TC-02–05 |
| **CN-04** | Xem đơn và tiến độ món | `Quyền truy cập của khách theo lượt`, `Lượt phục vụ`, `Đơn hàng`, `Dòng món`, `Mục thanh toán của hóa đơn`, `Hóa đơn` | QD-01, QD-06, QD-08, QD-09 · TC-06, TC-11 |
| **CN-05** | Điều chỉnh hoặc hủy món đã đặt | `Yêu cầu đặt món chờ duyệt`, `Đơn hàng`, `Dòng món`, `Dấu vết thay đổi dòng món`, `Quyền truy cập của khách theo lượt`, `Tài khoản nội bộ` | QD-05–08, QD-10, QD-12 · TC-07, TC-08, TC-17 |
| **CN-06** | Tiếp nhận và cập nhật tiến độ pha chế | `Đơn hàng`, `Lần ghi nhận món vào đơn`, `Dòng món`, `Tài khoản nội bộ`, `Vai trò` | QD-02, QD-06, QD-07, QD-12 · TC-06, TC-07, TC-17 |
| **CN-07** | Báo món không thể phục vụ | `Dòng món`, `Dấu vết thay đổi dòng món`, `Tài khoản nội bộ`, `Vai trò` | QD-02, QD-06, QD-08, QD-12 · TC-08 |
| **CN-08** | Theo dõi và xác nhận giao nước | `Bàn`, `Lượt phục vụ`, `Đơn hàng`, `Dòng món`, `Tài khoản nội bộ` | QD-02, QD-06, QD-12 · TC-06, TC-17 |
| **CN-09** | Kiểm tra đơn, tách hóa đơn và ghi nhận thanh toán | `Đơn hàng`, `Dòng món`, `Hóa đơn`, `Mục thanh toán của hóa đơn`, `Khoản thu`, `Tài khoản nội bộ`, `Lượt phục vụ`, `Bàn` | QD-02, QD-08–10, QD-12 · TC-09, TC-10, TC-12, TC-17, TC-18 |
| **CN-10** | Đăng nhập và đăng xuất | `Vai trò`, `Tài khoản nội bộ` | QD-02 · TC-13 |
| **CN-11** | Quản lý thực đơn và giá bán | `Nhóm món`, `Món`, `Tài khoản nội bộ`, `Vai trò` | QD-02, QD-03, QD-05 · TC-03, TC-04, TC-14 |
| **CN-12** | Quản lý bàn, mã QR và lượt phục vụ | `Bàn`, `Yêu cầu đặt món chờ duyệt`, `Lượt phục vụ`, `Quyền truy cập của khách theo lượt`, `Lần ghi nhận món vào đơn`, `Tài khoản nội bộ` | QD-01, QD-02, QD-10, QD-12 · TC-01, TC-02, TC-10–12, TC-14, TC-19 |
| **CN-13** | Quản lý tài khoản và quyền nhân viên | `Vai trò`, `Tài khoản nội bộ` | QD-02 · TC-13, TC-14 |
| **CN-14** | Tra cứu đơn hàng | `Bàn`, `Lượt phục vụ`, `Đơn hàng`, `Dòng món`, `Hóa đơn`, `Khoản thu` | QD-02, QD-05, QD-10, QD-11 · TC-15 |
| **CN-15** | Thống kê doanh thu | `Đơn hàng`, `Hóa đơn`, `Khoản thu` | QD-02, QD-09, QD-11 · TC-15, TC-16 |

### 2.4.3. Bảng đối chiếu với Mục 4 *(Thiết kế dữ liệu)*, Mục 3 *(Thiết kế kiến trúc)* và Phụ lục *(Giao diện)*

| Thực thể quan niệm (Mục 2) | Ánh xạ nơi lưu ở Mục 4 | Ghi chú đối chiếu |
| --- | --- | --- |
| `Vai trò` | `roles` | Khớp 1–1; 3 vai trò độc lập (`ADMIN`, `WAITER`, `BARISTA` là mã đề xuất ở Mục 4). |
| `Tài khoản nội bộ` | `users` | Khớp 1–1; vô hiệu hóa phiên khi đăng xuất/khóa được hiện thực hóa bằng `token_version` ở tầng vật lý Mục 4 (không tách bảng phiên). |
| `Nhóm món` | `categories` | Khớp 1–1. |
| `Món` | `dishes` | Khớp 1–1; tên món duy nhất không phân biệt hoa thường trên toàn thực đơn đang bán (`uq_dishes_name_active`); không xóa cứng món đã có giao dịch (chuyển `DISCONTINUED`). |
| `Bàn` | `tables` | Khớp 1–1; dùng chung cặp duy nhất `(khu vực, tên bàn)` theo PA02 FR-S02; trạng thái phục vụ suy từ `table_sessions`. |
| `Lượt phục vụ` | `table_sessions` | Khớp 1–1; bảo đảm tối đa 1 lượt mở/bàn bằng partial unique index ở Mục 4. |
| `Quyền truy cập của khách theo lượt` | `session_tokens` | Khớp 1–1; EER ghi `1 : 0..*` để bao phủ tổng quát trường hợp lượt rỗng (`QD-10`), còn sơ đồ Mục 4 nhấn mạnh `1 : 1..*` cho luồng mở từ yêu cầu đầu. |
| `Yêu cầu đặt món chờ duyệt` *(tạm)* | Redis `pending_req:{request_id}` | Khớp 1–1; TTL đề xuất 900 giây cần nhóm chốt theo `Q-C02`. |
| `Dòng yêu cầu tạm` *(tạm)* | Redis `pending_req.items[]` | Khớp 1–1; giữ `unit_price` khách xác nhận lúc gửi. |
| `Đơn hàng` | `orders` | Khớp 1–1 (`1 : 0..1` với `table_sessions`); cột kỹ thuật `version` thuộc tầng vật lý Mục 4. |
| `Lần ghi nhận món vào đơn` | `order_batches` | Khớp 1–1 (`DA_DUYET` ↔ `APPROVED_REQUEST`, `GOI_THEM` ↔ `ADD_ON`); cột kỹ thuật chống trùng `idempotency_key` thuộc tầng vật lý Mục 4. |
| `Dòng món` | `order_items` | Khớp 1–1; lưu `tên món lúc đặt`, `đơn giá đã chốt` và trạng thái dòng món (`CONFIRMED`/`PREPARING`/`READY`/`SERVED`, cùng hai trạng thái ngoại lệ `Chờ xử lý` ↔ `PENDING_ACTION`, `Đã hủy` ↔ `CANCELLED`); cột kỹ thuật `version` thuộc tầng vật lý Mục 4. |
| `Dấu vết thay đổi dòng món` | `order_item_logs` | Khớp 1–1; dùng chung ràng buộc `XOR` giữa tác nhân Nhân viên và Khách thuộc lượt. |
| `Hóa đơn` | `invoices` | Khớp 1–1 (`TOAN_BO` ↔ `FULL`, `TACH_RIENG` ↔ `SPLIT`; `CHO_THU` ↔ `WAITING`, `DA_THU` ↔ `COLLECTED`, `DA_HUY` ↔ `VOID`); tách rõ 2 quan hệ nhân viên lập (`created_by`, `1`) và nhân viên hủy trước thu (`voided_by`, `0..1`); tối đa 1 hóa đơn `CHO_THU`/đơn. |
| `Mục thanh toán của hóa đơn` | `invoice_items` | Khớp 1–1; giải quyết quan hệ N–M tách hóa đơn theo số lượng từng dòng món (`TC-18`), kèm ràng buộc cùng `Đơn hàng`. |
| `Khoản thu` | `payments` | Khớp 1–1 (`1 : 0..1` với `invoices`); cột kỹ thuật chống thu trùng `idempotency_key` thuộc tầng vật lý Mục 4; doanh thu tính theo `paid_at` (giờ Việt Nam). |

- **Điểm đối chiếu với Mục 3 (Thiết kế kiến trúc):** thống nhất `Nhân viên phục vụ` tương ứng `POS / Cashier`; chỉ xóa `pending_req` và phát sự kiện WebSocket sang KDS sau khi giao dịch ghi chính thức hoàn tất (`TC-19`).
- **Điểm đối chiếu với Phụ lục (Thiết kế giao diện):** bám sát 3 chiều trạng thái (`PENDING` tách riêng khỏi KDS; sửa/hủy chỉ mở khi `CONFIRMED` và đơn `DANG_MO`; hiển thị lý do món `Chờ xử lý`; màn hình tách hóa đơn chỉ chọn phần chưa phân bổ của món `SERVED` và khóa chốt khi còn món `Chờ xử lý` hoặc đã có hóa đơn `CHO_THU`).

---

# 3. Thiết kế kiến trúc

> **Căn cứ tham chiếu:** *Project Proposal — Hệ thống quản lý quán cà phê (Nhóm 18)* (Mục 2, Mục 3.1.1, Mục 3.1.2) và biểu mẫu *Tài liệu thiết kế (PA03, Mục 3)*.  

---

## 3.1. Tổng quan kiến trúc và phạm vi triển khai bản đầu

Hệ thống quản lý quán cà phê được thiết kế theo mô hình **Client–Server / Kiến trúc 3 lớp (3-Tier Layered Architecture)** kết hợp **Modular Monolith** ở tầng nghiệp vụ và **Hướng sự kiện thời gian thực (Event-Driven qua Socket.IO)**. Hệ thống gồm một ứng dụng web responsive duy nhất chia 4 khu vực vai trò (`customer`, `pos`, `kds`, `admin`) giao tiếp với một máy chủ backend chia 5 mô-đun (`auth`, `catalog`, `service`, `billing`, `reports`) cùng hai kho lưu trữ tách bạch vai trò là **PostgreSQL** (dữ liệu chính thức ACID) và **Redis** (bộ đệm yêu cầu chờ duyệt có TTL, chống trùng `Idempotency-Key` và khóa đồng bộ khi duyệt đơn).

### Lựa chọn công nghệ thống nhất từ Proposal

| Tầng | Công nghệ | Vai trò trong hệ thống |
| --- | --- | --- |
| **Presentation Tier** | React + TypeScript + Tailwind CSS (`apps/web/`) | Một ứng dụng web responsive cho Khách hàng (`/menu`), Phục vụ (`/pos`), Pha chế (`/kds`) và Quản lý (`/admin`). Dùng `fetch` gọi REST và `socket.io-client` nhận cập nhật thời gian thực. |
| **Application Tier** | Node.js + Express + TypeScript + Socket.IO (`apps/api/`) | API REST thực hiện toàn bộ nghiệp vụ, kiểm tra phân quyền (`QD-02`) và ràng buộc trạng thái; Socket.IO Gateway đẩy thông báo thay đổi **chỉ sau khi commit DB**, client tự tải lại trạng thái qua REST khi reconnect. |
| **Shared Contracts** | TypeScript workspace (`packages/contracts/`) | Chia sẻ kiểu dữ liệu DTO, mã trạng thái, mã lỗi chuẩn (`ApiErrorCode`) và hợp đồng sự kiện Socket.IO giữa frontend và backend. |
| **Data Tier** | PostgreSQL + Prisma; Redis + ioredis | PostgreSQL lưu dữ liệu chính thức (`Bàn`, `Lượt phục vụ`, `Đơn hàng`, `Dòng món`, `Hóa đơn`, `Giao dịch thanh toán`, `Tài khoản`, `Thực đơn`). Redis giữ yêu cầu `PENDING` có TTL, bản ghi idempotency và khóa phân tán chống duyệt trùng. |

### Giản lược bản đầu được phản ánh đồng nhất trong kiến trúc
- Không triển khai topping/modifier có cấu trúc (khách dùng ghi chú tự do trên dòng món).
- Không triển khai chuyển bàn, mua mang đi, giao hàng, nhiều chi nhánh, quản lý kho, khuyến mãi/phụ phí, cổng thanh toán tự động, VietQR động, hóa đơn điện tử hay in phiếu.
- Thanh toán tiền mặt hoặc chuyển khoản do nhân viên phục vụ tự kiểm tra và xác nhận thủ công trên POS.

---

## 3.2. Cây phân rã dọc (Vertical Decomposition Tree)

Hệ thống được phân rã theo chiều dọc từ tổng thể xuống **4 phân hệ nghiệp vụ**, bao phủ toàn bộ 15 chức năng từ `CN-01` đến `CN-15`:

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

## 3.3. Sơ đồ kiến trúc ba lớp và các điểm đặc biệt trong kiến trúc

### 3.3.1. Sơ đồ kiến trúc ba lớp và phân chia trách nhiệm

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

### 3.3.2. Các điểm đặc biệt và mẫu thiết kế (Design Patterns) áp dụng

Theo yêu cầu biểu mẫu PA03, kiến trúc hệ thống áp dụng có chủ đích các mẫu thiết kế và cơ chế kỹ thuật sau để đáp ứng tính nhất quán dữ liệu và đồng bộ thời gian thực tại quán:

| Điểm đặc biệt / Mẫu thiết kế | Vị trí áp dụng | Mục đích & giá trị nghiệp vụ |
| --- | --- | --- |
| **3-Tier Client–Server & Modular Monolith** | `apps/web/` ↔ `apps/api/src/modules/` ↔ PostgreSQL + Redis | Tách rõ giao diện, xử lý nghiệp vụ và lưu trữ; triển khai đơn giản cho phạm vi một quán nhưng vẫn cô lập ranh giới mô-đun (`auth`, `catalog`, `service`, `billing`, `reports`) để dễ mở rộng sau bản đầu. |
| **Chain of Responsibility (Middleware Pipeline)** | Express Middleware (`auth`, `rbac`, `sessionGuard`, `idempotency`) | Kiểm tra tuần tự xác thực JWT, trạng thái thu hồi phiên (`TC-13`), vai trò rời nhau (`QD-02`), và `x-session-token` theo lượt (`QD-01`, `TC-11`) trước khi vào logic nghiệp vụ. |
| **Observer / Pub–Sub (Event-Driven Post-Commit)** | `Socket.IO Realtime Gateway` (`room:pos`, `room:kds`, `room:session:<id>`, `room:pending:<id>`) | Đồng bộ tức thời giữa Khách – POS – KDS mà không polling; chỉ phát sự kiện **sau khi PostgreSQL commit thành công** (`TC-19`), tránh gửi đơn ảo sang quầy pha chế. |
| **Repository & Unit of Work (ACID Transaction)** | Tầng truy xuất dữ liệu (`Prisma ORM` + `ioredis`) | Cô lập nghiệp vụ khỏi chi tiết truy vấn; gộp các thao tác duyệt yêu cầu đầu, tách hóa đơn và đóng lượt trong cùng một transaction để bảo toàn tính nguyên tử (`QD-09`, `QD-10`, `QD-12`). |
| **State Machine (Tách 3 chiều trạng thái)** | `service` & `billing` | Tách bạch trạng thái yêu cầu chờ duyệt (`PENDING`), tiến độ pha chế 1 chiều (`CONFIRMED → PREPARING → READY → SERVED`) và trạng thái thanh toán (`OPEN ↔ PENDING_PAYMENT → PAID`), ngăn chuyển trạng thái sai bước (`QD-06`, `TC-06`, `TC-07`). |
| **Idempotency & Distributed Lock** | Redis (`SET NX PX` + Lua compare-and-del, `Idempotency-Key`) + `UNIQUE` PostgreSQL | Chống gửi trùng khi mạng chập chờn (`TC-05`), chống hai phục vụ duyệt trùng hoặc xác nhận thu trùng (`QD-12`, `TC-10`, `TC-17`, `TC-19`). |

---

## 3.4. Bảng ánh xạ chức năng (`CN-01`–`CN-15`) với mô-đun, giao diện và dữ liệu

| Mã CN | Chức năng | Giao diện | Mô-đun backend | Kho dữ liệu & Ràng buộc chính |
| --- | --- | --- | --- | --- |
| `CN-01` | Truy cập bàn & xem thực đơn qua QR | Customer (`/menu`) | `catalog`, `service` | PostgreSQL (`Bàn`, `Món`, `Lượt phục vụ`, `Quyền tham gia lượt`); kiểm tra bàn đang dùng (`TC-01`), không lộ đơn lượt khác (`TC-11`). |
| `CN-02` | Chọn món & gửi yêu cầu đặt món đầu | Customer (`/menu`) | `service` | Redis (`PENDING` + TTL `900s`, `Idempotency-Key`); kiểm tra món còn bán (`TC-03`), đối chiếu giá (`TC-04`); chỉ phát `order:pending` đến POS (`TC-02`). |
| `CN-03` | Gọi thêm món | Customer (`/menu`) | `service` | PostgreSQL (`Đơn hàng`, `Dòng món`); xác thực `x-session-token` thuộc lượt mở (`TC-11`), từ chối khi `PENDING_PAYMENT` (`TC-09`), dùng giá hiện hành (`QD-05`). |
| `CN-04` | Xem đơn & tiến độ món | Customer (`/menu`) | `service` + Socket.IO | PostgreSQL + phòng `room:session:<sessionId>` (yêu cầu `sessionToken` hợp lệ). |
| `CN-05` | Điều chỉnh hoặc hủy món đã đặt | Customer (`/menu`), POS (`/pos`) | `service` | Redis (hủy yêu cầu `PENDING` trước duyệt) hoặc PostgreSQL (`Dòng món`, `Nhật ký thay đổi dòng món`); chỉ cho phép khi `CONFIRMED` hoặc xác nhận hủy món không thể phục vụ (`TC-07`, `TC-08`). |
| `CN-06` | Tiếp nhận & cập nhật tiến độ pha chế | KDS (`/kds`) | `service` + Socket.IO | PostgreSQL (`Dòng món`); vai trò Pha chế (`BARISTA`); một chiều `CONFIRMED → PREPARING → READY` (`QD-06`, `TC-06`). |
| `CN-07` | Báo món không thể phục vụ | KDS (`/kds`) | `service` + Socket.IO | PostgreSQL (`Dòng món`, `Nhật ký`); vai trò Pha chế (`BARISTA`), bắt buộc có `reason` không rỗng (`QD-08`, `TC-08`). |
| `CN-08` | Theo dõi & xác nhận giao nước | POS (`/pos`) | `service` + Socket.IO | PostgreSQL (`Dòng món`); vai trò Phục vụ (`WAITER`, Pha chế bị cấm — `TC-06`); chuyển nguyên tử `READY → SERVED` chống giao trùng (`TC-17`). |
| `CN-09` | Kiểm tra đơn, tách hóa đơn & ghi nhận thanh toán | POS (`/pos`) | `billing` + Socket.IO | PostgreSQL (`Hóa đơn`, `Mục phân bổ hóa đơn`, `Giao dịch thanh toán`); khóa đơn `PENDING_PAYMENT`, chỉ thu món `SERVED` (`QD-09`, `QD-10`, `TC-10`, `TC-18`). |
| `CN-10` | Đăng nhập & đăng xuất | Login / nội bộ | `auth` | PostgreSQL (`Tài khoản nội bộ`, `Phiên đăng nhập`); JWT + kiểm tra thu hồi phiên phía server (`QD-02`, `TC-13`). |
| `CN-11` | Quản lý thực đơn & giá bán | Admin (`/admin`) | `catalog` | PostgreSQL (`Nhóm món`, `Món`); vai trò Quản lý (`ADMIN`); đổi giá không sửa đơn giá đã chốt (`QD-03`, `QD-05`). |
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
    API->>Redis: GET idem:create-order:{key}
    alt Đã xử lý Idempotency-Key trước đó (TC-05)
        Redis-->>API: Trả kết quả đã lưu
        API-->>Customer: 202 Accepted (cùng requestId, không tạo trùng)
    else Yêu cầu mới
        API->>PG: Kiểm tra bàn ACTIVE, món còn phục vụ (QD-03) và đơn giá (QD-05)
        alt Món hết hoặc giá đã đổi (TC-03, TC-04)
            API-->>Customer: 409 MENU_ITEM_UNAVAILABLE hoặc PRICE_CHANGED
        else Hợp lệ
            API->>Redis: SET pending_req:{request_id} (PENDING, TTL=900s) + SADD pending_table:{table_id} + lưu idem:*
            API->>WS: emitOrderPending(request)
            WS-->>POS: order:pending (CHỈ gửi POS, chưa gửi KDS — TC-02)
            API-->>Customer: 202 Accepted (mode=PENDING, requestId, pendingToken)
        end
    end

    Note over POS,KDS: Giai đoạn 2 — Phục vụ kiểm tra khách thực và duyệt yêu cầu (TC-19)
    POS->>API: POST /api/orders/:reqId/approve (Role=WAITER, Idempotency-Key)
    API->>Redis: SET lock:approve:{table_id} NX PX 5000
    alt Đang bị nhân viên khác duyệt đồng thời (TC-19)
        API-->>POS: 409 REQUEST_ALREADY_PROCESSED
    else Giữ được khóa duyệt
        API->>Redis: GET pending_req:{request_id}
        alt Yêu cầu đã hết hạn TTL hoặc đã hủy (TC-19)
            API-->>POS: 410 REQUEST_EXPIRED
        else Còn hiệu lực
            API->>PG: Kiểm tra lại tình trạng phục vụ của các món (TC-03)
            API->>PG: BEGIN TRANSACTION
            API->>PG: Tạo table_sessions (tối đa 1 lượt mở/bàn) + session_tokens (sessionToken)
            API->>PG: Tạo orders (OPEN) + order_batches + order_items (CONFIRMED, chốt unit_price từ bản tạm)
            alt COMMIT thất bại (TC-19, QD-12)
                PG-->>API: ROLLBACK / Error
                Note right of API: KHÔNG xóa bản tạm Redis, KHÔNG phát sự kiện xuống KDS
                API-->>POS: 500 INTERNAL_ERROR (có thể thử duyệt lại an toàn)
            else COMMIT thành công
                PG-->>API: COMMIT OK
                API->>Redis: DEL pending_req:{request_id} & SREM khỏi pending_table:{table_id}
                API->>Redis: Lưu idem:approve:{key} kết quả duyệt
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
   - Nhân viên nội bộ được xác thực qua middleware phía server (`req.staffUser = { id, role, sessionId }`). Phục vụ (`WAITER`) chỉ được duyệt yêu cầu, giao món (`READY → SERVED`), thu tiền và đóng lượt; Pha chế (`BARISTA`) chỉ được chuyển `CONFIRMED → PREPARING → READY` và báo không thể phục vụ (`PENDING_ACTION`); Quản lý (`ADMIN`) không mặc nhiên thao tác thay vai trò khác.
   - Khách hàng không cần tài khoản nhưng sau khi lượt mở được cấp `sessionToken` gắn chặt với `ServiceSession`. Khi lượt cũ kết thúc, toàn bộ token của lượt cũ bị thu hồi; khách lượt A không thể xem đơn hay gọi thêm vào lượt B dù biết mã bàn/QR (`TC-11`).
   - Khi tham gia phòng Socket.IO (`room:join`), Gateway kiểm tra quyền tương ứng (`room:pos` yêu cầu Phục vụ, `room:kds` yêu cầu Pha chế, `room:session:<id>` yêu cầu `sessionToken` hợp lệ của đúng lượt đang mở).
2. **Nhận diện yêu cầu gửi lại (`QD-12`, `TC-05`, `TC-17`):**
   - Client gửi header `Idempotency-Key` cho các thao tác tạo yêu cầu (`POST /api/orders`), duyệt yêu cầu (`POST /api/orders/:orderId/approve`) và gọi thêm (`POST /api/orders/:orderId/items`). Server tra cứu bản ghi idempotency trên Redis kết hợp ràng buộc `UNIQUE` ở PostgreSQL và trả lại cùng kết quả nếu yêu cầu trước đã thành công.
3. **Khôi phục khi ghi dữ liệu thất bại (`TC-19`):**
   - Nếu transaction PostgreSQL lỗi/rollback khi duyệt đơn, server **không xóa** bản tạm `PENDING` trên Redis và **không phát** `order:confirmed` xuống KDS. Phục vụ nhận mã lỗi và có thể duyệt lại an toàn; khách cũng có thể kiểm tra lại trạng thái bằng mã yêu cầu.

---

## 3.6. Nhật ký giả định kỹ thuật & Điểm đối chiếu giữa các phần thiết kế

Các quy ước kiến trúc dưới đây được đối chiếu trực tiếp với Mục 2 (Mô hình quan niệm), Mục 4 (Thiết kế dữ liệu) và Phụ lục (Thiết kế giao diện) để bảo đảm thống nhất toàn tài liệu thiết kế:

### 1. Đối chiếu với Mục 4 (Thiết kế dữ liệu PostgreSQL & Redis)

| Khái niệm trong Mục 3 (Kiến trúc / DTO đề xuất) | Ánh xạ trong Mục 4 (Lược đồ vật lý) | Ghi chú thống nhất khi hiện thực |
| --- | --- | --- |
| `Table`, `ServiceSession`, `SessionAccess` | `tables`, `table_sessions`, `session_tokens` | Cùng ràng buộc tối đa 1 lượt `OPEN` mỗi bàn (`uq_open_session_per_table`) và thu hồi toàn bộ token khi đóng lượt. |
| `Order`, `OrderItem`, `OrderItemAuditLog` | `orders`, `order_batches`, `order_items`, `order_item_logs` | Mục 4 tách thêm `order_batches` để gắn `idempotency_key` (`APPROVED_REQUEST` / `ADD_ON`) chống tạo trùng ở tầng CSDL. |
| `Invoice`, `InvoiceItem`, `Payment` | `invoices`, `invoice_items`, `payments` | Hỗ trợ tách hóa đơn theo từng đơn vị số lượng (`QD-09`, `TC-18`) và chống thu trùng (`payments.invoice_id` & `idempotency_key` `UNIQUE`). |
| Vai trò `WAITER` / `BARISTA` / `ADMIN` | `roles.role_code`: `WAITER` / `BARISTA` / `ADMIN` | Thống nhất một bộ mã enum duy nhất cho 3 vai trò rời nhau (`QD-02`) giữa API, WebSocket và PostgreSQL. |
| Trạng thái dòng món `PENDING_ACTION` | `order_items.status = 'PENDING_ACTION'` | Thống nhất mã trạng thái cho món không thể phục vụ (hiển thị nhãn `Chờ xử lý` trên giao diện). |
| Khóa Redis `pending_req:{request_id}`, `pending_table:{table_id}`, `lock:approve:{table_id}`, `idem:{scope}:{key}` | Khớp trực tiếp Mục 4.2.2 (kèm `menu:catalog` & `ratelimit:{ip}:{route}`) | TTL đề xuất `900s` cho `PENDING`, `5s` cho khóa duyệt theo `table_id` (chặn 2 phục vụ mở trùng lượt trên cùng bàn) và `3600s` cho `idem:*`. |

### 2. Đối chiếu với Mục 2 (Mô hình quan niệm EER)
- Ánh xạ trực tiếp tên thực thể nghiệp vụ trong 02-mo-hinh-quan-niem.md sang mô-đun và DTO kiến trúc: `Bàn` ↔ `Table`, `Lượt phục vụ` ↔ `ServiceSession`, `Quyền tham gia lượt` ↔ `SessionAccess`, `Yêu cầu đặt món chờ duyệt` ↔ `PendingOrderRequest` (Redis), `Đơn hàng` ↔ `Order`, `Dòng món` ↔ `OrderItem`, `Nhật ký thay đổi dòng món` ↔ `OrderItemAuditLog`.
- Chuẩn hóa vai trò: `Nhân viên phục vụ` (EER) ↔ `POS / Cashier` (Proposal & Mục 3).
- Hook middleware `attachStaffContext` (`req.staffUser = { id, role, sessionId }`) cho phép tách biệt hoàn toàn mô-đun `auth` với `service` và `billing`.

### 3. Đối chiếu với Phụ lục (Thiết kế giao diện `/menu`, `/pos`, `/kds`, `/admin`)
- Đối chiếu trực tiếp với các màn hình trong phu-luc-giao-dien.md (Khách hàng `K-01..`, Pha chế KDS, Phục vụ POS và Quản lý Admin), bộ API REST và sự kiện thời gian thực phục vụ các màn hình gồm:
  - **Endpoints chính:**
    - `GET /api/tables/:qrCode/access` (kiểm tra QR & quyền truy cập lượt)
    - `POST /api/orders`, `GET /api/orders/:orderId`, `POST /api/orders/:orderId/cancel`, `POST /api/orders/:orderId/approve`, `POST /api/orders/:orderId/items`, `PATCH /api/orders/:orderId/items/:itemId`
    - `PATCH /api/order-items/:itemId/status`, `POST /api/order-items/:itemId/unavailable`, `POST /api/order-items/:itemId/served`
    - `POST /api/sessions/:sessionId/close-empty`, `GET /api/service/pos/overview`, `GET /api/service/kds/queue`
  - **Header chuẩn:** `Authorization` (nhân viên), `x-session-token` (phiên lượt khách), `x-pending-token` (quyền hủy/theo dõi yêu cầu tạm), `Idempotency-Key` (chống gửi trùng).
  - **Sự kiện Socket.IO chuẩn hóa:** `health:ready`, `order:pending`, `order:confirmed`, `order:updated`, `item:updated`, `session:closed`.
- **Ghi chú phạm vi bản đầu với Phụ lục giao diện:** Màn hình `K-02` sử dụng **ghi chú tự do** cho yêu cầu riêng của khách trên từng dòng món, đồng nhất với EER (Mục 2) và Thiết kế dữ liệu (Mục 4), chưa phát sinh bảng tùy chọn/topping có phụ phí ở bản đầu.

---

# 4. Thiết kế dữ liệu

**Căn cứ:** Proposal (CN, QD, TC), Báo cáo PA02

---

## 4.1. Sơ đồ dữ liệu

### 4.1.1. Hệ thống lưu trữ

| Dữ liệu | Nơi lưu | Lý do |
| --- | --- | --- |
| Tài khoản, bàn, thực đơn, lượt, đơn, dòng món, nhật ký thay đổi, hóa đơn, khoản thu | PostgreSQL | Dữ liệu có cấu trúc, nhiều quan hệ, cần transaction, khóa ngoại và ràng buộc duy nhất để chống trùng và chống sai số tiền (QD-09, QD-12). Chỉ backend truy cập CSDL. |
| Yêu cầu đặt món đầu đang chờ duyệt (PENDING), khóa duyệt, bản sao kết quả, cache thực đơn, bộ đếm giới hạn tần suất | Redis | Dữ liệu tạm, có TTL. Yêu cầu chưa duyệt không phải đơn chính thức nên không ghi vào PostgreSQL; yêu cầu giả hoặc bị bỏ không làm đầy CSDL (QD-01, QD-04). |

Giỏ hàng khách đang chọn nhưng chưa gửi nằm ở trình duyệt và không thuộc thiết kế dữ liệu này.

### 4.1.2. Sơ đồ PostgreSQL

```mermaid
erDiagram
    roles {
        SMALLINT role_id PK
        VARCHAR(20) role_code UK
        VARCHAR(100) role_name
    }
    users {
        BIGINT user_id PK
        VARCHAR(50) username
        VARCHAR(255) password_hash
        VARCHAR(100) full_name
        SMALLINT role_id FK
        BOOLEAN is_active
        INTEGER token_version
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }
    tables {
        BIGINT table_id PK
        VARCHAR(80) area
        VARCHAR(50) table_name
        VARCHAR(64) qr_token UK
        BOOLEAN is_active
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }
    table_sessions {
        BIGINT session_id PK
        BIGINT table_id FK
        VARCHAR(10) status
        BIGINT opened_by FK
        TIMESTAMPTZ opened_at
        BIGINT closed_by FK "NULL"
        TIMESTAMPTZ closed_at "NULL"
        VARCHAR(10) close_reason "NULL"
    }
    session_tokens {
        BIGINT token_id PK
        BIGINT session_id FK
        VARCHAR(64) token_hash UK
        TIMESTAMPTZ issued_at
        TIMESTAMPTZ revoked_at "NULL"
    }
    categories {
        BIGINT category_id PK
        VARCHAR(100) name UK
        INTEGER display_order
        BOOLEAN is_active
    }
    dishes {
        BIGINT dish_id PK
        BIGINT category_id FK
        VARCHAR(150) name
        TEXT description "NULL"
        INTEGER price
        VARCHAR(15) status
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }
    orders {
        BIGINT order_id PK
        BIGINT session_id FK, UK
        VARCHAR(30) order_code UK
        VARCHAR(20) status
        INTEGER version
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
        TIMESTAMPTZ closed_at "NULL"
    }
    order_batches {
        BIGINT batch_id PK
        BIGINT order_id FK
        VARCHAR(20) source_type
        VARCHAR(100) idempotency_key UK
        BIGINT approved_by FK "NULL"
        TIMESTAMPTZ created_at
    }
    order_items {
        BIGINT order_item_id PK
        BIGINT order_id FK
        BIGINT batch_id FK
        BIGINT dish_id FK
        VARCHAR(150) dish_name
        INTEGER unit_price
        INTEGER quantity
        VARCHAR(300) note "NULL"
        VARCHAR(15) status
        VARCHAR(255) unavailable_reason "NULL"
        BIGINT started_by FK "NULL"
        TIMESTAMPTZ started_at "NULL"
        TIMESTAMPTZ ready_at "NULL"
        BIGINT served_by FK "NULL"
        TIMESTAMPTZ served_at "NULL"
        INTEGER version
        TIMESTAMPTZ created_at
        TIMESTAMPTZ updated_at
    }
    order_item_logs {
        BIGINT log_id PK
        BIGINT order_item_id FK
        VARCHAR(20) action
        INTEGER old_quantity "NULL"
        INTEGER new_quantity "NULL"
        VARCHAR(300) old_note "NULL"
        VARCHAR(300) new_note "NULL"
        VARCHAR(255) reason "NULL"
        VARCHAR(10) actor_type
        BIGINT actor_user_id FK "NULL"
        BIGINT actor_token_id FK "NULL"
        TIMESTAMPTZ created_at
    }
    invoices {
        BIGINT invoice_id PK
        VARCHAR(30) invoice_code UK
        BIGINT order_id FK
        VARCHAR(10) invoice_type
        INTEGER total_amount
        VARCHAR(10) status
        BIGINT created_by FK
        TIMESTAMPTZ created_at
        BIGINT voided_by FK "NULL"
        TIMESTAMPTZ voided_at "NULL"
        VARCHAR(255) void_reason "NULL"
    }
    invoice_items {
        BIGINT invoice_item_id PK
        BIGINT invoice_id FK
        BIGINT order_item_id FK
        INTEGER quantity
        INTEGER unit_price
        INTEGER line_amount
    }
    payments {
        BIGINT payment_id PK
        BIGINT invoice_id FK, UK
        VARCHAR(100) idempotency_key UK
        INTEGER amount
        VARCHAR(15) method
        BIGINT collected_by FK
        TIMESTAMPTZ paid_at
    }
    tables ||--o{ table_sessions : "1 : 0..*"
    table_sessions ||--|{ session_tokens : "1 : 1..*"
    table_sessions ||--o| orders : "1 : 0..1"
    orders ||--|{ order_batches : "1 : 1..*"
    orders ||--|{ order_items : "1 : 1..*"
    order_batches ||--|{ order_items : "1 : 1..*"
    categories ||--o{ dishes : "1 : 0..*"
    dishes ||--o{ order_items : "1 : 0..*"
    order_items ||--o{ order_item_logs : "1 : 0..*"
    orders ||--o{ invoices : "1 : 0..*"
    invoices ||--|{ invoice_items : "1 : 1..*"
    order_items ||--o{ invoice_items : "1 : 0..*"
    invoices ||--o| payments : "1 : 0..1"
    roles ||--o{ users : "1 : 0..*"
```

### 4.1.3. Ranh giới Redis và PostgreSQL

```mermaid
flowchart LR
    subgraph CLIENT["Trình duyệt Khách / Nhân viên"]
        CART["Giỏ hàng chưa gửi<br/>(Local Browser State)"]
    end

    subgraph REDIS["Redis — Dữ liệu tạm có TTL & Điều phối"]
        direction TB
        R_PEND["pending_req:{request_id}<br/>pending_table:{table_id}<br/>(PENDING · TTL 900s)"]
        R_LOCK["lock:approve:{table_id}<br/>(SET NX PX · TTL 5s)"]
        R_IDEM["idem:{scope}:{key}<br/>(Bản sao kết quả · TTL 3600s)"]
        R_SUP["menu:catalog (TTL 5p)<br/>ratelimit:{ip}:{route} (TTL 60s)"]
    end

    subgraph PG["PostgreSQL — Dữ liệu chính thức ACID"]
        direction TB
        PG_CORE["tables · table_sessions · session_tokens"]
        PG_ORD["orders · order_batches · order_items · order_item_logs"]
        PG_BILL["invoices · invoice_items · payments"]
        PG_CAT["roles · users · categories · dishes"]
    end

    subgraph RT["Socket.IO Gateway"]
        KDS["Phát sang KDS / POS / Khách<br/>CHỈ SAU KHI COMMIT PG"]
    end

    CART -- "Gửi yêu cầu đầu (chưa có lượt mở)" --> R_PEND
    R_PEND -- "Hủy trước duyệt / Hết hạn TTL" --> X["Xóa bản tạm<br/>(Không ghi PG, không gửi KDS)"]
    R_PEND -- "Phục vụ duyệt (giữ lock:approve)" --> PG_ORD
    R_LOCK -.-> PG_CORE
    PG_ORD -- "COMMIT thành công" --> KDS
    PG_ORD -. "Sau COMMIT: xóa pending_req & lưu idem:*" .-> R_IDEM
    PG_ORD --> PG_BILL
```

### 4.1.4. Ánh xạ thực thể nghiệp vụ sang nơi lưu

Bảng dưới đây ánh xạ các thực thể nghiệp vụ trong Mô hình quan niệm (Mục 2) sang lược đồ lưu trữ vật lý.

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

Danh mục vai trò nhân viên (QD-02). Phục vụ bao gồm cả công việc thu ngân. Mã vai trò là đề xuất vì PA02 chưa chốt enum.

| Cột | Ý nghĩa | Kiểu dữ liệu | Giá trị hợp lệ | NULL | Mặc định | Khóa/ràng buộc |
| --- | --- | --- | --- | --- | --- | --- |
| `role_id` | Mã vai trò | `SMALLINT` | Số nguyên dương | Không | `GENERATED ALWAYS AS IDENTITY` | PK |
| `role_code` | Mã vai trò kỹ thuật | `VARCHAR(20)` | BARISTA, WAITER, ADMIN | Không | — | UNIQUE; CHECK (role_code IN ('BARISTA','WAITER','ADMIN')) |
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

#### D. Giả định thiết kế và điểm thống nhất kỹ thuật

- **Thời hạn Redis** (900 giây, 5 giây, 1 giờ, 5 phút, 60 giây) là đề xuất; PA02 chưa chốt (Q-C02).
- **`session_tokens`** là cách đề xuất để gắn quyền khách với lượt. Cách cấp token cho khách vào sau khi lượt đã mở chưa chốt (Q-C01); bảng không áp đặt một cách cụ thể.
- **Mã trạng thái** là mã kỹ thuật đề xuất; tầng API/sự kiện (Mục 3) và nhãn hiển thị trên giao diện (Phụ lục) sử dụng thống nhất ánh xạ với Mục 4.2.1.
- **Tùy chọn món** (size, topping) không có bảng riêng vì proposal chưa có giá cho tùy chọn; yêu cầu của khách ghi ở `order_items.note`. Nếu nhóm bổ sung topping có phụ phí, cần thêm bảng tùy chọn và tính vào đơn giá đã chốt.
- **Giới hạn độ dài** (`note` 300 ký tự, `unavailable_reason` 255 ký tự) là giới hạn kỹ thuật tạm, chưa phải quy định nghiệp vụ (Q-C04, Q-B04).
- **Chuyển bàn và máy in hóa đơn** không có trong thiết kế dữ liệu vì PA02 đặt chúng ngoài luồng bắt buộc của bản đầu.
- **Đối chiếu Mô hình quan niệm (Mục 2):** tên thực thể ở Mục 4.1.4 khớp với EER; các cột kỹ thuật như `version`, `token_version`, `idempotency_key` chỉ xuất hiện ở lược đồ vật lý.

---

# Phụ lục — Thiết kế giao diện

**Đồ án:** Hệ thống quản lý quán cà phê  
**Nhóm:** 18  
**Phạm vi:** Thiết kế giao diện người dùng và đối chiếu màn hình với chức năng phần mềm trong PA03.

---

## 1. Mục đích và phạm vi thiết kế

Phụ lục này mô tả các màn hình chính của hệ thống quản lý quán cà phê theo bốn nhóm người dùng: khách hàng, nhân viên pha chế, nhân viên phục vụ và quản lý. Thiết kế tập trung vào cách bố trí thông tin, thao tác chính, phản hồi của hệ thống và các trạng thái có thể xảy ra trong quá trình sử dụng.

Đây là tài liệu thiết kế giao diện phục vụ PA03, **không phải phần triển khai lập trình giao diện**. Các wireframe bên dưới là bản phác thảo bố cục ở mức chức năng, sử dụng dữ liệu giả để minh họa. Màu sắc, hình ảnh sản phẩm và chi tiết trang trí có thể được hoàn thiện ở giai đoạn hiện thực hóa giao diện.

### 1.1. Nguyên tắc thiết kế chung

- **Responsive:** giao diện khách hàng ưu tiên điện thoại; giao diện nhân viên và quản lý thích ứng với máy tính bảng, laptop hoặc màn hình máy tính.
- **Theo vai trò:** mỗi nhóm người dùng chỉ hiển thị chức năng phù hợp với quyền được cấp.
- **Trạng thái rõ ràng:** món, đơn hàng, lượt phục vụ và thanh toán phải có nhãn trạng thái dễ phân biệt.
- **Phản hồi thao tác:** hệ thống thông báo rõ thao tác thành công, thất bại hoặc đang chờ xử lý; không hiển thị thành công khi dữ liệu chưa được lưu.
- **Hạn chế thao tác sai:** nút sửa, hủy, duyệt, giao món và thanh toán chỉ khả dụng khi thỏa mãn quy định nghiệp vụ.
- **Nhất quán dữ liệu:** giá, số lượng, mã bàn và trạng thái hiển thị phải lấy từ dữ liệu hệ thống; dữ liệu giả trong wireframe chỉ dùng minh họa.

### 1.2. Quy ước trạng thái hiển thị

| Đối tượng | Trạng thái hiển thị | Ý nghĩa trên giao diện |
|---|---|---|
| Yêu cầu đặt món đầu tiên | Chờ duyệt | Yêu cầu đã được gửi, đang chờ nhân viên phục vụ xác nhận; chưa phải đơn chính thức |
| Yêu cầu gọi thêm | Đang xử lý | Yêu cầu gọi thêm được tiếp nhận trong lượt phục vụ đang mở |
| Dòng món | Chờ pha chế | Món đã được xác nhận và đang chờ nhân viên pha chế |
| Dòng món | Đang pha chế | Nhân viên pha chế đã bắt đầu thực hiện |
| Dòng món | Đã pha xong | Món đã hoàn tất và chờ nhân viên phục vụ giao |
| Dòng món | Đã giao | Nhân viên phục vụ đã xác nhận giao món cho khách |
| Dòng món | Chờ xử lý | Món không thể phục vụ; cần khách xác nhận hủy hoặc đặt món thay thế |
| Đơn hàng | Đang mở | Đơn còn tiếp nhận món hoặc đang phục vụ |
| Đơn hàng | Chờ thanh toán | Đơn đã đủ điều kiện chốt; tạm khóa gọi thêm và sửa/hủy |
| Đơn hàng | Đã thanh toán | Nhân viên đã ghi nhận thu tiền thành công |
| Đơn hàng | Đã hủy | Lượt/đơn không phát sinh khoản thanh toán do toàn bộ món bị hủy hoặc không có món hợp lệ |

---

## 2. Giao diện khách hàng

Khách hàng truy cập hệ thống bằng cách quét mã QR tại bàn, không cần đăng nhập tài khoản. Giao diện được tối ưu cho điện thoại di động, cho phép khách xem thực đơn, chọn món, gửi yêu cầu, theo dõi tiến độ và điều chỉnh món trong phạm vi được phép.

### 2.1. Màn hình K-01 — Truy cập bàn và thực đơn

**Mục đích:** Xác định bàn từ mã QR và hiển thị thực đơn đang phục vụ.

**Thành phần giao diện:**

- Tên quán và thông tin bàn, ví dụ: `Bàn 05`.
- Danh sách nhóm món: Cà phê, Trà, Đá xay.
- Danh sách món gồm tên, mô tả ngắn, giá và trạng thái còn/hết.
- Nút xem chi tiết món và nút thêm vào giỏ hàng.
- Biểu tượng giỏ hàng kèm số lượng món đã chọn.

**Wireframe minh họa:**

```text
┌────────────────────────────────┐
│          CÀ PHÊ G18             │
│  Bàn 05                         │
├────────────────────────────────┤
│ [Tất cả] [Cà phê] [Trà] [Khác]  │
├────────────────────────────────┤
│ CÀ PHÊ SỮA                      │
│ Cà phê đậm, sữa đặc             │
│ 30.000đ              [ + Thêm ] │
├────────────────────────────────┤
│ BẠC XỈU                         │
│ Cà phê, sữa tươi                │
│ 35.000đ              [ + Thêm ] │
├────────────────────────────────┤
│ TRÀ ĐÀO                         │
│ Trà đào cam sả                  │
│ 40.000đ              [ + Thêm ] │
├────────────────────────────────┤
│ [Giỏ hàng: 2 món] [Xem giỏ]     │
└────────────────────────────────┘
```

**Trạng thái và điều kiện:**

- QR hợp lệ và bàn đang hoạt động: hiển thị đúng số bàn và thực đơn.
- QR không hợp lệ hoặc bàn ngừng sử dụng: hiển thị thông báo không thể đặt món; không tự chuyển sang bàn khác.
- Món tạm hết/ngừng bán: vẫn có thể hiển thị nhưng phải gắn nhãn `Tạm hết` và vô hiệu hóa nút thêm món.
- Giá thay đổi trong lúc khách đang chọn món: khi gửi yêu cầu, hệ thống phải yêu cầu khách xác nhận lại giá mới.
- Nếu khách truy cập bằng liên kết của lượt đã kết thúc: không cho xem hoặc thao tác trên đơn của lượt mới tại cùng bàn.

### 2.2. Màn hình K-02 — Chi tiết món và giỏ hàng

**Mục đích:** Cho phép khách chọn số lượng, nhập ghi chú tự do cho món và kiểm tra yêu cầu trước khi gửi.

**Thành phần giao diện:**

- Tên món, mô tả, đơn giá hiện tại.
- Ô ghi chú tự do cho món *(ví dụ: ít đường, ít đá; bản đầu chưa có bảng tùy chọn/topping có phụ phí)*.
- Bộ điều chỉnh số lượng; số lượng phải là số nguyên dương.
- Giỏ hàng hiển thị từng món, số lượng, đơn giá đã chọn và thành tiền.
- Tổng tiền tạm tính và nút `Gửi yêu cầu`.

**Wireframe minh họa:**

```text
┌────────────────────────────────┐
│ ← Thực đơn       Chi tiết món   │
├────────────────────────────────┤
│ CÀ PHÊ SỮA                      │
│ Cà phê đậm, sữa đặc             │
│ Đơn giá: 30.000đ                │
│                                │
│ Ghi chú (tùy chọn):             │
│ [Ít ngọt, ít đá..............]  │
│                                │
│ Số lượng:       [ - ]  2 [ + ]  │
│                 [Thêm vào giỏ] │
├────────────────────────────────┤
│ GIỎ HÀNG                        │
│ Cà phê sữa   2 x 30.000 = 60.000│
│ Trà đào      1 x 40.000 = 40.000│
│ Tổng tạm tính:          100.000đ│
│                 [Gửi yêu cầu]  │
└────────────────────────────────┘
```

**Trạng thái và điều kiện:**

- Không cho thêm món với số lượng bằng 0, số âm hoặc không phải số nguyên.
- Khi món hết trước thời điểm gửi, hệ thống từ chối toàn bộ lượt gửi, chỉ rõ món không hợp lệ và không gửi các món còn lại đi pha chế.
- Nếu giá món thay đổi trước khi gửi, hiển thị giá cũ và giá mới hoặc thông báo giá đã thay đổi; khách phải xác nhận lại trước khi tiếp tục.
- Sau khi gửi thành công, hiển thị mã yêu cầu và trạng thái tương ứng. Nếu chưa nhận được kết quả do mất kết nối, hiển thị trạng thái chưa xác định và cho phép kiểm tra lại; không tự thông báo thành công.

### 2.3. Màn hình K-03 — Yêu cầu đầu tiên chờ duyệt

**Mục đích:** Giúp khách biết yêu cầu đặt món đầu tiên đã được gửi và đang chờ nhân viên phục vụ xác nhận.

**Thành phần giao diện:**

- Số bàn và mã yêu cầu.
- Danh sách món, số lượng, ghi chú và giá đã gửi.
- Nhãn trạng thái `Chờ nhân viên xác nhận`.
- Thông báo giải thích: đơn chính thức chỉ được tạo sau khi nhân viên phục vụ duyệt yêu cầu đầu tiên.
- Nút làm mới/kiểm tra trạng thái.

**Wireframe minh họa:**

```text
┌────────────────────────────────┐
│          YÊU CẦU ĐÃ GỬI         │
├────────────────────────────────┤
│ Bàn 05        Mã: YC-0008       │
│                                │
│       [ CHỜ DUYỆT ]             │
│ Nhân viên đang kiểm tra yêu cầu │
│ của bạn.                        │
│                                │
│ Cà phê sữa       2 x 30.000đ    │
│ Trà đào          1 x 40.000đ    │
│ Tổng tạm tính:        100.000đ  │
│                                │
│ Đơn sẽ được tiếp nhận sau khi  │
│ nhân viên phục vụ xác nhận.    │
│                                │
│          [Kiểm tra lại]         │
└────────────────────────────────┘
```

**Trạng thái và điều kiện:**

- Khi yêu cầu còn chờ duyệt, khách không được hiểu đây là đơn chính thức đã chuyển sang pha chế.
- Nếu nhân viên từ chối yêu cầu do món không hợp lệ hoặc bàn không còn phù hợp, hiển thị lý do và hướng dẫn khách chọn lại.
- Nếu yêu cầu hết hạn theo quy định của hệ thống, hiển thị trạng thái hết hạn và cho phép khách tạo yêu cầu mới.
- Không tạo yêu cầu trùng khi khách tải lại trang hoặc gửi lại cùng một yêu cầu.

### 2.4. Màn hình K-04 — Theo dõi đơn và tiến độ món

**Mục đích:** Cho khách theo dõi từng dòng món trong đơn, thay vì chỉ hiển thị một trạng thái chung cho toàn bộ đơn.

**Thành phần giao diện:**

- Số bàn, mã đơn và tổng tiền tạm tính.
- Danh sách món được nhóm theo từng lần đặt/gọi thêm.
- Mỗi món hiển thị số lượng, đơn giá đã chốt, ghi chú và tiến độ.
- Thanh tiến độ: Chờ pha chế → Đang pha chế → Đã pha xong → Đã giao.
- Khu vực thông báo khi món không thể phục vụ.

**Wireframe minh họa:**

```text
┌────────────────────────────────┐
│ ĐƠN HÀNG — BÀN 05               │
│ Mã đơn: DH-0012                 │
├────────────────────────────────┤
│ LẦN GỌI 1                       │
│ Cà phê sữa x2       60.000đ     │
│ [Đã giao]                       │
│                                │
│ Trà đào x1          40.000đ     │
│ [Chờ pha] → [Đang pha]          │
│                                │
├────────────────────────────────┤
│ LẦN GỌI THÊM                    │
│ Bạc xỉu x1          35.000đ     │
│ [Đã pha xong]                   │
│                                │
├────────────────────────────────┤
│ Tổng tạm tính:       135.000đ   │
│ [Gọi thêm món]                 │
└────────────────────────────────┘
```

**Trạng thái và điều kiện:**

- Tiến độ của từng dòng món được hiển thị độc lập; món gọi thêm không làm thay đổi tiến độ món đã giao.
- Khi món chuyển sang `Đã pha xong`, khách nhìn thấy trạng thái này nhưng việc xác nhận giao thuộc quyền nhân viên phục vụ.
- Khi món chuyển sang `Chờ xử lý`, hiển thị lý do do nhân viên pha chế cung cấp và yêu cầu khách chọn hướng xử lý.
- Khi đơn ở trạng thái `Chờ thanh toán`, nút gọi thêm và các thao tác sửa/hủy bị vô hiệu hóa.
- Đơn đã thanh toán chỉ cho phép xem thông tin, không cho phép chỉnh sửa.

### 2.5. Màn hình K-05 — Gọi thêm, sửa hoặc hủy món

**Mục đích:** Hỗ trợ khách gọi thêm món vào lượt đang mở và điều chỉnh món khi còn đủ điều kiện.

**Thành phần giao diện:**

- Nút `Gọi thêm món` dẫn về thực đơn.
- Với món còn chờ pha chế: hiển thị nút sửa số lượng, sửa ghi chú và hủy món.
- Hộp thoại xác nhận trước khi hủy.
- Với món không thể phục vụ: hiển thị lý do, nút `Xác nhận hủy` và lựa chọn quay lại thực đơn để đặt món thay thế.
- Thông báo kết quả sau khi thao tác.

**Wireframe minh họa:**

```text
┌────────────────────────────────┐
│ QUẢN LÝ MÓN ĐÃ ĐẶT              │
├────────────────────────────────┤
│ Cà phê sữa x2                   │
│ Trạng thái: Chờ pha chế         │
│ [Sửa số lượng] [Sửa ghi chú]   │
│ [Hủy món]                       │
├────────────────────────────────┤
│ Trà đào x1                      │
│ Trạng thái: Đang pha chế        │
│ Không thể sửa/hủy               │
├────────────────────────────────┤
│ Bạc xỉu x1                      │
│ Trạng thái: Chờ xử lý           │
│ Lý do: Tạm hết nguyên liệu      │
│ [Xác nhận hủy] [Chọn món khác] │
└────────────────────────────────┘
```

**Trạng thái và điều kiện:**

- Chỉ cho sửa số lượng, ghi chú hoặc hủy khi món còn `Chờ pha chế`, đơn đang mở và thao tác chưa bị một cập nhật đồng thời làm mất hiệu lực.
- Nếu pha chế đã bắt đầu trước khi yêu cầu sửa/hủy được xử lý, từ chối thao tác và giữ nguyên dữ liệu.
- Món đã hủy không tính tiền, không chuyển sang pha chế và vẫn giữ lịch sử thao tác.
- Khi pha chế báo món không thể phục vụ, khách phải xác nhận hủy món cũ; hệ thống không tự đổi sang món khác.
- Món thay thế được gửi như một yêu cầu mới và áp dụng giá hiện hành.
- Gọi thêm tạo một lượt yêu cầu riêng nhưng vẫn thuộc đơn/lượt phục vụ đang mở của bàn.

---

## 3. Giao diện nhân viên pha chế

Giao diện pha chế là màn hình KDS (Kitchen Display System), ưu tiên hiển thị nhanh các món cần xử lý. Nhân viên pha chế sử dụng giao diện để nhận món đã được xác nhận, bắt đầu pha chế, báo hoàn tất hoặc thông báo món không thể phục vụ.

### 3.1. Màn hình P-01 — Hàng đợi pha chế (KDS)

**Mục đích:** Hiển thị các món đã được xác nhận và đang chờ pha chế theo bàn, thời điểm tiếp nhận và thứ tự xử lý.

**Thành phần giao diện:**

- Thanh tiêu đề gồm tên quán, tài khoản nhân viên và nút đăng xuất.
- Các nhóm thẻ: `Chờ pha chế`, `Đang pha chế`, `Đã hoàn tất`.
- Mỗi thẻ hiển thị mã đơn, số bàn, thời gian nhận, tên món, số lượng và ghi chú.
- Bộ lọc theo trạng thái hoặc bàn.
- Nút bắt đầu pha chế trên từng dòng món.

**Wireframe minh họa:**

```text
┌────────────────────────────────────────────────────────────┐
│ KDS — QUẦY PHA CHẾ                         NV: Barista01    │
├────────────────────────────────────────────────────────────┤
│ [Chờ pha chế (3)] [Đang pha (2)] [Đã xong] [Đăng xuất]     │
├───────────────────────────┬────────────────────────────────┤
│ BÀN 05 — DH-0012           │ BÀN 02 — DH-0010               │
│ Nhận lúc: 10:05            │ Nhận lúc: 10:08                │
│                            │                                │
│ Cà phê sữa x2              │ Trà đào x1                     │
│ Ít ngọt                    │ Ít đá                          │
│ [Bắt đầu pha]              │ [Bắt đầu pha]                  │
├───────────────────────────┼────────────────────────────────┤
│ BÀN 03 — DH-0011           │                                │
│ Bạc xỉu x1                 │                                │
│ Không ghi chú              │                                │
│ [Bắt đầu pha]              │                                │
└───────────────────────────┴────────────────────────────────┘
```

**Trạng thái và điều kiện:**

- Chỉ hiển thị yêu cầu đã được xác nhận và lưu chính thức; yêu cầu đầu tiên còn chờ nhân viên phục vụ duyệt không xuất hiện trong hàng đợi pha chế.
- Món mới được thêm vào hàng đợi theo thứ tự tiếp nhận.
- Nút `Bắt đầu pha` chỉ khả dụng với món ở trạng thái `Chờ pha chế`.
- Khi nhiều nhân viên thao tác đồng thời, nếu món đã được người khác nhận xử lý thì giao diện cập nhật trạng thái và không cho bắt đầu lần nữa.
- Khi mất kết nối, hiển thị cảnh báo kết nối; không giả lập việc cập nhật trạng thái thành công.

### 3.2. Màn hình P-02 — Chi tiết pha chế và cập nhật món

**Mục đích:** Hiển thị đầy đủ thông tin món và cho phép nhân viên cập nhật tiến độ.

**Thành phần giao diện:**

- Mã đơn, bàn, thời điểm nhận yêu cầu.
- Tên món, số lượng, tùy chọn và ghi chú.
- Trạng thái hiện tại.
- Nút `Bắt đầu pha` hoặc `Đánh dấu đã pha xong` tùy trạng thái.
- Nút `Không thể phục vụ` mở hộp thoại nhập lý do.

**Wireframe minh họa:**

```text
┌────────────────────────────────┐
│ CHI TIẾT MÓN — DH-0012          │
├────────────────────────────────┤
│ Bàn: 05                         │
│ Món: Cà phê sữa                 │
│ Số lượng: 2                     │
│ Ghi chú: Ít ngọt, ít đá         │
│                                │
│ Trạng thái: ĐANG PHA CHẾ        │
│                                │
│       [Đánh dấu đã pha xong]    │
│       [Không thể phục vụ]      │
└────────────────────────────────┘
```

**Trạng thái và điều kiện:**

- Trình tự hợp lệ: `Chờ pha chế` → `Đang pha chế` → `Đã pha xong`.
- Không cho bỏ qua bước hoặc chuyển ngược trạng thái.
- Khi chọn `Không thể phục vụ`, bắt buộc nhập lý do trước khi gửi.
- Món không thể phục vụ chuyển sang `Chờ xử lý`; giao diện khách hàng và phục vụ phải nhận được thông tin cùng lý do.
- Nhân viên pha chế không có quyền xác nhận đã giao món hoặc ghi nhận thanh toán.

---

## 4. Giao diện nhân viên phục vụ

Giao diện phục vụ hỗ trợ quản lý tình trạng bàn, duyệt yêu cầu đầu tiên, theo dõi món đã pha xong, xác nhận giao món và ghi nhận thanh toán. Các thao tác cần được kiểm tra theo tài khoản và trạng thái lượt phục vụ.

### 4.1. Màn hình S-01 — Tổng quan bàn và yêu cầu chờ duyệt

**Mục đích:** Giúp nhân viên phục vụ quan sát tình trạng các bàn và xử lý yêu cầu đặt món đầu tiên.

**Thành phần giao diện:**

- Danh sách bàn theo trạng thái: trống, đang phục vụ, chờ thanh toán.
- Mỗi thẻ bàn hiển thị số bàn, mã yêu cầu/đơn và tổng tạm tính nếu có.
- Khu vực yêu cầu mới chờ duyệt.
- Thông tin chi tiết yêu cầu: món, số lượng, ghi chú, giá và thời điểm gửi.
- Nút `Duyệt yêu cầu` và `Từ chối` (nếu quy trình cho phép từ chối, phải nhập lý do).

**Wireframe minh họa:**

```text
┌────────────────────────────────────────────────────────────┐
│ MÀN HÌNH PHỤC VỤ                         NV: Service01      │
├────────────────────────────────────────────────────────────┤
│ [Trống: 4] [Đang phục vụ: 5] [Chờ thanh toán: 1]           │
├─────────────────────────────┬──────────────────────────────┤
│ SƠ ĐỒ BÀN                   │ YÊU CẦU CHỜ DUYỆT             │
│                             │                              │
│ [B01 Trống] [B02 Đang dùng] │ Bàn 05 — YC-0008              │
│ [B03 Đang dùng] [B04 Trống] │ Cà phê sữa x2                │
│ [B05 Chờ duyệt] [B06 Trống] │ Trà đào x1                   │
│                             │ Tổng tạm tính: 100.000đ      │
│                             │                              │
│                             │ [Duyệt yêu cầu]              │
│                             │ [Từ chối]                    │
└─────────────────────────────┴──────────────────────────────┘
```

**Trạng thái và điều kiện:**

- Chỉ nhân viên phục vụ đã đăng nhập mới được duyệt yêu cầu.
- Trước khi duyệt, hệ thống kiểm tra bàn, lượt phục vụ, tình trạng món, giá và tính hợp lệ của yêu cầu.
- Khi duyệt thành công, hệ thống tạo/ghi nhận đơn chính thức và chuyển các dòng món hợp lệ sang hàng đợi pha chế.
- Nếu món hết, giá thay đổi hoặc bàn đã có lượt khác, không duyệt mù quáng; hiển thị nguyên nhân và yêu cầu xử lý phù hợp.
- Không cho duyệt lặp cùng một yêu cầu; thao tác gửi lại không được tạo đơn hoặc dòng món trùng.
- Yêu cầu bị từ chối phải hiển thị lý do để khách biết và điều chỉnh.

### 4.2. Màn hình S-02 — Danh sách món đã pha xong và xác nhận giao

**Mục đích:** Giúp nhân viên phục vụ giao đúng món, đúng bàn và tránh xác nhận giao trùng.

**Thành phần giao diện:**

- Danh sách món ở trạng thái `Đã pha xong`.
- Mã đơn, số bàn, tên món, số lượng và ghi chú.
- Nút xem chi tiết và nút `Xác nhận đã giao`.
- Bộ lọc theo bàn hoặc mã đơn.

**Wireframe minh họa:**

```text
┌────────────────────────────────────────────────┐
│ MÓN CHỜ GIAO                                    │
├────────────────────────────────────────────────┤
│ Bàn 05 — DH-0012                                │
│ Cà phê sữa x2                                   │
│ Ghi chú: Ít ngọt                                │
│ Trạng thái: ĐÃ PHA XONG                         │
│                         [Xác nhận đã giao]      │
├────────────────────────────────────────────────┤
│ Bàn 02 — DH-0010                                │
│ Trà đào x1                                      │
│ Ghi chú: Ít đá                                  │
│ Trạng thái: ĐÃ PHA XONG                         │
│                         [Xác nhận đã giao]      │
└────────────────────────────────────────────────┘
```

**Trạng thái và điều kiện:**

- Chỉ món đã pha xong mới xuất hiện trong danh sách chờ giao.
- Khi xác nhận, hệ thống chuyển món sang `Đã giao` và cập nhật giao diện khách hàng.
- Không cho xác nhận giao món đang pha hoặc đã giao.
- Nếu có người khác xác nhận trước, danh sách phải cập nhật và nút thao tác bị vô hiệu hóa.
- Nhân viên phục vụ cần kiểm tra số bàn trước khi giao món.

### 4.3. Màn hình S-03 — Kiểm tra đơn và tách hóa đơn

**Mục đích:** Cho phép nhân viên kiểm tra các món đủ điều kiện thanh toán và lập hóa đơn theo toàn bộ đơn hoặc theo món/số lượng khách yêu cầu.

**Thành phần giao diện:**

- Mã đơn, số bàn, trạng thái lượt.
- Danh sách các dòng món chưa hủy, số lượng, đơn giá đã chốt và số lượng đã giao.
- Khu vực chọn món/số lượng cần thanh toán riêng.
- Tổng tiền phần được chọn và số tiền còn lại chưa thanh toán.
- Nút tạo hóa đơn/tạm tính và nút xác nhận thu tiền.

**Wireframe minh họa:**

```text
┌────────────────────────────────────────────────────────────┐
│ THANH TOÁN — BÀN 05                 Đơn: DH-0012             │
├────────────────────────────────────────────────────────────┤
│ Món              SL   Đơn giá       Thành tiền   Chọn       │
│ Cà phê sữa        2    30.000đ        60.000đ    [x]        │
│ Trà đào           1    40.000đ        40.000đ    [ ]        │
│ Bạc xỉu           1    35.000đ        35.000đ    [x]        │
├────────────────────────────────────────────────────────────┤
│ Phần thanh toán đang chọn:                         95.000đ │
│ Tổng đơn tạm tính:                                 135.000đ │
│ Còn lại sau thanh toán này:                         40.000đ │
│                                                            │
│ [Tạo hóa đơn riêng] [Thanh toán toàn bộ]                   │
└────────────────────────────────────────────────────────────┘
```

**Trạng thái và điều kiện:**

- Chỉ các món chưa hủy, đã giao và chưa được thanh toán mới được đưa vào hóa đơn.
- Không cho chốt hóa đơn khi còn món chờ pha chế, đang pha chế hoặc chờ xử lý.
- Khi tách hóa đơn, nhân viên chọn món và số lượng; số lượng được thanh toán không vượt quá số lượng còn chưa thanh toán.
- Đơn giá sử dụng là đơn giá đã chốt tại thời điểm đặt món, không tự đổi theo giá thực đơn hiện tại.
- Sau khi tạo hóa đơn riêng, hệ thống cập nhật số lượng còn lại có thể thanh toán; không cho thanh toán trùng một phần số lượng.
- Khi đơn chuyển sang `Chờ thanh toán`, khóa gọi thêm và sửa/hủy. Nhân viên có thể mở lại đơn trước khi thu tiền theo quy định; khi mở lại phải tính lại tổng.
- Thanh toán một phần không tự kết thúc lượt phục vụ nếu vẫn còn món chưa thanh toán.

### 4.4. Màn hình S-04 — Xác nhận thu tiền và kết thúc lượt

**Mục đích:** Ghi nhận khoản tiền nhân viên đã nhận và hiển thị kết quả thanh toán.

**Thành phần giao diện:**

- Mã hóa đơn, bàn và danh sách món/số lượng thuộc hóa đơn.
- Số tiền phải thu.
- Phương thức thanh toán: tiền mặt hoặc chuyển khoản.
- Thông tin người thu và thời điểm thu do hệ thống ghi nhận.
- Nút xác nhận đã nhận tiền.
- Kết quả sau thanh toán và số tiền còn lại của lượt.

**Wireframe minh họa:**

```text
┌────────────────────────────────┐
│ XÁC NHẬN THANH TOÁN             │
├────────────────────────────────┤
│ Bàn: 05                         │
│ Hóa đơn: HD-0021                │
│ Cà phê sữa x2          60.000đ  │
│ Bạc xỉu x1             35.000đ  │
│                                │
│ Số tiền cần thu:        95.000đ │
│ Phương thức: [Tiền mặt     v]  │
│ Người thu: Service01           │
│                                │
│       [Xác nhận đã nhận tiền]  │
├────────────────────────────────┤
│ Sau thanh toán:                │
│ Đã thanh toán:          95.000đ│
│ Còn lại:                40.000đ│
│ Trạng thái lượt: Đang phục vụ  │
└────────────────────────────────┘
```

**Trạng thái và điều kiện:**

- Nhân viên chỉ xác nhận sau khi trực tiếp kiểm tra đã nhận tiền/chuyển khoản theo quy trình của quán.
- Phương thức, số tiền, người thu và thời điểm thu phải được lưu lại.
- Khi xác nhận thành công, hóa đơn chuyển sang `Đã thanh toán`; không cho xác nhận thu lần thứ hai.
- Nếu chỉ thanh toán một phần, lượt vẫn mở và giao diện hiển thị số tiền còn lại.
- Khi toàn bộ món hợp lệ đã giao và thanh toán hết, hệ thống kết thúc lượt phục vụ.
- Lượt không có món hoặc chỉ có món đã hủy được kết thúc không thu tiền; không tạo giao dịch thanh toán.

---

## 5. Giao diện quản lý

Giao diện quản lý dành cho chủ quán/người quản lý đã đăng nhập. Các chức năng được tổ chức theo nhóm để dễ tìm kiếm và hạn chế nhầm lẫn giữa quản lý thực đơn, bàn, tài khoản và báo cáo.

### 5.1. Màn hình Q-01 — Trang tổng quan quản lý

**Mục đích:** Cung cấp cái nhìn tổng quan về tình hình hoạt động và lối truy cập nhanh đến các chức năng quản trị.

**Thành phần giao diện:**

- Thanh điều hướng: Tổng quan, Thực đơn, Bàn/QR, Tài khoản, Tra cứu đơn, Doanh thu.
- Thẻ thống kê: doanh thu trong ngày, số đơn đã thanh toán, số bàn đang phục vụ.
- Danh sách đơn gần đây và trạng thái.
- Bộ chọn khoảng thời gian thống kê.

**Wireframe minh họa:**

```text
┌────────────────────────────────────────────────────────────┐
│ QUẢN LÝ QUÁN CÀ PHÊ                         Admin01         │
├───────────────┬────────────────────────────────────────────┤
│ Tổng quan     │ TỔNG QUAN                                   │
│ Thực đơn      │                                            │
│ Bàn / QR      │ Doanh thu hôm nay       2.450.000đ         │
│ Tài khoản     │ Đơn đã thanh toán       48                 │
│ Tra cứu đơn   │ Bàn đang phục vụ        5                  │
│ Doanh thu     │                                            │
│ Đăng xuất     │ Đơn gần đây                               │
│               │ DH-0012 | Bàn 05 | Đang phục vụ            │
│               │ DH-0011 | Bàn 03 | Đã thanh toán           │
│               │ DH-0010 | Bàn 02 | Chờ thanh toán          │
└───────────────┴────────────────────────────────────────────┘
```

**Trạng thái và điều kiện:**

- Chỉ tài khoản quản lý được truy cập trang quản trị.
- Số liệu doanh thu và số đơn đã thanh toán phải dựa trên giao dịch đã xác nhận thu tiền, không tính đơn đang mở hoặc đã hủy.
- Khi chưa có giao dịch trong khoảng thời gian chọn, hiển thị doanh thu bằng 0 và số đơn bằng 0.
- Khi tải dữ liệu thất bại, hiển thị thông báo lỗi và cho phép tải lại.

### 5.2. Màn hình Q-02 — Quản lý thực đơn và giá bán

**Mục đích:** Cho phép quản lý thêm, cập nhật thông tin món, nhóm món, giá và tình trạng phục vụ.

**Thành phần giao diện:**

- Bảng danh sách món: mã món, tên, nhóm, giá, tình trạng.
- Ô tìm kiếm và bộ lọc theo nhóm/tình trạng.
- Nút thêm món, sửa món và cập nhật tình trạng.
- Biểu mẫu nhập tên, mô tả, nhóm, giá và trạng thái.
- Thông báo kết quả lưu.

**Wireframe minh họa:**

```text
┌────────────────────────────────────────────────────────────┐
│ QUẢN LÝ THỰC ĐƠN                                             │
├────────────────────────────────────────────────────────────┤
│ [Tìm tên món........] [Nhóm: Tất cả v] [ + Thêm món ]       │
├────────────────────────────────────────────────────────────┤
│ Mã    Tên món       Nhóm       Giá         Tình trạng       │
│ M01   Cà phê sữa    Cà phê     30.000đ     Đang bán         │
│ M02   Bạc xỉu       Cà phê     35.000đ     Đang bán         │
│ M03   Trà đào       Trà        40.000đ     Tạm hết          │
│                                      [Sửa] [Đổi trạng thái] │
└────────────────────────────────────────────────────────────┘
```

**Trạng thái và điều kiện:**

- Giá phải là số nguyên dương tính bằng VND.
- Không cho lưu món thiếu tên, nhóm hoặc giá hợp lệ.
- Món tạm hết/ngừng bán không được khách đặt mới.
- Thay đổi giá không làm thay đổi đơn giá đã chốt của các dòng món được đặt trước đó.
- Món đã phát sinh giao dịch không bị xóa khỏi lịch sử; ưu tiên chuyển sang trạng thái ngừng bán.

### 5.3. Màn hình Q-03 — Quản lý bàn và mã QR

**Mục đích:** Quản lý danh sách bàn, trạng thái sử dụng và mã QR tương ứng.

**Thành phần giao diện:**

- Danh sách bàn: mã bàn, tên/số bàn, trạng thái, mã QR.
- Nút thêm bàn, cập nhật thông tin, xem/tải mã QR.
- Trạng thái bàn: đang hoạt động/ngừng sử dụng.
- Thông tin lượt phục vụ hiện tại nếu bàn đang có khách.

**Wireframe minh họa:**

```text
┌────────────────────────────────────────────────────────────┐
│ QUẢN LÝ BÀN / QR                                             │
├────────────────────────────────────────────────────────────┤
│ [ + Thêm bàn ]                                               │
├────────────────────────────────────────────────────────────┤
│ Bàn     Trạng thái       Lượt hiện tại       Thao tác       │
│ 01      Trống            —                   [QR] [Sửa]     │
│ 02      Đang phục vụ     LV-0031             [QR] [Sửa]     │
│ 03      Chờ thanh toán   LV-0032             [QR] [Sửa]     │
│ 04      Ngừng sử dụng    —                   [QR] [Sửa]     │
└────────────────────────────────────────────────────────────┘
```

**Trạng thái và điều kiện:**

- Mỗi QR phải xác định đúng một bàn.
- Không cho ngừng sử dụng bàn đang có lượt phục vụ mở.
- Bàn chỉ được xem là sẵn sàng đón lượt mới sau khi lượt cũ đã kết thúc.
- Truy cập QR không hợp lệ hoặc QR của bàn ngừng sử dụng phải hiển thị thông báo không thể đặt món.

### 5.4. Màn hình Q-04 — Quản lý tài khoản và quyền nhân viên

**Mục đích:** Cấp tài khoản, gán vai trò, khóa hoặc cập nhật tài khoản nhân viên.

**Thành phần giao diện:**

- Bảng tài khoản gồm tên đăng nhập, họ tên, vai trò và trạng thái.
- Nút tạo tài khoản, chỉnh sửa vai trò và khóa/mở khóa.
- Biểu mẫu nhập thông tin tài khoản và chọn vai trò.
- Xác nhận trước khi khóa tài khoản.

**Wireframe minh họa:**

```text
┌────────────────────────────────────────────────────────────┐
│ QUẢN LÝ TÀI KHOẢN                                            │
├────────────────────────────────────────────────────────────┤
│ [Tìm tài khoản........]                 [ + Tạo tài khoản ] │
├────────────────────────────────────────────────────────────┤
│ Tài khoản   Họ tên          Vai trò       Trạng thái        │
│ barista01   Nguyễn An       Pha chế       Hoạt động         │
│ service01   Trần Bình       Phục vụ       Hoạt động         │
│ admin01     Lê Minh         Quản lý       Hoạt động         │
│                                      [Sửa] [Khóa tài khoản] │
└────────────────────────────────────────────────────────────┘
```

**Trạng thái và điều kiện:**

- Tên đăng nhập không được trùng.
- Mỗi tài khoản có một vai trò phù hợp: pha chế, phục vụ hoặc quản lý.
- Chỉ quản lý được cấp tài khoản và thay đổi quyền.
- Tài khoản bị khóa không được tiếp tục thao tác; phiên đăng nhập cũ phải mất hiệu lực.
- Không xóa lịch sử giao dịch gắn với tài khoản đã bị khóa.

### 5.5. Màn hình Q-05 — Tra cứu đơn hàng

**Mục đích:** Hỗ trợ quản lý tìm kiếm và đối chiếu đơn theo mã, bàn, trạng thái hoặc khoảng thời gian.

**Thành phần giao diện:**

- Bộ lọc mã đơn, bàn, trạng thái, ngày bắt đầu và ngày kết thúc.
- Bảng kết quả gồm mã đơn, bàn, thời điểm tạo, trạng thái và tổng tiền.
- Nút xem chi tiết đơn và các hóa đơn/thanh toán liên quan.

**Wireframe minh họa:**

```text
┌────────────────────────────────────────────────────────────┐
│ TRA CỨU ĐƠN HÀNG                                             │
├────────────────────────────────────────────────────────────┤
│ Mã đơn: [........] Bàn: [Tất cả v] Trạng thái: [Tất cả v]   │
│ Từ ngày: [01/10/2026] Đến ngày: [04/10/2026] [Tìm kiếm]    │
├────────────────────────────────────────────────────────────┤
│ Mã đơn    Bàn   Ngày tạo       Trạng thái       Tổng tiền   │
│ DH-0012   05    04/10 10:05    Đang phục vụ     135.000đ    │
│ DH-0011   03    04/10 09:20    Đã thanh toán    60.000đ     │
│ DH-0010   02    03/10 18:10    Đã hủy            0đ         │
│                                      [Xem chi tiết]         │
└────────────────────────────────────────────────────────────┘
```

**Trạng thái và điều kiện:**

- Tra cứu theo ngày tạo đơn; kết quả phải thể hiện rõ trạng thái để tránh nhầm đơn đang mở với đơn đã thanh toán.
- Cho phép tìm thấy cả đơn đang mở và đơn đã hủy để phục vụ đối chiếu.
- Ngày bắt đầu sau ngày kết thúc phải được báo không hợp lệ.
- Nếu không có kết quả, hiển thị thông báo `Không tìm thấy đơn phù hợp`; không xem đây là lỗi hệ thống.

### 5.6. Màn hình Q-06 — Thống kê doanh thu

**Mục đích:** Hiển thị doanh thu và số đơn đã thanh toán trong khoảng thời gian được chọn.

**Thành phần giao diện:**

- Bộ chọn khoảng ngày.
- Thẻ tổng doanh thu và số đơn đã thanh toán.
- Biểu đồ doanh thu theo ngày (nếu có dữ liệu).
- Bảng chi tiết theo ngày hoặc giao dịch.
- Ghi chú cách tính: doanh thu được tính theo thời điểm xác nhận thu tiền.

**Wireframe minh họa:**

```text
┌────────────────────────────────────────────────────────────┐
│ THỐNG KÊ DOANH THU                                           │
├────────────────────────────────────────────────────────────┤
│ Từ ngày: [01/10/2026] Đến ngày: [04/10/2026] [Xem báo cáo]  │
├──────────────────────────────┬─────────────────────────────┤
│ TỔNG DOANH THU               │ SỐ ĐƠN ĐÃ THANH TOÁN        │
│ 8.450.000đ                   │ 126                         │
├──────────────────────────────┴─────────────────────────────┤
│ BIỂU ĐỒ DOANH THU THEO NGÀY                                 │
│ 01/10  ███████                                               │
│ 02/10  ██████████                                            │
│ 03/10  █████                                                 │
│ 04/10  █████████                                             │
├────────────────────────────────────────────────────────────┤
│ Ghi chú: tính theo thời điểm thu tiền, không theo ngày tạo  │
│ đơn. Đơn đang mở/đã hủy không được tính vào doanh thu.       │
└────────────────────────────────────────────────────────────┘
```

**Trạng thái và điều kiện:**

- Chỉ tính các hóa đơn/đơn đã được xác nhận thanh toán.
- Doanh thu được ghi nhận theo thời điểm thu tiền, không theo thời điểm tạo đơn.
- Khoảng ngày tính trọn ngày đầu và ngày cuối theo giờ Việt Nam.
- Khoảng thời gian không có giao dịch phải hiển thị doanh thu 0 và số đơn 0.
- Khoảng ngày đảo ngược phải hiển thị lỗi nhập liệu và không thực hiện thống kê.

---

## 6. Bảng đối chiếu màn hình với chức năng

Bảng dưới đây liên kết các màn hình với mã chức năng CN-01 đến CN-15 trong Project Proposal. Một chức năng có thể xuất hiện ở nhiều màn hình vì mỗi vai trò thực hiện một phần khác nhau của cùng quy trình.

| Mã màn hình | Vai trò | Chức năng liên quan | Trạng thái/điều kiện thao tác |
|---|---|---|---|
| K-01 — Truy cập bàn và thực đơn | Khách hàng | CN-01 | QR hợp lệ mới hiển thị bàn và thực đơn; món hết/ngừng bán không thể thêm vào giỏ |
| K-02 — Chi tiết món và giỏ hàng | Khách hàng | CN-02 | Số lượng phải là số nguyên dương; kiểm tra lại tình trạng món và giá trước khi gửi |
| K-03 — Yêu cầu đầu tiên chờ duyệt | Khách hàng | CN-02, CN-04 | Hiển thị rõ trạng thái chờ duyệt; chưa chuyển sang pha chế cho đến khi phục vụ xác nhận |
| K-04 — Theo dõi đơn và tiến độ món | Khách hàng | CN-04 | Theo dõi riêng từng dòng món; trạng thái phản ánh đúng tiến độ pha chế và giao |
| K-05 — Gọi thêm, sửa hoặc hủy món | Khách hàng | CN-03, CN-05 | Gọi thêm chỉ khi lượt đang mở; sửa/hủy chỉ khi món còn chờ pha chế và đủ điều kiện |
| P-01 — Hàng đợi pha chế (KDS) | Nhân viên pha chế | CN-06 | Chỉ nhận món đã được xác nhận; cập nhật theo thứ tự trạng thái hợp lệ |
| P-02 — Chi tiết pha chế và cập nhật món | Nhân viên pha chế | CN-06, CN-07 | Bắt buộc có lý do khi báo không thể phục vụ; không được xác nhận giao hoặc thu tiền |
| S-01 — Tổng quan bàn và yêu cầu chờ duyệt | Nhân viên phục vụ | CN-02, CN-10, CN-12 | Phải đăng nhập đúng vai trò; kiểm tra bàn, lượt và món trước khi duyệt yêu cầu đầu |
| S-02 — Món đã pha xong và xác nhận giao | Nhân viên phục vụ | CN-08 | Chỉ xác nhận món đã pha xong; không giao trùng hoặc giao sai bàn |
| S-03 — Kiểm tra đơn và tách hóa đơn | Nhân viên phục vụ | CN-09 | Chỉ chọn món đã giao, chưa hủy và chưa thanh toán; số lượng tách không vượt số lượng còn lại |
| S-04 — Xác nhận thu tiền | Nhân viên phục vụ | CN-09, CN-12 | Lưu số tiền, phương thức, người thu và thời điểm; không xác nhận thanh toán trùng |
| Q-01 — Tổng quan quản lý | Quản lý | CN-14, CN-15 | Chỉ quản lý truy cập; số liệu chỉ tính giao dịch đã thanh toán |
| Q-02 — Quản lý thực đơn và giá bán | Quản lý | CN-11 | Giá là số nguyên dương; cập nhật món không làm thay đổi giá đã chốt trong đơn cũ |
| Q-03 — Quản lý bàn và mã QR | Quản lý | CN-12 | QR định danh đúng bàn; không ngừng sử dụng bàn đang có lượt mở |
| Q-04 — Quản lý tài khoản và quyền | Quản lý | CN-10, CN-13 | Tên đăng nhập duy nhất; khóa tài khoản phải chấm dứt quyền của phiên cũ |
| Q-05 — Tra cứu đơn hàng | Quản lý | CN-14 | Tìm theo mã, bàn, trạng thái và ngày tạo; ngày bắt đầu không được sau ngày kết thúc |
| Q-06 — Thống kê doanh thu | Quản lý | CN-15 | Tính theo thời điểm thu tiền; không tính đơn đang mở hoặc đã hủy |

---

## 7. Đối chiếu các tình huống nghiệp vụ và tiêu chí chấp nhận

| Tiêu chí | Màn hình liên quan | Nội dung cần thể hiện trên giao diện |
|---|---|---|
| TC-01 | K-01, Q-03 | QR xác định đúng bàn; QR sai hoặc bàn ngừng sử dụng phải báo không thể đặt |
| TC-02 | K-02, P-01 | Gửi đúng món, số lượng, ghi chú; pha chế chỉ nhận được yêu cầu sau khi được xác nhận |
| TC-03 | K-02, Q-02 | Món hết trước khi gửi làm yêu cầu bị từ chối toàn bộ và chỉ rõ món không hợp lệ |
| TC-04 | K-02, K-04, Q-02 | Yêu cầu khách xác nhận khi giá đổi trước lúc gửi; giữ nguyên giá của món đã lưu |
| TC-05 | K-03, S-01 | Không tạo yêu cầu/đơn trùng khi gửi lại; hai yêu cầu riêng của cùng bàn không ghi đè nhau |
| TC-06 | P-01, P-02, K-04, S-02 | Hiển thị đúng chuỗi trạng thái pha chế và giao món |
| TC-07 | K-05 | Chỉ sửa/hủy khi còn chờ pha chế; cập nhật đúng số lượng và tổng tiền |
| TC-08 | P-02, K-04, K-05 | Bắt buộc nhập lý do món không thể phục vụ; khách xác nhận hủy hoặc tự chọn món thay thế |
| TC-09 | S-03 | Chỉ chốt khi món hợp lệ đã giao và không còn món chờ xử lý; khóa thao tác khi chờ thanh toán |
| TC-10 | S-04 | Ghi nhận thu tiền đúng một lần; thanh toán thành công mới kết thúc lượt khi đủ điều kiện |
| TC-11 | K-01, K-04 | Khách của lượt cũ không truy cập được đơn của lượt mới tại cùng bàn |
| TC-12 | S-01, S-04 | Lượt toàn món hủy được kết thúc không thu tiền, không tạo doanh thu |
| TC-13 | S-01, Q-04 | Đăng nhập/đăng xuất và phân quyền theo vai trò; phiên cũ mất quyền khi đăng xuất hoặc tài khoản bị khóa |
| TC-14 | Q-02, Q-03, Q-04 | Kiểm tra dữ liệu thực đơn, QR bàn và tài khoản trước khi lưu |
| TC-15 | Q-05, Q-06 | Tra cứu được đơn theo bộ lọc; doanh thu chỉ gồm đơn đã thanh toán |
| TC-16 | Q-06 | Tính doanh thu theo ngày thanh toán, xử lý khoảng ngày rỗng và khoảng ngày không hợp lệ |
| TC-17 | K-02, K-05, P-01, S-02, S-04 | Cập nhật đồng thời không làm mất món, giao trùng hoặc thu tiền trùng; lỗi kết nối không được báo thành công giả |

---

## 8. Hệ thiết kế thống nhất (Design System) và Ánh xạ 4 khu vực ứng dụng web

### 8.1. Thống nhất hệ thiết kế trên toàn ứng dụng (`apps/web/`)

Toàn bộ ứng dụng web được đồng bộ giao diện vận hành thực tế cho **4 khu vực vai trò** với thanh điều hướng thống nhất trên cùng (**G18 COFFEE** — `Khách hàng`, `Phục vụ POS`, `Pha chế KDS`, `Quản lý`):

- **Bảng màu chuẩn:** Nền giấy sáng `#f5f3ed`, thẻ trắng `#ffffff`, thanh điều hướng xanh đậm `#16241f`, màu nhấn chính `#245942`, viền `#c8d1c8`; màu trạng thái nhất quán gồm xanh lá (`#245942`), hổ phách (`#8a5a08`), đỏ (`#9a302d`) và xanh dương (`#1e5bb2`).
- **Tối ưu hiển thị responsive:** Hỗ trợ tốt từ màn hình điện thoại (khách hàng quét QR tại bàn) đến máy tính bảng và máy tính để bàn (POS, KDS, Quản trị).

### 8.2. Tổng hợp 6 chức năng tương tác khu vực Quản lý (`/admin`)

Khu vực `/admin` (`apps/web/src/areas/admin/Admin.tsx`) bao phủ đầy đủ **6 chức năng quản trị** tương ứng với các màn hình `Q-01` đến `Q-06`:

| Màn hình (`/admin`) | Chức năng & quy định liên quan | Nội dung & ràng buộc hiển thị |
| --- | --- | --- |
| **Thực đơn & Giá bán** | `CN-11`, `QD-03`, `QD-05` | Danh sách món theo nhóm, cập nhật giá bán (chỉ áp dụng cho món mới), đổi tình trạng (`Còn món` / `Tạm hết` / `Ngừng bán`), chặn xóa cứng món đã phát sinh giao dịch. |
| **Bàn & Mã QR** | `CN-12`, `QD-01`, `TC-14` | Danh sách bàn theo khu vực, mã QR tĩnh duy nhất, trạng thái lượt hiện tại (`Đang có khách` / `Trống`), chặn chuyển sang `Ngừng dùng` khi bàn đang có lượt mở. |
| **Tài khoản nhân viên** | `CN-13`, `QD-02`, `TC-13` | Quản lý tài khoản theo 3 vai trò rời nhau (`ADMIN`, `WAITER`, `BARISTA`), khóa/mở khóa tài khoản (thu hồi ngay các phiên đang hoạt động). |
| **Tra cứu đơn hàng** | `CN-14`, `QD-11`, `TC-15` | Bảng đơn hàng kèm mã đơn, bàn, thời điểm tạo, trạng thái (`Đã thanh toán`, `Đang mở`, `Đã hủy`), tổng đơn, số tiền đã thu và số hóa đơn tách. |
| **Thống kê doanh thu** | `CN-15`, `QD-11`, `TC-16` | Bộ lọc `Từ ngày` – `Đến ngày` (báo lỗi nếu ngày bắt đầu > ngày kết thúc), hiển thị 3 chỉ số KPI: Tổng doanh thu đã thu, Số đơn hoàn tất, Số giao dịch thu tiền. |
| **Đăng nhập nội bộ** | `CN-10`, `QD-02` | Biểu mẫu đăng nhập cho nhân viên (Quản lý / Phục vụ / Pha chế); khách hàng quét QR không cần tài khoản. |

### 8.3. Bảng ánh xạ 4 khu vực giao diện ↔ Chức năng (`CN-01`–`CN-15`)

| Khu vực / Route | Đối tượng sử dụng | Mã màn hình liên quan | Chức năng bao phủ |
| --- | --- | --- | --- |
| `/menu` | Khách hàng (quét QR) | `K-01` – `K-05` | `CN-01`, `CN-02`, `CN-03`, `CN-04`, `CN-05` |
| `/pos` | Nhân viên phục vụ (`WAITER`) | `S-01` – `S-04` | `CN-02` (duyệt), `CN-08`, `CN-09`, `CN-12` (lượt) |
| `/kds` | Nhân viên pha chế (`BARISTA`) | `P-01` – `P-02` | `CN-06`, `CN-07` |
| `/admin` | Quản lý quán (`ADMIN`) | `Q-01` – `Q-06` | `CN-10`, `CN-11`, `CN-12` (bàn/QR), `CN-13`, `CN-14`, `CN-15` |

---

## 9. Kết luận

Phụ lục đã phác thảo giao diện cho bốn nhóm người dùng của hệ thống: khách hàng, nhân viên pha chế, nhân viên phục vụ và quản lý. Các màn hình được tổ chức theo quy trình sử dụng thực tế, từ quét QR, chọn món, chờ duyệt, pha chế, giao món đến thanh toán và quản trị.

Thiết kế chú trọng việc thể hiện trạng thái và điều kiện thao tác để giao diện không chỉ hỗ trợ người dùng thực hiện chức năng mà còn hạn chế các tình huống sai nghiệp vụ như gửi trùng yêu cầu, sửa món sau khi đã pha chế, giao món trùng hoặc thanh toán vượt số lượng. Các wireframe và hệ thiết kế thống nhất trên 4 khu vực `/menu`, `/pos`, `/kds`, `/admin` đã được đối chiếu đồng bộ với mô hình quan niệm (Mục 2), thiết kế kiến trúc (Mục 3) và thiết kế dữ liệu (Mục 4).
