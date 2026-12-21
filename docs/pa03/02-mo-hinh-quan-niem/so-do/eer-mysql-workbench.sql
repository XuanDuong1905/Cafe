-- ============================================================================
-- SCRIPT THAM KHẢO ĐỂ REVERSE ENGINEER SƠ ĐỒ EER TRONG MYSQL WORKBENCH
-- Hệ thống quản lý quán cà phê — Nhóm 18 (PA03 · Mục 2: Mô hình quan niệm)
-- ============================================================================
-- LƯU Ý QUAN TRỌNG:
-- 1. File này chỉ dùng để nhập vào MySQL Workbench (File -> Import ->
--    Reverse Engineer MySQL Create Script...) nhằm dựng nhanh mô hình EER.
-- 2. Đặc tả lược đồ vật lý PostgreSQL (kiểu dữ liệu, chỉ mục, migration) và
--    cấu trúc khóa Redis chính thức thuộc Mục 4 (Thiết kế dữ liệu).
-- 3. Hai thực thể `yeu_cau_cho_duyet` và `dong_yeu_cau_tam` ở đây chỉ đại diện
--    cho thực thể ngữ nghĩa TẠM THỜI (lưu ở bộ nhớ đệm Redis có TTL trong thiết
--    kế thực tế, KHÔNG phải bảng lưu đơn chính thức trong PostgreSQL).
-- ============================================================================

CREATE SCHEMA IF NOT EXISTS cafe_eer_conceptual
  DEFAULT CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE cafe_eer_conceptual;

-- ----------------------------------------------------------------------------
-- 1. ĐỊNH DANH & PHÂN QUYỀN (CN-10, CN-13 · QD-02)
-- ----------------------------------------------------------------------------

CREATE TABLE vai_tro (
  ma_vai_tro       VARCHAR(20)  NOT NULL COMMENT 'QUAN_LY | PHUC_VU | PHA_CHE',
  ten_vai_tro      VARCHAR(100) NOT NULL,
  mo_ta_quyen_han  VARCHAR(255) NULL,
  PRIMARY KEY (ma_vai_tro),
  UNIQUE KEY uq_vai_tro_ten (ten_vai_tro)
) COMMENT='Vai trò nghiệp vụ nội bộ (ràng buộc rời nhau: 1 tài khoản = 1 vai trò)';

CREATE TABLE tai_khoan (
  ma_tai_khoan      VARCHAR(36)  NOT NULL,
  ma_vai_tro        VARCHAR(20)  NOT NULL,
  ten_dang_nhap     VARCHAR(64)  NOT NULL,
  mat_khau_xac_thuc VARCHAR(255) NOT NULL COMMENT 'Thông tin xác thực đăng nhập (băm bảo mật ở tầng cài đặt)',
  ho_ten            VARCHAR(120) NOT NULL,
  trang_thai        VARCHAR(20)  NOT NULL DEFAULT 'HOAT_DONG' COMMENT 'HOAT_DONG | BI_KHOA',
  thoi_diem_tao     DATETIME     NOT NULL,
  PRIMARY KEY (ma_tai_khoan),
  UNIQUE KEY uq_tai_khoan_ten_dang_nhap (ten_dang_nhap),
  CONSTRAINT fk_tai_khoan_vai_tro
    FOREIGN KEY (ma_vai_tro) REFERENCES vai_tro (ma_vai_tro)
) COMMENT='Tài khoản nhân viên và quản lý (khách hàng không có tài khoản)';

CREATE TABLE phien_dang_nhap (
  ma_phien          VARCHAR(36)  NOT NULL,
  ma_tai_khoan      VARCHAR(36)  NOT NULL,
  trang_thai_phien  VARCHAR(20)  NOT NULL DEFAULT 'HIEU_LUC' COMMENT 'HIEU_LUC | DA_THU_HOI',
  thoi_diem_bat_dau DATETIME     NOT NULL,
  thoi_diem_het_han DATETIME     NOT NULL,
  thoi_diem_thu_hoi DATETIME     NULL COMMENT 'Ghi nhận khi đăng xuất hoặc bị khóa tài khoản (QD-02)',
  PRIMARY KEY (ma_phien),
  CONSTRAINT fk_phien_tai_khoan
    FOREIGN KEY (ma_tai_khoan) REFERENCES tai_khoan (ma_tai_khoan)
) COMMENT='Thực thể yếu: phiên đăng nhập giúp chấm dứt quyền ngay khi đăng xuất hoặc khóa tài khoản';

-- ----------------------------------------------------------------------------
-- 2. THỰC ĐƠN & GIÁ BÁN (CN-01, CN-11 · QD-03)
-- ----------------------------------------------------------------------------

CREATE TABLE nhom_mon (
  ma_nhom_mon         VARCHAR(36)  NOT NULL,
  ten_nhom_mon        VARCHAR(100) NOT NULL,
  thu_tu_hien_thi     INT          NOT NULL DEFAULT 0,
  trang_thai_hien_thi VARCHAR(20)  NOT NULL DEFAULT 'HOAT_DONG' COMMENT 'HOAT_DONG | AN',
  PRIMARY KEY (ma_nhom_mon),
  UNIQUE KEY uq_nhom_mon_ten (ten_nhom_mon)
) COMMENT='Danh mục phân loại món trong thực đơn';

CREATE TABLE mon (
  ma_mon           VARCHAR(36)  NOT NULL,
  ma_nhom_mon      VARCHAR(36)  NOT NULL,
  ten_mon          VARCHAR(150) NOT NULL,
  mo_ta            TEXT         NULL,
  gia_ban_vnd      INT          NOT NULL COMMENT 'Số nguyên dương tính bằng VND (QD-03)',
  tinh_trang       VARCHAR(20)  NOT NULL DEFAULT 'CON_MON' COMMENT 'CON_MON | TAM_HET | NGUNG_BAN',
  PRIMARY KEY (ma_mon),
  CONSTRAINT fk_mon_nhom_mon
    FOREIGN KEY (ma_nhom_mon) REFERENCES nhom_mon (ma_nhom_mon),
  CONSTRAINT chk_mon_gia_duong CHECK (gia_ban_vnd > 0)
) COMMENT='Thông tin món; món đã phát sinh giao dịch không xóa cứng khỏi lịch sử (QD-03)';

-- ----------------------------------------------------------------------------
-- 3. BÀN, MÃ QR & LƯỢT PHỤC VỤ (CN-01, CN-12 · QD-01)
-- ----------------------------------------------------------------------------

CREATE TABLE ban (
  ma_ban           VARCHAR(36)  NOT NULL,
  so_hieu_ban      VARCHAR(40)  NOT NULL,
  ma_qr_tinh       VARCHAR(128) NOT NULL COMMENT 'Mã QR tĩnh định danh duy nhất bàn',
  tinh_trang_dung  VARCHAR(20)  NOT NULL DEFAULT 'DANG_DUNG' COMMENT 'DANG_DUNG | NGUNG_DUNG',
  trang_thai_ban   VARCHAR(20)  NOT NULL DEFAULT 'TRONG' COMMENT 'TRONG | CO_KHACH | CHO_THANH_TOAN',
  PRIMARY KEY (ma_ban),
  UNIQUE KEY uq_ban_so_hieu (so_hieu_ban),
  UNIQUE KEY uq_ban_qr (ma_qr_tinh)
) COMMENT='Bàn phục vụ tại quán; không được chuyển NGUNG_DUNG khi còn lượt đang mở (QD-01)';

CREATE TABLE luot_phuc_vu (
  ma_luot          VARCHAR(36)  NOT NULL,
  ma_ban           VARCHAR(36)  NOT NULL,
  ma_nv_duyet_mo   VARCHAR(36)  NOT NULL COMMENT 'Nhân viên phục vụ duyệt mở lượt',
  ma_nv_dong_luot  VARCHAR(36)  NULL COMMENT 'Nhân viên phục vụ xác nhận kết thúc lượt (0..1)',
  trang_thai_luot  VARCHAR(20)  NOT NULL DEFAULT 'DANG_MO' COMMENT 'DANG_MO | DA_KET_THUC',
  thoi_diem_mo     DATETIME     NOT NULL,
  thoi_diem_dong   DATETIME     NULL,
  ly_do_ket_thuc   VARCHAR(50)  NULL COMMENT 'THU_DU | LUOT_RONG | HUY_TOAN_BO',
  PRIMARY KEY (ma_luot),
  CONSTRAINT fk_luot_ban
    FOREIGN KEY (ma_ban) REFERENCES ban (ma_ban),
  CONSTRAINT fk_luot_nv_mo
    FOREIGN KEY (ma_nv_duyet_mo) REFERENCES tai_khoan (ma_tai_khoan),
  CONSTRAINT fk_luot_nv_dong
    FOREIGN KEY (ma_nv_dong_luot) REFERENCES tai_khoan (ma_tai_khoan)
) COMMENT='Mỗi bàn chỉ có tối đa 01 lượt đang mở (DANG_MO) tại cùng một thời điểm (QD-01)';

CREATE TABLE quyen_tham_gia_luot (
  ma_quyen_luot    VARCHAR(36)  NOT NULL,
  ma_luot          VARCHAR(36)  NOT NULL,
  trang_thai       VARCHAR(20)  NOT NULL DEFAULT 'HIEU_LUC' COMMENT 'HIEU_LUC | HET_HIEU_LUC',
  thoi_diem_cap    DATETIME     NOT NULL,
  PRIMARY KEY (ma_quyen_luot),
  CONSTRAINT fk_quyen_luot
    FOREIGN KEY (ma_luot) REFERENCES luot_phuc_vu (ma_luot)
) COMMENT='Thực thể yếu (1 : 0..* với Lượt phục vụ): cô lập quyền khách giữa lượt cũ và lượt mới (TC-11)';

-- ----------------------------------------------------------------------------
-- 4. YÊU CẦU ĐẶT MÓN CHỜ DUYỆT — THỰC THỂ TẠM (BỘ ĐỆM REDIS CÓ TTL)
-- ----------------------------------------------------------------------------

CREATE TABLE yeu_cau_cho_duyet (
  ma_yeu_cau_tam    VARCHAR(64)  NOT NULL COMMENT 'Mã định danh chống gửi trùng (idempotency)',
  ma_ban            VARCHAR(36)  NOT NULL,
  trang_thai        VARCHAR(20)  NOT NULL DEFAULT 'PENDING' COMMENT 'PENDING | DA_DUYET | DA_HUY | HET_HAN',
  thoi_diem_gui     DATETIME     NOT NULL,
  thoi_diem_het_han DATETIME     NOT NULL COMMENT 'Hết hạn tự động theo TTL trong Redis',
  PRIMARY KEY (ma_yeu_cau_tam),
  CONSTRAINT fk_yeu_cau_tam_ban
    FOREIGN KEY (ma_ban) REFERENCES ban (ma_ban)
) COMMENT='[TẠM - REDIS TTL] Yêu cầu đặt món chờ phục vụ xác nhận khách thực; chưa là đơn chính thức';

CREATE TABLE dong_yeu_cau_tam (
  ma_yeu_cau_tam   VARCHAR(64)  NOT NULL,
  stt_dong         INT          NOT NULL,
  ma_mon           VARCHAR(36)  NOT NULL,
  so_luong         INT          NOT NULL,
  don_gia_xac_nhan INT          NOT NULL COMMENT 'Đơn giá khách đã xác nhận lúc gửi (VND, QD-05)',
  ghi_chu          VARCHAR(255) NULL,
  PRIMARY KEY (ma_yeu_cau_tam, stt_dong),
  CONSTRAINT fk_dong_tam_yeu_cau
    FOREIGN KEY (ma_yeu_cau_tam) REFERENCES yeu_cau_cho_duyet (ma_yeu_cau_tam),
  CONSTRAINT fk_dong_tam_mon
    FOREIGN KEY (ma_mon) REFERENCES mon (ma_mon),
  CONSTRAINT chk_dong_tam_sl CHECK (so_luong > 0),
  CONSTRAINT chk_dong_tam_gia CHECK (don_gia_xac_nhan > 0)
) COMMENT='[TẠM - REDIS TTL] Thực thể yếu: mỗi yêu cầu chờ duyệt phải có ít nhất 1 dòng món (QD-04)';

-- ----------------------------------------------------------------------------
-- 5. ĐƠN HÀNG, DÒNG MÓN & NHẬT KÝ THAY ĐỔI (CN-02–CN-08 · QD-04–QD-08)
-- ----------------------------------------------------------------------------

CREATE TABLE don_hang (
  ma_don_hang        VARCHAR(36)  NOT NULL,
  ma_luot            VARCHAR(36)  NOT NULL,
  trang_thai_don     VARCHAR(25)  NOT NULL DEFAULT 'DANG_MO' COMMENT 'DANG_MO | CHO_THANH_TOAN | DA_THANH_TOAN | DA_HUY',
  thoi_diem_tao      DATETIME     NOT NULL COMMENT 'Căn cứ tra cứu đơn hàng (CN-14 · QD-11)',
  thoi_diem_hoan_tat DATETIME     NULL COMMENT 'Thời điểm trả hết đơn, căn cứ đếm số đơn hoàn tất (CN-15)',
  PRIMARY KEY (ma_don_hang),
  UNIQUE KEY uq_don_hang_luot (ma_luot),
  CONSTRAINT fk_don_hang_luot
    FOREIGN KEY (ma_luot) REFERENCES luot_phuc_vu (ma_luot)
) COMMENT='Tập hợp toàn bộ món trong một lượt phục vụ (quan hệ 1 : 0..1 với Lượt phục vụ)';

CREATE TABLE dong_mon (
  ma_dong_mon        VARCHAR(36)  NOT NULL,
  ma_don_hang        VARCHAR(36)  NOT NULL,
  ma_mon             VARCHAR(36)  NOT NULL,
  ma_yeu_cau_gui     VARCHAR(64)  NOT NULL COMMENT 'Mã lượt gửi (chống tạo trùng khi gửi lại hoặc duyệt lại · QD-12)',
  stt_trong_yeu_cau  INT          NOT NULL,
  so_luong           INT          NOT NULL,
  don_gia_chot_vnd   INT          NOT NULL COMMENT 'Đơn giá bất biến sau khi chốt (QD-05)',
  ghi_chu            VARCHAR(255) NULL COMMENT 'Ghi chú tự do',
  tien_do            VARCHAR(20)  NOT NULL DEFAULT 'CONFIRMED' COMMENT 'CONFIRMED -> PREPARING -> READY -> SERVED (QD-06)',
  tinh_trang_xu_ly   VARCHAR(20)  NOT NULL DEFAULT 'BINH_THUONG' COMMENT 'BINH_THUONG | CHO_XU_LY | DA_HUY (QD-07, QD-08)',
  thoi_diem_ghi_nhan DATETIME     NOT NULL,
  PRIMARY KEY (ma_dong_mon),
  UNIQUE KEY uq_dong_mon_idempotent (ma_don_hang, ma_yeu_cau_gui, stt_trong_yeu_cau),
  CONSTRAINT fk_dong_mon_don_hang
    FOREIGN KEY (ma_don_hang) REFERENCES don_hang (ma_don_hang),
  CONSTRAINT fk_dong_mon_mon
    FOREIGN KEY (ma_mon) REFERENCES mon (ma_mon),
  CONSTRAINT chk_dong_mon_sl CHECK (so_luong > 0),
  CONSTRAINT chk_dong_mon_gia CHECK (don_gia_chot_vnd > 0)
) COMMENT='Thực thể yếu: mỗi dòng gọi thêm có tiến độ và đơn giá chốt độc lập (QD-05, QD-06)';

CREATE TABLE nhat_ky_dong_mon (
  ma_nhat_ky       VARCHAR(36)  NOT NULL,
  ma_dong_mon      VARCHAR(36)  NOT NULL,
  ma_tai_khoan_nv  VARCHAR(36)  NULL COMMENT 'Tác nhân nhân viên (XOR với ma_quyen_luot)',
  ma_quyen_luot    VARCHAR(36)  NULL COMMENT 'Tác nhân khách thuộc lượt (XOR với ma_tai_khoan_nv)',
  loai_su_kien     VARCHAR(30)  NOT NULL COMMENT 'SUA_SO_LUONG | SUA_GHI_CHU | HUY_MON | BAO_KHONG_THE_PHUC_VU | DOI_TIEN_DO',
  gia_tri_truoc    VARCHAR(255) NULL,
  gia_tri_sau      VARCHAR(255) NULL,
  ly_do            VARCHAR(255) NULL COMMENT 'Ghi nhận khi sửa/hủy; bắt buộc khi báo không thể phục vụ (QD-07, QD-08)',
  thoi_diem        DATETIME     NOT NULL,
  PRIMARY KEY (ma_nhat_ky),
  CONSTRAINT fk_nk_dong_mon
    FOREIGN KEY (ma_dong_mon) REFERENCES dong_mon (ma_dong_mon),
  CONSTRAINT fk_nk_tai_khoan
    FOREIGN KEY (ma_tai_khoan_nv) REFERENCES tai_khoan (ma_tai_khoan),
  CONSTRAINT fk_nk_quyen_luot
    FOREIGN KEY (ma_quyen_luot) REFERENCES quyen_tham_gia_luot (ma_quyen_luot),
  CONSTRAINT chk_nk_xor_tac_nhan CHECK (
    (ma_tai_khoan_nv IS NOT NULL AND ma_quyen_luot IS NULL) OR
    (ma_tai_khoan_nv IS NULL AND ma_quyen_luot IS NOT NULL)
  )
) COMMENT='Thực thể yếu: lưu dấu vết người thực hiện, thời điểm, lý do khi thay đổi dòng món (QD-07, QD-08)';

-- ----------------------------------------------------------------------------
-- 6. HÓA ĐƠN TÁCH MÓN & GIAO DỊCH THANH TOÁN (CN-09, CN-14, CN-15 · QD-09–QD-11)
-- ----------------------------------------------------------------------------

CREATE TABLE hoa_don (
  ma_hoa_don       VARCHAR(36)  NOT NULL,
  ma_don_hang      VARCHAR(36)  NOT NULL,
  ma_nv_lap        VARCHAR(36)  NOT NULL COMMENT 'Nhân viên phục vụ lập hóa đơn',
  trang_thai_hd    VARCHAR(20)  NOT NULL DEFAULT 'CHO_THU' COMMENT 'CHO_THU | DA_THU | DA_HUY (tối đa 01 CHO_THU/đơn)',
  tong_tien_vnd    INT          NOT NULL COMMENT 'Tổng thành tiền các mục phân bổ, không giảm giá/phụ phí (QD-09)',
  thoi_diem_lap    DATETIME     NOT NULL,
  PRIMARY KEY (ma_hoa_don),
  CONSTRAINT fk_hoa_don_don_hang
    FOREIGN KEY (ma_don_hang) REFERENCES don_hang (ma_don_hang),
  CONSTRAINT fk_hoa_don_nv_lap
    FOREIGN KEY (ma_nv_lap) REFERENCES tai_khoan (ma_tai_khoan),
  CONSTRAINT chk_hoa_don_tong_duong CHECK (tong_tien_vnd > 0)
) COMMENT='Hóa đơn toàn bộ hoặc hóa đơn tách riêng theo món/số lượng (QD-09, QD-10)';

CREATE TABLE chi_tiet_hoa_don (
  ma_hoa_don       VARCHAR(36)  NOT NULL,
  ma_dong_mon      VARCHAR(36)  NOT NULL,
  so_luong_phan_bo INT          NOT NULL COMMENT 'Tổng phân bổ trên các HĐ CHO_THU/DA_THU <= số lượng Dòng món',
  don_gia_chot_vnd INT          NOT NULL COMMENT 'Đối chiếu đơn giá đã chốt của Dòng món',
  thanh_tien_vnd   INT          NOT NULL COMMENT 'so_luong_phan_bo * don_gia_chot_vnd',
  PRIMARY KEY (ma_hoa_don, ma_dong_mon),
  CONSTRAINT fk_cthd_hoa_don
    FOREIGN KEY (ma_hoa_don) REFERENCES hoa_don (ma_hoa_don),
  CONSTRAINT fk_cthd_dong_mon
    FOREIGN KEY (ma_dong_mon) REFERENCES dong_mon (ma_dong_mon),
  CONSTRAINT chk_cthd_sl CHECK (so_luong_phan_bo > 0),
  CONSTRAINT chk_cthd_gia CHECK (don_gia_chot_vnd > 0),
  CONSTRAINT chk_cthd_tt CHECK (thanh_tien_vnd = so_luong_phan_bo * don_gia_chot_vnd)
) COMMENT='Thực thể liên kết N-M giữa Hóa đơn và Dòng món hỗ trợ tách hóa đơn theo từng đơn vị số lượng (TC-18)';

CREATE TABLE giao_dich_thanh_toan (
  ma_giao_dich     VARCHAR(36)  NOT NULL,
  ma_hoa_don       VARCHAR(36)  NOT NULL,
  ma_nv_thu        VARCHAR(36)  NOT NULL COMMENT 'Nhân viên phục vụ xác nhận đã thu tiền',
  ma_yeu_cau_thu   VARCHAR(64)  NOT NULL COMMENT 'Mã chống ghi nhận thu tiền trùng (QD-12, TC-10)',
  so_tien_thu_vnd  INT          NOT NULL,
  phuong_thuc      VARCHAR(20)  NOT NULL COMMENT 'TIEN_MAT | CHUYEN_KHOAN (xác nhận thủ công)',
  thoi_diem_thu    DATETIME     NOT NULL COMMENT 'Căn cứ tổng hợp doanh thu theo khoảng ngày (QD-11, TC-16)',
  PRIMARY KEY (ma_giao_dich),
  UNIQUE KEY uq_gd_hoa_don (ma_hoa_don),
  UNIQUE KEY uq_gd_yeu_cau_thu (ma_yeu_cau_thu),
  CONSTRAINT fk_gd_hoa_don
    FOREIGN KEY (ma_hoa_don) REFERENCES hoa_don (ma_hoa_don),
  CONSTRAINT fk_gd_nv_thu
    FOREIGN KEY (ma_nv_thu) REFERENCES tai_khoan (ma_tai_khoan),
  CONSTRAINT chk_gd_so_tien CHECK (so_tien_thu_vnd > 0)
) COMMENT='Ghi nhận thu tiền thực tế cho mỗi Hóa đơn (tối đa 1 giao dịch/hóa đơn, không hoàn tiền tự động)';
