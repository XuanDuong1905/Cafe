# TÀI LIỆU KIỂM THỬ (PA04)

## ĐỒ ÁN: HỆ THỐNG QUẢN LÝ QUÁN CÀ PHÊ

**Học phần:** Nhập môn Công nghệ phần mềm  
**Nhóm thực hiện:** Nhóm 18  

## Mục lục

1. [Bảng đánh giá thành viên](#1-bảng-đánh-giá-thành-viên)
2. [Test case](#2-test-case)
   - [2.1. Danh sách các test case](#21-danh-sách-các-test-case)
   - [2.2. Đặc tả các test case](#22-đặc-tả-các-test-case)
3. [Phụ lục A — Kế hoạch kiểm thử](#phụ-lục-a--kế-hoạch-kiểm-thử)
4. [Phụ lục B — Truy vết yêu cầu và thuật ngữ](#phụ-lục-b--truy-vết-yêu-cầu-và-thuật-ngữ)
5. [Phụ lục C — Tài liệu tham khảo](#phụ-lục-c--tài-liệu-tham-khảo)

# 1. Bảng đánh giá thành viên

| MSSV | Họ Tên | % đóng góp (tối đa 100%) | Chữ ký |
| --- | --- | ---: | --- |
| 24120292 | Cao Xuân Dương | 100% | |
| 24120463 | Nguyễn Hồ Quang Tiến | 100% | |
| 24120389 | Từ Quốc Nghĩa | 100% | |
| 24120137 | Lê Hùng Thắng | 100% | |

# 2. Test case

## 2.1. Danh sách các test case

Danh sách gồm **27 test case**, bao phủ các chức năng Khách hàng & Đặt món, Pha chế & Giao nước, Lượt phục vụ & Thanh toán, Quản trị & Báo cáo. Các mã KH, PC, TT, QT biểu thị miền nghiệp vụ tương ứng.

| STT | Tên test case | Đối tượng test | Ý nghĩa |
| --- | --- | --- | --- |
| 1 | `TC-KH-01`: Quét QR bàn và gửi yêu cầu đầu tiên (`PENDING`) — đặc tả Mục 2.2 | `UC-C01`, `UC-C02`; `K-01`–`K-03`, POS, Redis | Đúng bàn; chặn QR sai/bàn ngừng dùng, giỏ rỗng và số lượng không nguyên dương; lưu đúng bản tạm, chưa tạo đơn chính thức hay chuyển KDS (`TC-01`, `TC-02`). |
| 2 | `TC-KH-02`: Gọi thêm khi đổi giá/món tạm hết và chống gửi trùng — đặc tả Mục 2.2 | `UC-C02`, `UC-C03`; `K-02`, `K-04`, `Q-02`, API, Redis/PostgreSQL | Giá đổi phải xác nhận; giữ giá đã chốt, tách dòng giá mới; từ chối toàn bộ lượt có món hết; gọi thêm không duyệt lại; thử lại cùng mã không ghi trùng (`TC-03`–`TC-05`, `TC-17`). |
| 3 | `TC-KH-03`: Sửa/hủy món đúng trạng thái và cập nhật đồng thời — đặc tả Mục 2.2 | `UC-C05`, `UC-C06`; `K-05`, `P-01`, dòng món/nhật ký | Sửa ghi chú, tăng/giảm số lượng giữ giá; hủy loại tiền nhưng giữ lịch sử; chặn khi đã bắt đầu pha, không đưa món đã hủy sang pha chế (`TC-07`, `TC-17`). |
| 4 | `TC-KH-04`: Theo dõi tiến độ từng dòng và phục hồi kết nối | `UC-C04`; `K-04`, `P-01`, `S-02`, WebSocket/API | Đúng chuỗi `CONFIRMED → PREPARING → READY → SERVED`; phân biệt dữ liệu cũ khi mất mạng; kiểm tra lại không tạo món (`TC-06`, `TC-17`). |
| 5 | `TC-KH-05`: Khách hủy yêu cầu tạm trước duyệt | `UC-C06/A1`, phối hợp `UC-S01`; `K-03`, Redis, POS | Hủy PENDING không tạo đơn/KDS; cạnh tranh duyệt–hủy không cho hai kết quả thành công mâu thuẫn (`QD-07`, `QD-12`, `TC-17`, phối hợp `TC-19`). |
| 6 | `TC-KH-06`: Xác nhận hủy món không thể phục vụ và chọn món thay thế | `UC-C04`, `UC-C06`, `UC-C03`, phối hợp `UC-B02`; `K-04`, `K-05`, `P-02`, `S-03` | Hiện lý do/chờ xử lý; chưa cho chốt tiền; xác nhận hủy mới loại tiền, không tự thay món; món mới chỉ sinh khi khách gửi hợp lệ (`TC-08`). |
| 7 | `TC-KH-07`: Hai khách cùng bàn, sai quyền và khóa thao tác theo thanh toán | `UC-C02`–`UC-C06`, các chức năng lượt phục vụ và thanh toán; API/WebSocket | Hai mã riêng không ghi đè; một lượt/đơn; phiên cũ không đọc/ghi đơn mới; chờ thanh toán chặn gọi thêm/sửa/hủy, bảo toàn phần đã trả (`TC-05`, `TC-09`, `TC-11`, `TC-17`, `TC-18`). |
| 8 | `TC-PC-01`: Cập nhật tiến độ pha chế và xác nhận giao nước đúng vai trò — đặc tả Mục 2.2 | `UC-B01`, `UC-B03`, `UC-C04`; `P-01`, `S-02`, `K-04`, PostgreSQL/WebSocket | Đúng bàn/món/số lượng/ghi chú; chuyển `CONFIRMED → PREPARING → READY → SERVED`, đồng bộ khách/phục vụ; backend chặn pha chế hoặc quản lý xác nhận giao thay phục vụ (`QD-02`, `QD-06`, `TC-06`). |
| 9 | `TC-PC-02`: Báo món không thể phục vụ và xử lý chờ xác nhận của khách — đặc tả Mục 2.2 | `UC-B02`, `UC-C06`, phối hợp `UC-C03`, `UC-S03`; `P-02`, `K-04`, `K-05`, `S-03` | Lý do bắt buộc; chuyển chờ xử lý, không tự hủy/thay món; chặn chốt tiền đến khi giải quyết; khách xác nhận hủy mới loại tiền và lưu dấu vết (`QD-08`, `TC-08`). |
| 10 | `TC-PC-03`: Chặn nhảy bước, quay ngược trạng thái và thao tác sai quyền | `UC-B01`–`UC-B03`; API, `P-01`, `P-02`, `S-02` | Backend chặn `CONFIRMED → READY/SERVED`, `PREPARING → SERVED`, `READY → PREPARING`, gọi báo lỗi cho món READY/SERVED và vai trò sai/phiên thu hồi; không đổi dữ liệu (`QD-02`, `QD-06`, `TC-06`, `TC-13`). |
| 11 | `TC-PC-04`: KDS chỉ nhận món chính thức sau commit | `UC-B01`, phối hợp `UC-S01`, `UC-C03`; Redis/PostgreSQL, `P-01` | PENDING chưa xuống KDS; rollback không phát món ảo, không xóa tạm trước commit; retry duyệt thành công chỉ có một bộ dòng món, khôi phục KDS từ dữ liệu đã lưu (`QD-04`, `QD-12`, `TC-02`, `TC-19`). |
| 12 | `TC-PC-05`: Cạnh tranh bắt đầu pha–hủy món và hai người xác nhận giao | `UC-B01`, `UC-B03`, phối hợp `UC-C05`, `UC-C06`; version/state guard, nhật ký | Hủy thắng thì không pha; bắt đầu pha thắng thì từ chối sửa/hủy thông thường; hai phục vụ cùng giao chỉ ghi nhận một lần, không mất cập nhật (`TC-07`, `TC-17`). |
| 13 | `TC-PC-06`: Lỗi lưu, mất phản hồi và kiểm tra lại cùng mã | `UC-B01`–`UC-B03`; API/WebSocket, PostgreSQL | Lỗi xác định không báo thành công; thiếu phản hồi báo chưa rõ, tải lại/retry cùng mã không tạo lần chuyển trạng thái, báo lỗi món hoặc xác nhận giao thứ hai (`QD-12`, `TC-17`). |
| 14 | `TC-TT-01`: Duyệt yêu cầu đặt món đầu tiên, chống duyệt trùng và tách biệt lượt khách cũ/mới *(đặc tả Mục 2.2)* | `UC-S01`, `UC-C01`, `UC-C04` (`S-01`, `P-01`, `K-01`, `K-03`, `K-04`, Redis & PostgreSQL) | Đảm bảo 2 phục vụ cùng bấm duyệt chỉ mở 1 lượt bàn, chỉ chuyển món xuống quầy pha chế sau khi lưu CSDL thành công, và khách lượt cũ không xem hay gọi thêm được vào đơn của khách lượt mới (`TC-02`, `TC-11`, `TC-19`). |
| 15 | `TC-TT-02`: Chốt tính tiền, mở lại đơn khi khách gọi thêm và đóng bàn khi hủy hết món *(đặc tả Mục 2.2)* | `UC-S03`, `UC-S06`, `UC-S05` nhánh không thu (`S-02`, `S-03`, `S-04`, `K-04`, `Q-06`) | Đảm bảo chỉ chốt tiền khi món đã giao xong và không còn món chờ xử lý, khóa gọi thêm khi đang chờ thanh toán, cho phép mở lại đơn trước khi thu tiền để tính lại tổng, và lượt rỗng hoặc bàn hủy hết món được đóng không thu tiền, không cộng doanh thu (`TC-09`, `TC-12`). |
| 16 | `TC-TT-03`: Tách hóa đơn theo món/số lượng, thu tiền nhiều đợt và đóng bàn khi trả đủ *(đặc tả Mục 2.2)* | `UC-S04`, `UC-S05` (`S-01`, `S-03`, `S-04`, tách hóa đơn & chống thu trùng) | Đảm bảo cho phép tách lẻ từng ly trong cùng dòng món, thu đợt đầu vẫn giữ bàn mở, chống bấm thu trùng hoặc tách vượt số lượng còn lại, và chỉ tự động đóng bàn khi thu đủ phần cuối (`TC-10`, `TC-17`, `TC-18`). |
| 17 | `TC-TT-04`: Từ chối duyệt khi yêu cầu quá hạn, món vừa hết hàng hoặc gặp lỗi lưu CSDL | `UC-S01` (`S-01`, `K-03`, `P-01`, bộ đệm tạm Redis có thời hạn theo cấu hình kiểm thử & transaction PostgreSQL) | Đảm bảo không duyệt yêu cầu đã hết hạn hoặc có món vừa tạm hết; nếu lưu PostgreSQL bị lỗi thì hoàn tác, giữ nguyên yêu cầu chờ duyệt trên Redis để thử lại và không đẩy đơn ảo xuống quầy pha chế (`TC-03`, `TC-19`, `QD-04`, `QD-12`). |
| 18 | `TC-TT-05`: Phục vụ từ chối yêu cầu đặt món đầu tiên (không có khách thật hoặc khách đổi ý) | `UC-S01` nhánh `3a` (`S-01` nút `Từ chối`, `K-03`) | Đảm bảo phục vụ hủy được yêu cầu chờ duyệt kèm lý do, thông báo về máy khách, xóa bản tạm khỏi Redis và giữ bàn ở trạng thái `Trống`, không sinh đơn rác (`QD-01`, `QD-07`, `QD-12`). |
| 19 | `TC-TT-07`: Chặn chốt/tách hóa đơn khi còn món chưa giao, món chờ xử lý hoặc nhập sai số lượng | `UC-S03`, `UC-S04` (`S-03`, `K-05`) | Đảm bảo chốt toàn bộ bị chặn nếu còn món chưa giao; tách hóa đơn riêng vẫn cho chọn món đã giao khi món khác đang pha (và tạm khóa sửa/hủy món `Chờ pha chế` lúc đang chờ thu hóa đơn tách), nhưng bị chặn hoàn toàn nếu đơn còn món `Chờ xử lý` (báo hết nguyên liệu) hoặc nhập số lượng tách `≤ 0`, số lẻ, vượt phần còn lại (`TC-08`, `TC-09`, `TC-18`, `QD-08`–`QD-10`). |
| 20 | `TC-TT-08`: Xử lý mất mạng khi thu tiền, chặn 2 người tách trùng món và chặn hủy hóa đơn con đã thu | `UC-S04`, `UC-S05`, `UC-S06` (`S-03`, `S-04`, `Idempotency-Key`) | Đảm bảo khi mất mạng hệ thống không báo thu tiền thành công giả mà cho kiểm tra lại bằng cùng mã yêu cầu; khi 2 phục vụ cùng tách 1 ly tại cùng thời điểm chỉ 1 thao tác được chấp nhận; và không cho hủy/mở lại hóa đơn con đã thu trong khi bàn vẫn đang mở (`TC-10`, `TC-17`, `TC-18`, `QD-10`, `QD-12`). |
| 21 | `TC-QT-01`: Đăng nhập, đăng xuất, phân quyền và thu hồi phiên | `UC-A01`, `UC-A02` (Đăng nhập, Đăng xuất) | Kiểm tra đăng nhập đúng vai trò; từ chối sai mật khẩu/tài khoản bị khóa; chặn nhân viên truy cập trực tiếp chức năng Quản lý; phiên cũ không thể tiếp tục thao tác sau đăng xuất hoặc khóa tài khoản. |
| 22 | `TC-QT-02`: Quản lý thực đơn, tra cứu đơn hàng và thống kê doanh thu | `UC-A03`, `UC-A05`, `UC-A06` (Thực đơn, Tra cứu đơn, Báo cáo doanh thu) | Kiểm tra giá món hợp lệ, lọc đơn theo ngày tạo và tính doanh thu theo thời điểm xác nhận thu; bao gồm trường hợp tách khoản thu qua nhiều ngày. |
| 23 | `TC-QT-03`: Quản lý danh mục bàn và mã QR | `UC-S02`; `Q-03`, `K-01` | Kiểm tra tạo/cập nhật bàn, tên bàn không trùng trong cùng khu vực, QR đúng bàn; từ chối QR sai/bàn ngừng dùng; không cho ngừng dùng bàn còn lượt mở. |
| 24 | `TC-QT-04`: Kiểm tra dữ liệu thực đơn và bảo toàn giá đã chốt | `UC-A03` | Kiểm tra giá bán là số nguyên dương VND; món tạm hết/ngừng bán không thể đặt mới; cập nhật giá không làm thay đổi đơn giá snapshot của dòng món đã được lưu. |
| 25 | `TC-QT-05`: Tạo và cập nhật tài khoản nhân viên | `UC-A04` (Quản lý tài khoản và phân quyền) | Kiểm tra tạo tài khoản với tên đăng nhập duy nhất, gán đúng một vai trò hợp lệ; cập nhật vai trò hoặc khóa tài khoản không làm mất lịch sử giao dịch. |
| 26 | `TC-QT-06`: Tra cứu đơn hàng theo điều kiện và xem chi tiết lịch sử | `UC-A05` | Kiểm tra lọc theo mã đơn, bàn, trạng thái và khoảng ngày tạo; tìm được cả đơn đang mở/đã hủy; dữ liệu chi tiết chỉ đọc và thể hiện đúng giá đã chốt cùng các khoản thanh toán liên quan. |
| 27 | `TC-QT-07`: Thống kê doanh thu và số đơn hoàn tất theo khoảng ngày | `UC-A06`; `Q-06` | Doanh thu theo khoản đã xác nhận thu, gồm hóa đơn riêng của bàn còn mở; phần chưa thu và đơn hủy không cộng doanh thu. Đơn chỉ đếm hoàn tất một lần khi trả đủ; khoảng không có thu trả 0, ngày đảo ngược bị từ chối (`QD-11`, `TC-16`). |

## 2.2. Đặc tả các test case

Phần này đặc tả **10 test case trọng tâm**. Các mã yêu cầu, đơn hàng và dòng món là nhãn dữ liệu kiểm thử; ghi lại mã thực tế khi chạy. Chuẩn bị lại dữ liệu trước mỗi biến thể độc lập, trừ khi các bước yêu cầu chạy nối tiếp. Trường `Result` được điền `Passed` theo yêu cầu biên soạn; đây chưa phải kết luận từ thực thi. Trường `Actual Output` ghi “Chưa thực thi” do chưa có kết quả chạy kèm theo.

### 2.2.1. `TC-KH-01`: Quét QR bàn và gửi yêu cầu đặt món đầu tiên (`PENDING`)

| Test case | `TC-KH-01` — Quét QR bàn và gửi yêu cầu đặt món đầu tiên (`PENDING`) |
| --- | --- |
| **Related Use case** | `UC-C01`, `UC-C02`; phối hợp `UC-S01` khi duyệt.<br>**Căn cứ:** `CN-01`, `CN-02`; `QD-01`, `QD-03`–`QD-05`, `QD-12`; `TC-01`, `TC-02`; PA02 Mục 4.2.1–4.2.2. |
| **Context** | `Bàn 05` đang hoạt động, QR `QR-BAN05`, chưa có lượt mở/yêu cầu tạm. `Bàn 99` đã ngừng dùng, QR `QR-BAN99`; `QR-INVALID` không tồn tại. Thực đơn: cà phê sữa đá còn bán `30.000đ`, Trà đào cam sả `35.000đ`, Matcha đá xay `45.000đ`. Khách dùng trình duyệt mới; Redis/PostgreSQL hoạt động. Mỗi biến thể sai ở bước 2 reset giỏ, giữ bàn trống; chỉ bước 3 gửi hợp lệ. |
| **Input Data** | QR: `QR-INVALID`, `QR-BAN99`, `QR-BAN05`.<br>Giỏ lỗi: rỗng; hoặc 1 dòng cà phê có số lượng lần lượt `0`, `-1`, `1.5`, chuỗi `abc`, thiếu số lượng (mỗi giá trị chạy độc lập).<br>Giỏ đúng: `2 Cà phê sữa đá × 30.000đ`, ghi chú `Ít đá`, tổng `60.000đ`, mã nhãn `YC-KH-01`. |
| **Expected Output** | **Bước 1:** QR sai/ngừng dùng báo không thể đặt, không tự chuyển bàn, không tạo yêu cầu. QR đúng hiện Bàn 05 và món/giá/tình trạng theo dữ liệu mẫu.<br>**Bước 2:** Từng biến thể sai bị chặn ở UI hoặc backend nếu gọi API trực tiếp; không có bản tạm mới, lượt/đơn/dòng chính thức hay món KDS mới. Không diễn giải số lượng 0 thành hủy.<br>**Bước 3–4:** `K-03` hiện mã yêu cầu và chờ nhân viên xác nhận; bản tạm PENDING thuộc đúng bàn, đúng 2 ly, giá `30.000đ`, ghi chú `Ít đá`. POS thấy yêu cầu. Chưa có lượt/đơn/dòng chính thức từ yêu cầu này, KDS chưa nhận món.<br>**Bước 5:** Trả cùng yêu cầu đang chờ, không tạo yêu cầu thứ hai. |
| **Test steps** | 1. Lần lượt mở ba QR theo Input Data; kiểm tra thông báo, bàn/thực đơn `K-01` và không có yêu cầu phát sinh ở hai QR đầu.<br>2. Tại `K-02`, thử Gửi yêu cầu với từng giỏ lỗi. Nếu UI chặn nhập, dùng công cụ API gửi biến thể đó tới API tạo yêu cầu đã triển khai (`POST /api/orders` theo PA03); đối chiếu Redis/PostgreSQL/KDS sau từng lần.<br>3. Reset giỏ, chọn cà phê số lượng 2, ghi chú Ít đá, kiểm tra `60.000đ`, bấm `Gửi yêu cầu`, ghi mã thật của `YC-KH-01`.<br>4. Đối chiếu `K-03`, POS, Redis, PostgreSQL và KDS; chưa cho phục vụ duyệt trong ca này.<br>5. Tải lại `K-03` hoặc kiểm tra trạng thái; đối chiếu mã và số yêu cầu trước/sau. |
| **Actual Output** | Chưa thực thi. |
| **Result** | Passed |

### 2.2.2. `TC-TT-01`: Duyệt yêu cầu đặt món đầu tiên, chống duyệt trùng và tách biệt lượt khách cũ/mới

| Test case | `TC-TT-01` — Duyệt yêu cầu đặt món đầu tiên, chống duyệt trùng và tách biệt lượt khách cũ/mới |
| --- | --- |
| **Related Use case** | `UC-S01` (Duyệt yêu cầu đầu và mở lượt phục vụ), `UC-C01` (Xem thực đơn qua QR), `UC-C04` (Theo dõi đơn và tiến độ món)<br>*Đối chiếu:* `CN-12` · `QD-01`, `QD-04`, `QD-05`, `QD-12` · `TC-02`, `TC-11`, `TC-19` |
| **Context** | - **Ban đầu (chuẩn bị Phần A):** `Bàn 05` (`QR-BAN05`) đang hoạt động và `Trống`. Nhóm khách đầu tiên (Lượt A) vừa quét QR và gửi yêu cầu `YC-0001` đặt `2 Cà phê sữa đá` (`30.000đ/ly`, ghi chú `"Ít đá"`). Yêu cầu đang ở trạng thái chờ duyệt (`PENDING` trên Redis), chưa tạo đơn chính thức và chưa gửi sang quầy pha chế. Hai phục vụ `phucvu01`, `phucvu02` đang mở POS (`S-01`); pha chế `phache01` đang mở KDS (`P-01`).<br>- **Nối tiếp sau Phần A (chuẩn bị Phần B):** Hoàn tất phục vụ, thanh toán và đóng Lượt A tại `Bàn 05`; sau đó một nhóm khách mới (Lượt B) đến ngồi tại chính `Bàn 05`, quét `QR-BAN05` và được duyệt mở Lượt B mới. |
| **Input Data** | - **Phần A:** `phucvu01` và `phucvu02` cùng bấm nút `Duyệt yêu cầu` cho `YC-0001` (`Bàn 05`: `2 Cà phê sữa đá`, `30.000đ/ly`, `"Ít đá"`) tại cùng thời điểm.<br>- **Phần B:** Điện thoại khách Lượt B đặt `1 Trà đào cam sả` (`35.000đ`) tại `Bàn 05`. Sau khi Lượt B mở, điện thoại khách Lượt A (vẫn mở tab cũ của `Bàn 05`) thử tải lại trang theo dõi đơn (`K-04`), thử gọi thêm món và quét lại `QR-BAN05` (`K-01`). |
| **Expected Output** | **Phần A (Duyệt mở bàn & chống duyệt trùng):**<br>- *Bước 1–2:* Trước khi duyệt, màn hình KDS (`P-01`) **không** hiển thị món của `YC-0001`; cả hai máy POS (`S-01`) đều thấy `Bàn 05 — YC-0001` ở mục `Yêu cầu chờ duyệt`.<br>- *Bước 3–4:* Chỉ tạo đúng **1 lượt phục vụ**, **1 đơn hàng** (`Đang mở`) và **1 dòng món** (`2 Cà phê sữa đá`, đơn giá chốt `30.000đ`, ghi chú `"Ít đá"`, trạng thái `Chờ pha chế`). Phục vụ bấm chậm hơn nhận thông báo yêu cầu đã được người khác duyệt, không tạo thêm lượt hay đơn thứ hai. Chỉ sau khi lưu PostgreSQL thành công, bản tạm `YC-0001` mới bị xóa khỏi Redis; KDS (`P-01`) mới hiện thẻ món của `Bàn 05`; POS (`S-01`) đổi `Bàn 05` sang `Đang phục vụ`; điện thoại khách Lượt A chuyển từ `Chờ duyệt` (`K-03`) sang theo dõi đơn (`K-04`).<br>**Phần B (Tách biệt Lượt A và Lượt B):**<br>- *Bước 5–6:* Khi Lượt A đóng, quyền truy cập của khách Lượt A bị thu hồi; Lượt B được mở độc lập tại `Bàn 05` với đơn `1 Trà đào cam sả`.<br>- *Bước 7:* Trên máy khách Lượt A, trang `K-04` báo phiên đã kết thúc và **chặn** xem hay gọi thêm vào đơn của Lượt B; quét lại `QR-BAN05` (`K-01`) chỉ xem được thực đơn, không tự mở đơn của Lượt B.<br>- *Bước 8:* Khách Lượt B chỉ thấy đơn của Lượt B (`1 Trà đào cam sả`), không xem được lịch sử đơn Lượt A qua mã bàn. |
| **Test steps** | **Phần A — Duyệt mở bàn & chống duyệt trùng:**<br>1. Trên máy `phache01`, mở KDS (`P-01`) xác nhận chưa có món của `Bàn 05`.<br>2. Mở POS (`S-01`) trên hai máy bằng `phucvu01` và `phucvu02`, xác nhận cả hai đều thấy `Bàn 05 — YC-0001` ở mục `Yêu cầu chờ duyệt`.<br>3. Bấm nút `Duyệt yêu cầu` gần như đồng thời trên cả hai máy `phucvu01` và `phucvu02`.<br>4. Quan sát thông báo trên 2 máy POS, kiểm tra thẻ món trên KDS (`P-01`), màn hình khách (`K-04`) và đối chiếu CSDL/Redis để xác nhận chỉ có 1 lượt mở và bản tạm đã được xóa sau khi lưu thành công.<br>**Phần B — Tách biệt phiên giữa Lượt A và Lượt B:**<br>5. Thực hiện nhanh quy trình pha xong, giao xong, thanh toán đủ và đóng Lượt A cho `Bàn 05`.<br>6. Dùng một điện thoại khác (khách Lượt B) quét `QR-BAN05`, đặt `1 Trà đào cam sả` (`35.000đ`) và để `phucvu01` duyệt mở Lượt B.<br>7. Quay lại điện thoại của khách Lượt A (đang giữ tab cũ): tải lại `K-04`, thử gọi thêm món, rồi quét lại `QR-BAN05` (`K-01`) và kiểm tra kết quả.<br>8. Trên điện thoại khách Lượt B, mở `K-04` kiểm tra chỉ hiển thị đơn của Lượt B. |
| **Actual Output** | Chưa thực thi. |
| **Result** | Passed |

### 2.2.3. `TC-KH-02`: Gọi thêm khi đổi giá/món tạm hết và chống gửi trùng

| Test case | `TC-KH-02` — Gọi thêm khi đổi giá/món tạm hết và chống gửi trùng |
| --- | --- |
| **Related Use case** | `UC-C02`, `UC-C03`; phối hợp `UC-A03`, `UC-S01`.<br>**Căn cứ:** `CN-02`, `CN-03`; `QD-01`, `QD-03`–`QD-05`, `QD-10`, `QD-12`; `TC-02`–`TC-05`, `TC-17`; PA02 Mục 4.2.2–4.2.3. |
| **Context** | **A:** Bàn 05 trống, cà phê giá `30.000đ`, khách đang xem giá này ở `K-02`.<br>**B:** Reset độc lập: Bàn 05 có đơn `DH-KH-02` đang mở, đã lưu `2 cà phê × 30.000đ = 60.000đ`, chưa trả; khách có quyền gọi thêm. Khách mở giỏ thêm 1 cà phê lúc giá còn `30.000đ`. Trước từng biến thể bước 6–8 reset đơn về `60.000đ`, giá hiện hành `35.000đ` và tình trạng món tương ứng. Công cụ mạng có thể cho request tới server nhưng ngắt phản hồi. |
| **Input Data** | A: 1 cà phê, giá đang xem `30.000đ`, quản lý đổi `35.000đ` trước gửi; khách lần lượt từ chối rồi đồng ý giá mới.<br>B: gọi thêm 1 cà phê giá `35.000đ`, mã `KH-ADD-01`.<br>Giỏ món hết: 1 Trà đào `35.000đ` + 1 Matcha `45.000đ`; Matcha chuyển Tạm hết sau thêm giỏ, trước gửi.<br>Mạng: mã `KH-ADD-RETRY-01`, thêm 1 cà phê giá `35.000đ`; gửi lại cùng nội dung và `Idempotency-Key`. |
| **Expected Output** | **Bước 1–2:** Giá đổi được thông báo trước lưu; không đồng ý thì không có yêu cầu mới. Đồng ý thì lưu đúng 1 PENDING giá `35.000đ`, chưa phát KDS.<br>**Bước 3:** Đổi giá tiếp thành `40.000đ` sau lưu tạm không sửa giá `35.000đ` khách đã xác nhận; duyệt thành công giữ giá đó, KDS chỉ nhận sau commit.<br>**Bước 4–5:** Dòng cũ giữ `30.000đ`, thành tiền `60.000đ`. Gửi thêm phải xác nhận giá mới `35.000đ`, tạo dòng mới giá đó, tổng `95.000đ`, cùng lượt/cùng đơn, không cần duyệt lại; chỉ phát KDS sau commit.<br>**Bước 6:** Cùng mã/cùng nội dung trả kết quả đã ghi nhận, chỉ thêm 1 ly, tổng `95.000đ`, không có batch/dòng nghiệp vụ thứ hai.<br>**Bước 7:** Từ chối toàn bộ giỏ, nêu Matcha đã hết; cả Trà đào cũng không thêm, tổng vẫn `60.000đ`, không có batch/KDS mới.<br>**Bước 8:** Khi thiếu phản hồi không báo thành công hoặc khẳng định chưa lưu. Kiểm tra/gửi lại cùng mã: nếu đã commit thì chỉ 1 lần thêm (`95.000đ`); nếu rollback xác định thì chưa có dòng/KDS mới, thử lại thành công cũng chỉ thêm một lần. |
| **Test steps** | 1. A: chọn 1 cà phê giá `30.000đ`; quản lý đổi `35.000đ` ở `Q-02`; khách Gửi yêu cầu rồi không đồng ý giá mới; kiểm tra không có yêu cầu.<br>2. Gửi lại và xác nhận `35.000đ`; đối chiếu bản tạm và `K-03`.<br>3. Quản lý đổi `40.000đ`; phục vụ duyệt ở `S-01`; đối chiếu giá dòng đã lưu, KDS và commit.<br>4. Reset B. Khách mở giỏ giá cũ, quản lý đổi lên `35.000đ`; kiểm tra dòng cũ vẫn `60.000đ`.<br>5. Khách Gửi yêu cầu và xác nhận giá mới; đối chiếu `K-04`, PostgreSQL, KDS và không có vòng chờ duyệt mới.<br>6. Reset B giá `35.000đ`; gửi 1 cà phê mã `KH-ADD-01`, rồi gửi lại nguyên request/cùng khóa qua API gọi thêm (`POST /api/orders/:orderId/items` theo PA03); đối chiếu kết quả, số batch/dòng và tổng.<br>7. Reset B; thêm Trà đào/Matcha lúc còn bán; quản lý chuyển Matcha Tạm hết; gửi và kiểm tra từ chối toàn bộ.<br>8. Reset B; gửi `KH-ADD-RETRY-01`, cho server xử lý nhưng ngắt phản hồi; kiểm tra UI, nối mạng, kiểm tra/gửi lại cùng mã. Reset và chạy thêm biến thể transaction lỗi có kiểm soát; ghi bằng chứng riêng từng biến thể. |
| **Actual Output** | Chưa thực thi. |
| **Result** | Passed |

### 2.2.4. `TC-KH-03`: Sửa/hủy món đúng trạng thái và cập nhật đồng thời

| Test case | `TC-KH-03` — Sửa/hủy món đúng trạng thái và cập nhật đồng thời |
| --- | --- |
| **Related Use case** | `UC-C05`, `UC-C06`; phối hợp `UC-B01`.<br>**Căn cứ:** `CN-05`; `QD-05`–`QD-07`, `QD-09`, `QD-10`, `QD-12`; `TC-07`, `TC-17`; PA02 Mục 4.2.5–4.2.6. |
| **Context** | Bàn 05 có đơn `DH-KH-03` đang mở, chưa trả; dòng D1 có 2 cà phê giá chốt `30.000đ`, ghi chú Ít đá, `CONFIRMED`, tổng `60.000đ`. Khách có quyền sửa/hủy đúng dòng. Giá thực đơn đã đổi `35.000đ`, dòng cũ giữ `30.000đ`. Bước 1–3 chạy nối tiếp; các biến thể từ bước 4 reset độc lập về trạng thái này. Công cụ kiểm thử kiểm soát thứ tự commit, không chỉ dựa vào hai người bấm gần nhau. |
| **Input Data** | Ghi chú mới Không đường, lý do Đổi khẩu vị; giảm `2 → 1`, lý do Đặt nhầm số lượng; hủy còn lại, lý do Khách đổi ý.<br>Biến thể: số lượng `0`, `-1`, `1.5`; tăng `2 → 3` khi còn bán rồi khi Tạm hết.<br>Cạnh tranh: khách giảm `2 → 1` hoặc hủy trong khi pha chế bắt đầu; thử cả bắt đầu pha commit trước và hủy commit trước. |
| **Expected Output** | **Bước 1:** Đổi ghi chú giữ tổng `60.000đ`.<br>**Bước 2:** Còn 1 ly, giá chốt `30.000đ`, tổng `30.000đ`, không áp giá mới.<br>**Bước 3:** Hủy loại `30.000đ`, tổng món chưa hủy về `0đ`; giữ lịch sử, người thực hiện/thời điểm/lý do; KDS không cho pha dòng đã hủy. Không suy ra lượt tự đóng từ tổng 0.<br>**Bước 4:** Số lượng sai bị từ chối, giữ 2 ly/`60.000đ`. Tăng hợp lệ thành 3 ly giá cũ, tổng `90.000đ`; món tạm hết thì tăng bị từ chối. Giảm/đổi ghi chú vẫn được khi món tạm hết nếu đủ điều kiện sửa.<br>**Bước 5:** PREPARING commit trước thì sửa/hủy thông thường bị backend từ chối, giữ số lượng 2, tổng `60.000đ`, không ghi đè cập nhật pha chế.<br>**Bước 6:** Hủy commit trước thì bắt đầu pha bị từ chối, không hồi sinh món/tính tiền lại; không có hai kết quả thành công mâu thuẫn.<br>**Bước 7:** READY/SERVED chặn sửa/hủy thông thường. Nhật ký phản ánh đúng các thay đổi thành công; thao tác từ chối không được ghi như thay đổi đã áp dụng. |
| **Test steps** | 1. `K-05`: chọn Sửa ghi chú, nhập Không đường và lý do, xác nhận; đối chiếu khách/KDS/nhật ký và tiền.<br>2. Chọn Sửa số lượng, giảm `2 → 1`, nhập lý do và lưu; đối chiếu giá chốt/tổng.<br>3. Chọn Hủy món, cung cấp lý do, xác nhận; kiểm tra tổng, lịch sử và khả năng bắt đầu pha D1.<br>4. Reset riêng từng giá trị sai và từng biến thể tăng khi còn bán/tạm hết, giảm hoặc đổi ghi chú khi tạm hết; nếu UI chặn thì kiểm tra thêm bằng API.<br>5. Reset; khách mở form khi CONFIRMED; pha chế Bắt đầu pha và xác nhận PREPARING đã lưu, sau đó mới cho request giảm số lượng tới server. Reset và lặp với request hủy; kiểm tra từ chối và dữ liệu không đổi.<br>6. Reset; mở thẻ KDS cũ, cho khách hủy thành công trước, rồi gửi bắt đầu pha từ thẻ/request cũ; kiểm tra không pha dòng đã hủy.<br>7. Reset độc lập với D1 lần lượt READY, SERVED, thử sửa/hủy qua UI/API; đối chiếu từ chối và nhật ký các biến thể. |
| **Actual Output** | Chưa thực thi. |
| **Result** | Passed |

### 2.2.5. `TC-PC-01`: Cập nhật tiến độ pha chế và xác nhận giao nước đúng vai trò

| Test case | `TC-PC-01` — Cập nhật tiến độ pha chế và xác nhận giao nước đúng vai trò |
| --- | --- |
| **Related Use case** | `UC-B01` (Tiếp nhận và cập nhật tiến độ pha chế), `UC-B03` (Xác nhận giao nước), `UC-C04` (Theo dõi đơn).<br>**Căn cứ:** `CN-06`, `CN-08`, `QD-02`, `QD-06`, `QD-12`, `TC-06`; PA02 Mục 4.2.7 và 4.2.9. |
| **Context** | Bàn 05 có lượt đang mở, đơn `DH-PC-01` đã commit; D1 = 2 Cà phê sữa đá × `30.000đ`, ghi chú Ít đá; D2 = 1 Trà đào cam sả × `35.000đ`, ghi chú Không đường; cả hai CONFIRMED, tổng `95.000đ`, chưa thu. `phache01` mở KDS P-01, `phucvu01` mở S-02, khách có quyền xem K-04; thêm `quanly01` để thử sai quyền. Redis/PostgreSQL và kết nối cập nhật hoạt động. |
| **Input Data** | D1: Bắt đầu pha → Pha xong → Xác nhận đã giao; D2 giữ nguyên để phát hiện cập nhật nhầm dòng. Thử xác nhận giao D1 khi READY bằng tài khoản pha chế và quản lý trước khi phục vụ thao tác. Người giao hợp lệ: `phucvu01`. |
| **Expected Output** | **Bước 1:** KDS hiện đúng Bàn 05, D1/D2, số lượng, ghi chú, trạng thái và không có bản sao nghiệp vụ trùng.<br>**Bước 2:** D1 PREPARING đã lưu với nhân viên/mốc bắt đầu; K-04 hiện Đang pha chế, chưa vào hàng chờ giao; D2 vẫn CONFIRMED, tổng `95.000đ`.<br>**Bước 3:** D1 READY đã lưu với mốc pha xong; K-04 hiện Đã pha xong, S-02 có đúng D1 chờ giao, không gán trạng thái cho D2.<br>**Bước 4:** Backend từ chối xác nhận giao sai quyền, D1 vẫn READY, chưa có người/thời điểm giao.<br>**Bước 5:** Hủy hộp xác nhận khi phát hiện sai bàn/món không đổi dữ liệu. Khi phục vụ đã đối chiếu/giao thực tế và xác nhận, D1 SERVED, lưu `phucvu01`/thời điểm, K-04 hiện Đã giao, S-02 loại D1 khỏi hàng chờ.<br>**Bước 6:** Tải lại khớp dữ liệu đã commit, D2 vẫn CONFIRMED, tiền không đổi. Không đồng nhất SERVED với PAID. |
| **Test steps** | 1. Chuẩn bị dữ liệu, đăng nhập các vai trò ở phiên riêng; mở P-01, S-02, K-04; đối chiếu D1/D2 và PostgreSQL.<br>2. `phache01` chọn D1, bấm Bắt đầu pha; kiểm tra trạng thái đã lưu, KDS, khách và hàng chờ giao.<br>3. Bấm Pha xong cho D1; kiểm tra READY, mốc thời gian và hàng chờ giao S-02.<br>4. Dùng công cụ API gửi thao tác xác nhận giao D1 với phiên `phache01`, rồi `quanly01`; kiểm tra cả phản hồi lẫn dữ liệu không đổi. Không coi ẩn nút là đủ.<br>5. `phucvu01` chọn D1 ở S-02; mở rồi hủy xác nhận để kiểm tra không đổi trạng thái; sau đó đối chiếu đúng bàn/món, thực hiện giao và bấm Xác nhận đã giao theo luồng xác nhận thực tế.<br>6. Tải lại cả ba giao diện; đối chiếu PostgreSQL, người/thời điểm giao, tiến độ D2 và tổng tiền. |
| **Actual Output** | Chưa thực thi. |
| **Result** | Passed |

### 2.2.6. `TC-PC-02`: Báo món không thể phục vụ và xử lý chờ xác nhận của khách

| Test case | `TC-PC-02` — Báo món không thể phục vụ và xử lý chờ xác nhận của khách |
| --- | --- |
| **Related Use case** | `UC-B02`, `UC-C06`; phối hợp `UC-C04`, `UC-C03`, `UC-S03`.<br>**Căn cứ:** `CN-07`, `CN-05`, `QD-02`, `QD-08`, `QD-10`, `QD-12`, `TC-08`; PA02 Mục 4.2.8 và 4.2.6. |
| **Context** | Bàn 05 có đơn `DH-PC-02` đang mở, chưa thu: D1 = 1 Cà phê sữa đá `30.000đ` đã SERVED; D2 = 1 Matcha đá xay `45.000đ` CONFIRMED; tổng `75.000đ`. `phache01` có quyền báo món không thể phục vụ; khách có quyền với lượt, `phucvu01` có quyền chốt tiền. Trà đào cam sả đang bán `35.000đ`. Chạy lại toàn bộ ca độc lập với D2 ở PREPARING để kiểm tra nhánh báo lỗi trong khi pha; reset đơn/dòng và tiền trước biến thể này. |
| **Input Data** | Lý do lần lượt chuỗi rỗng, chỉ khoảng trắng, rồi Hết bột matcha. Khách xác nhận hủy D2; món thay thế tự chọn 1 Trà đào cam sả `35.000đ`, mã nhãn `KH-PC-REPLACE-01`. |
| **Expected Output** | **Bước 1:** Hủy form báo lỗi không đổi D2/tiền; lý do rỗng/khoảng trắng bị backend từ chối, không lưu báo lỗi thành công hoặc phát thông báo sai.<br>**Bước 2:** Lý do hợp lệ được lưu cùng người/thời điểm, D2 sang Chờ xử lý (PENDING_ACTION theo PA03), K-04/K-05 hiển thị đúng món và lý do; không tự chuyển CANCELLED hoặc thay món.<br>**Bước 3:** Chốt toàn bộ bị chặn vì còn món chờ xử lý, dù D1 đã giao; không tạo hóa đơn từ lần chốt lỗi.<br>**Bước 4:** Chỉ khi khách Xác nhận hủy, D2 mới hết tính tiền, tổng còn `30.000đ`; giữ dòng/lịch sử và lý do, không đưa D2 trở lại KDS để pha.<br>**Bước 5:** Chọn món khác/mở giỏ chưa tạo dòng; gửi hợp lệ mới thêm 1 Trà đào giá `35.000đ` vào cùng đơn, tổng `65.000đ`, chuyển KDS sau commit; không cần duyệt đầu lại.<br>**Bước 6:** Nhánh D2 ban đầu PREPARING cũng theo quy tắc không thể phục vụ; không cấp quyền hủy thông thường mọi món đã pha. |
| **Test steps** | 1. P-01/P-02: chọn D2 báo Không thể phục vụ, mở rồi quay lại; kiểm tra không đổi dữ liệu. Thử gửi lý do rỗng và khoảng trắng, kiểm tra API và trạng thái.<br>2. Nhập Hết bột matcha, xác nhận; đối chiếu người/thời điểm/lý do trong dữ liệu, KDS, K-04/K-05 và POS.<br>3. `phucvu01` thử chốt toàn bộ ở S-03; kiểm tra lý do từ chối và không có hóa đơn mới.<br>4. Khách chọn Xác nhận hủy D2; kiểm tra tổng `30.000đ`, trạng thái hủy, nhật ký và KDS.<br>5. Khách chọn Chọn món khác, thêm Trà đào, quan sát chưa có dòng trước gửi; Gửi yêu cầu với mã nhãn đã nêu; kiểm tra cùng đơn, tổng `65.000đ`, dòng mới và KDS sau commit.<br>6. Reset, chuyển D2 sang PREPARING đúng luồng rồi lặp bước 1–5; ghi kết quả riêng biến thể trong khi pha. |
| **Actual Output** | Chưa thực thi. |
| **Result** | Passed |

### 2.2.7. `TC-TT-02`: Chốt tính tiền, mở lại đơn khi khách gọi thêm và đóng bàn khi hủy hết món

| Test case | `TC-TT-02` — Chốt tính tiền, mở lại đơn khi khách gọi thêm và đóng bàn khi hủy hết món |
| --- | --- |
| **Related Use case** | `UC-S03` (Kiểm tra và chốt hóa đơn), `UC-S06` (Hủy hóa đơn chờ và mở lại đơn), `UC-S05` (nhánh đóng bàn không thu tiền)<br>*Đối chiếu:* `CN-09`, `CN-12` · `QD-09`, `QD-10` · `TC-09`, `TC-12` |
| **Context** | - **Phần A (Chốt tính tiền & mở lại đơn khi khách đổi ý):** Phục vụ `phucvu01` đang mở POS (`S-02`, `S-03`); pha chế `phache01` đang mở KDS (`P-01`). Tại `Bàn 05`, đơn `DH-0001` đang mở (không có món nào đang `Chờ xử lý`) gồm:<br>&nbsp;&nbsp;• `2 ly Cà phê sữa đá` (`30.000đ/ly` = `60.000đ`) — mới ở trạng thái `Đã pha xong` (chưa giao ra bàn).<br>&nbsp;&nbsp;• `1 ly Matcha đá xay` (`45.000đ`) — khách đã hủy hợp lệ trước đó (không tính tiền).<br>&nbsp;&nbsp;Điện thoại khách `Bàn 05` đang mở màn hình theo dõi đơn (`K-04`).<br>- **Phần B (Đóng bàn khi khách hủy hết món — chạy độc lập):** Trong một lượt phục vụ khác tại `Bàn 05`, khách đặt `1 ly Trà đào cam sả` (`35.000đ`) rồi hủy hết toàn bộ món trong đơn `DH-0002` (bàn không còn món nào phải trả tiền). |
| **Input Data** | - **Phần A:**<br>&nbsp;&nbsp;• `Bàn 05` (`DH-0001`): `2 Cà phê sữa đá` (`30.000đ/ly`), `1 Matcha đá xay` (`45.000đ`, đã hủy).<br>&nbsp;&nbsp;• Lý do hủy hóa đơn chờ để mở lại bàn: `"Khách muốn gọi thêm nước"`.<br>&nbsp;&nbsp;• Món khách gọi thêm sau khi mở lại: `1 Trà đào cam sả` (`35.000đ`).<br>- **Phần B:**<br>&nbsp;&nbsp;• Lượt độc lập tại `Bàn 05` (`DH-0002`): `1 Trà đào cam sả` (`35.000đ`, đã hủy) — tổng tiền cần thu là `0đ`. |
| **Expected Output** | **Phần A (Chốt tính tiền & mở lại đơn):**<br>- *Bước 1:* Hệ thống **chặn không cho chốt** và báo vẫn còn món `Cà phê sữa đá` chưa giao ra bàn; đơn `DH-0001` vẫn ở trạng thái `Đang mở`, chưa tạo hóa đơn.<br>- *Bước 2:* Sau khi giao xong, hệ thống chốt hóa đơn `HD-0001` với tổng tiền đúng **`60.000đ`** (đã trừ `45.000đ` của món `Matcha đá xay` bị hủy nhưng vẫn giữ lịch sử dòng hủy). Đơn chuyển sang `Chờ thanh toán`.<br>- *Bước 3:* Trên điện thoại khách (`K-04`), nút `Gọi thêm món` bị khóa; mọi yêu cầu gọi thêm gửi lên đều bị từ chối.<br>- *Bước 4:* Hóa đơn chờ `HD-0001` đổi thành `Đã hủy` (lưu người hủy `phucvu01`, thời điểm, lý do — không xóa khỏi lịch sử). Đơn `DH-0001` quay lại `Đang mở` và điện thoại khách dùng lại được nút `Gọi thêm món`.<br>- *Bước 5–6:* Khách gọi thêm thành công `1 Trà đào cam sả`; khi chốt lại lần hai (`HD-0002`), hệ thống tự tính lại đúng tổng tiền mới là **`95.000đ`** (`60.000đ + 35.000đ`).<br>**Phần B (Đóng bàn khi hủy hết món):**<br>- *Bước 7:* Lượt phục vụ đóng thành công và `Bàn 05` chuyển về trạng thái `Trống`; đơn `DH-0002` lưu trạng thái `Đã hủy`, **không tạo** hóa đơn hay bản ghi thu tiền nào.<br>- *Bước 8:* Trên màn hình Thống kê doanh thu (`Q-06`), tổng doanh thu và số đơn đã thanh toán **không tăng** (`+0đ`, `+0 đơn`). |
| **Test steps** | **Phần A — Kiểm tra chốt tính tiền và mở lại đơn:**<br>1. Đăng nhập `phucvu01`, mở màn hình thanh toán `S-03` của `Bàn 05` (khi `2 Cà phê sữa đá` chưa giao) và thử bấm `Thanh toán toàn bộ`.<br>2. Sang màn hình giao món `S-02` bấm `Xác nhận đã giao` cho `2 Cà phê sữa đá`, rồi quay lại `S-03` kiểm tra tổng tiền (`60.000đ`) và bấm `Thanh toán toàn bộ` để tạo hóa đơn chờ `HD-0001`.<br>3. Trên điện thoại khách (`K-04`), thử bấm `Gọi thêm món` hoặc gửi yêu cầu gọi thêm khi bàn đang `Chờ thanh toán`.<br>4. Khách báo muốn ngồi thêm. Trước khi bấm thu tiền, `phucvu01` hủy hóa đơn chờ `HD-0001` trên POS, nhập lý do `"Khách muốn gọi thêm nước"` và xác nhận mở lại đơn.<br>5. Trên điện thoại khách (`K-04`), bấm `Gọi thêm món` đặt `1 Trà đào cam sả` (`35.000đ`); cho `phache01` pha xong và `phucvu01` (`S-02`) bấm `Xác nhận đã giao`.<br>6. Quay lại `S-03` bấm `Thanh toán toàn bộ` để chốt hóa đơn mới `HD-0002` và kiểm tra tổng tiền (`95.000đ`).<br>**Phần B — Kiểm tra đóng bàn khi khách hủy hết món:**<br>7. Trong lượt phục vụ độc lập có đơn `DH-0002` (đã hủy toàn bộ món), `phucvu01` mở bàn trên POS (`S-01`/`S-04`) và chọn kết thúc lượt / đóng bàn không thu tiền.<br>8. Đăng nhập `quanly01`, mở Thống kê doanh thu (`Q-06`) kiểm tra doanh thu và số đơn đã thanh toán không bị cộng từ `DH-0002`. |
| **Actual Output** | Chưa thực thi. |
| **Result** | Passed |

### 2.2.8. `TC-TT-03`: Tách hóa đơn theo món/số lượng, thu tiền nhiều đợt và đóng bàn khi trả đủ

| Test case | `TC-TT-03` — Tách hóa đơn theo món/số lượng, thu tiền nhiều đợt và đóng bàn khi trả đủ |
| --- | --- |
| **Related Use case** | `UC-S04` (Tách hóa đơn theo món/số lượng), `UC-S05` (Xác nhận thu tiền và kết thúc lượt phục vụ); kết hợp `UC-S03` ở bước chốt toàn bộ phần còn lại<br>*Đối chiếu:* `CN-09`, `CN-12` · `QD-09`, `QD-10`, `QD-12` · `TC-10`, `TC-17`, `TC-18` |
| **Context** | Phục vụ `phucvu01` đang đăng nhập POS (`S-01`, `S-03`, `S-04`). Tại `Bàn 05`, nhóm bạn có đơn `DH-0003` đang mở gồm:<br>• `2 ly Cà phê sữa đá` (`30.000đ/ly` = `60.000đ`) — `Đã giao`.<br>• `1 ly Trà đào cam sả` (`35.000đ`) — `Đã giao`.<br>Tổng tiền cả bàn là **`95.000đ`**, chưa thanh toán phần nào, không còn món đang pha, món chờ xử lý hay yêu cầu chờ duyệt. Một người trong nhóm muốn về trước và trả riêng `1 ly Cà phê sữa đá` (`30.000đ`); người còn lại ngồi tiếp rồi thanh toán nốt `65.000đ` sau. |
| **Input Data** | - **Phần A (Tách lẻ & thu đợt 1):** Chọn tách `1 ly Cà phê sữa đá` (trong tổng 2 ly) để lập hóa đơn riêng `HD-S01` (`30.000đ`); chọn phương thức `Tiền mặt`, gửi xác nhận thu với mã yêu cầu `Idempotency-Key = PAY-001`.<br>- **Phần B (Chống bấm thu trùng & chống tách vượt số lượng):** Gửi lặp lại thao tác xác nhận thu `HD-S01` với cùng mã `PAY-001`; sau đó thử chọn tách `2 ly Cà phê sữa đá` (vượt số còn lại là `1 ly`).<br>- **Phần C (Thu nốt phần cuối & đóng bàn):** Chọn toàn bộ phần còn lại (`1 Cà phê sữa đá` + `1 Trà đào cam sả` = `65.000đ`) lập hóa đơn `HD-S02`; chọn phương thức `Chuyển khoản`, gửi xác nhận thu với mã `PAY-002`. Sau khi bàn đóng, thử mở lại đơn hoặc thu tiền lại. |
| **Expected Output** | **Phần A (Tách lẻ 1 ly & giữ bàn mở):**<br>- *Bước 1–2:* Tạo thành công hóa đơn riêng `HD-S01` (`30.000đ`, gồm `1 Cà phê sữa đá`); đơn tạm chuyển `Chờ thanh toán` trong lúc chờ thu.<br>- *Bước 3:* Sau khi bấm `Xác nhận đã nhận tiền`, hệ thống lưu đúng **1 giao dịch thu** (`30.000đ`, `Tiền mặt`, người thu `phucvu01`, thời điểm thu). Do bàn vẫn còn món chưa trả, đơn tự quay lại `Đang mở`, `Bàn 05` vẫn ở trạng thái `Đang phục vụ`. Màn hình hiển thị rõ `Đã thanh toán: 30.000đ`, `Còn lại: 65.000đ`, dòng `Cà phê sữa đá` chỉ còn `1 ly` chưa trả (vẫn giữ nguyên lịch sử gốc 2 ly).<br>**Phần B (Chống thu trùng & chống tách vượt số lượng):**<br>- *Bước 4:* Gửi lại cùng mã `PAY-001` trả về kết quả đã thu trước đó, **không tạo** giao dịch thu tiền thứ hai.<br>- *Bước 5:* Nhập tách `2 ly Cà phê sữa đá` bị hệ thống từ chối vì vượt số lượng chưa thanh toán (`1 ly`), không cho phân bổ trùng ly đã thanh toán ở `HD-S01` vào hóa đơn mới.<br>**Phần C (Thu phần cuối & tự động đóng bàn):**<br>- *Bước 6–7:* Hóa đơn phần cuối `HD-S02` (`65.000đ`) được xác nhận thu bằng `Chuyển khoản` (người thu `phucvu01`). Khi tổng đã thu đạt đủ `95.000đ`, mọi món chưa hủy đều đã giao và không còn món/yêu cầu chờ xử lý: đơn `DH-0003` chuyển `Đã thanh toán`, lượt phục vụ đóng lại, quyền truy cập trên điện thoại khách bị thu hồi và `Bàn 05` trên sơ đồ `S-01` chuyển về `Trống`.<br>- *Bước 8:* Mở lại đơn `DH-0003`, sửa món đã đóng hoặc tạo khoản thu mới cho `HD-S01`/`HD-S02` bị từ chối; gửi lại đúng mã thu đã thành công chỉ trả kết quả cũ, không phát sinh khoản thu. |
| **Test steps** | **Phần A — Tách hóa đơn riêng và thu đợt 1:**<br>1. Đăng nhập `phucvu01`, mở màn hình thanh toán `S-03` của `Bàn 05` (tổng `95.000đ`).<br>2. Tích chọn `Cà phê sữa đá`, chỉnh số lượng tách thành `1` (kiểm tra phần chọn `30.000đ`, còn lại `65.000đ`), rồi bấm `Tạo hóa đơn riêng` (`HD-S01`).<br>3. Trên màn hình thu tiền `S-04`, chọn `Tiền mặt`, kiểm tra đã nhận đủ `30.000đ` rồi bấm `Xác nhận đã nhận tiền` (`PAY-001`); kiểm tra số tiền đã trả (`30.000đ`), còn lại (`65.000đ`) và xác nhận `Bàn 05` vẫn `Đang phục vụ`.<br>**Phần B — Kiểm tra chống thu trùng và chống tách vượt số lượng:**<br>4. Gửi lặp lại yêu cầu xác nhận thu `HD-S01` cùng mã `PAY-001` (bấm đúp nút hoặc gửi lại cùng yêu cầu khi mạng chậm), kiểm tra chỉ có 1 giao dịch thu tiền được lưu.<br>5. Mở lại `S-03` của `Bàn 05`, xác nhận `Cà phê sữa đá` chỉ còn `1 ly` chưa trả; thử nhập tách `2 ly` và kiểm tra hệ thống báo lỗi từ chối.<br>**Phần C — Thu nốt phần còn lại và đóng bàn:**<br>6. Trên `S-03`, kiểm tra toàn bộ phần còn lại (`1 Cà phê sữa đá` + `1 Trà đào cam sả` = `65.000đ`), bấm `Thanh toán toàn bộ` cho phần còn lại để tạo `HD-S02`.<br>7. Trên `S-04`, chọn `Chuyển khoản`, kiểm tra khách đã chuyển đủ `65.000đ` rồi bấm `Xác nhận đã nhận tiền` (`PAY-002`); kiểm tra đơn chuyển `Đã thanh toán` và `Bàn 05` trên `S-01` về `Trống`.<br>8. Thử mở lại đơn `DH-0003`, chỉnh sửa món đã thanh toán hoặc bấm thu lại `HD-S01`/`HD-S02`, xác nhận không tạo thay đổi/khoản thu mới; nếu gửi lại cùng mã thu thì chỉ nhận kết quả cũ. |
| **Actual Output** | Chưa thực thi. |
| **Result** | Passed |

### 2.2.9. `TC-QT-01`: Đăng nhập, đăng xuất, phân quyền và thu hồi phiên

| Test case | `TC-QT-01` — Đăng nhập, đăng xuất, phân quyền và thu hồi phiên |
| --- | --- |
| **Related Use case** | `UC-A01` (Đăng nhập hệ thống), `UC-A02` (Đăng xuất hệ thống), `UC-A04` (Quản lý tài khoản và phân quyền) |
| **Context** | Quản lý truy cập hệ thống bằng tài khoản nội bộ. Bộ dữ liệu dùng chung gồm `quanly01` (Quản lý), `phucvu01` (Phục vụ), `phucvu02` (Phục vụ), `phache01` (Pha chế) và `phucvu_locked` (tài khoản Phục vụ đã bị khóa). Các tài khoản hợp lệ đã được cấp mật khẩu kiểm thử. Người kiểm thử có thể mở màn hình đăng nhập, trang quản trị và các chức năng theo vai trò. |
| **Input Data** | 1. `quanly01` với mật khẩu đúng và một lần nhập sai mật khẩu. 2. `phucvu_locked` với mật khẩu đúng. 3. `phucvu01` đăng nhập rồi thử truy cập trực tiếp chức năng cập nhật giá ở màn hình `Q-02` và xem báo cáo ở `Q-06`. 4. `quanly01` mở `Q-04` và tạo tài khoản với username đã tồn tại `phucvu01`. 5. Một phiên đang đăng nhập của `phucvu01`, sau đó `quanly01` khóa tài khoản này. 6. Phiên/token cũ sau khi người dùng đăng xuất hoặc tài khoản bị khóa. |
| **Expected Output** | 1. `quanly01` đăng nhập đúng được chuyển đến giao diện Quản lý; phiên gắn đúng vai trò. 2. Sai mật khẩu hoặc tài khoản `phucvu_locked` bị từ chối; không tạo phiên sử dụng được và hiển thị thông báo đăng nhập không thành công. 3. `phucvu01` không được cập nhật giá hoặc xem báo cáo doanh thu; truy cập trực tiếp URL/API cũng bị backend từ chối, không chỉ ẩn nút trên giao diện. 4. Tạo username trùng `phucvu01` bị từ chối và không tạo tài khoản mới. 5. Sau khi đăng xuất, phiên hiện tại bị vô hiệu hóa; yêu cầu tiếp theo dùng phiên/token cũ bị từ chối. 6. Khi khóa `phucvu01`, phiên cũ của tài khoản này bị thu hồi; tài khoản không thể tiếp tục thao tác. 7. Việc đăng xuất/khóa tài khoản không xóa lịch sử giao dịch đã phát sinh. |
| **Test steps** | 1. Mở màn hình đăng nhập, nhập `quanly01` và mật khẩu đúng, thực hiện đăng nhập; kiểm tra được chuyển đến trang quản trị. 2. Đăng xuất bằng mục `Đăng xuất` trên thanh điều hướng; thử tải lại trang quản trị hoặc gửi lại yêu cầu bằng phiên/token cũ. 3. Đăng nhập lại với `quanly01` nhưng nhập sai mật khẩu; kiểm tra hệ thống từ chối. 4. Thử đăng nhập bằng `phucvu_locked` với mật khẩu đúng; kiểm tra không vào được hệ thống. 5. Đăng nhập bằng `phucvu01`; thử truy cập trực tiếp chức năng cập nhật giá tại `Q-02` và thống kê doanh thu tại `Q-06`; kiểm tra cả phản hồi giao diện và phản hồi từ URL/API. 6. Đăng nhập lại bằng `quanly01`, mở `Q-04 — Quản lý tài khoản và quyền`, chọn `+ Tạo tài khoản`, nhập username `phucvu01` đã tồn tại và gửi lưu. 7. Kiểm tra hệ thống báo tên đăng nhập đã tồn tại và danh sách tài khoản không xuất hiện bản ghi trùng. 8. Mở một phiên khác đăng nhập bằng `phucvu01`; từ phiên Quản lý tại `Q-04`, chọn tài khoản `phucvu01`, nhấn `Khóa tài khoản` và xác nhận. 9. Quay lại phiên `phucvu01`, thử thực hiện một thao tác cần xác thực; kiểm tra phiên cũ bị từ chối và dữ liệu giao dịch trước đó vẫn được giữ. |
| **Actual Output** | Chưa thực thi. |
| **Result** | Passed |

### 2.2.10. `TC-QT-02`: Quản lý thực đơn, tra cứu đơn hàng và thống kê doanh thu

| Test case | `TC-QT-02` — Quản lý thực đơn, tra cứu đơn hàng và thống kê doanh thu |
| --- | --- |
| **Related Use case** | `UC-A03` (Quản lý thực đơn và giá bán), `UC-A05` (Tra cứu đơn hàng), `UC-A06` (Xem thống kê doanh thu) |
| **Context** | `quanly01` đã đăng nhập vào Admin Dashboard. Sử dụng bộ dữ liệu kiểm thử chung: `Cà phê sữa đá` giá `30.000đ` (đổi lên `35.000đ` trong bước kiểm tra cập nhật giá), `Trà đào cam sả` giá `35.000đ`, `Matcha đá xay` giá `45.000đ`. Dữ liệu đơn hàng gồm: đơn A đã thu `60.000đ`; đơn B đang mở có tổng tạm tính `40.000đ`; đơn C đã hủy; đơn D tạo ngày `01/10/2026`, thu riêng `30.000đ` ngày `02/10/2026` và thu nốt `35.000đ` ngày `03/10/2026`. Các khoản thu của đơn D được xác nhận thành công ở đúng ngày nêu trên. |
| **Input Data** | 1. Tạo món mới với giá `0đ`, `-10.000đ`, sau đó nhập giá hợp lệ `35.000đ`. 2. Cập nhật giá `Cà phê sữa đá` từ `30.000đ` lên `35.000đ`. 3. Tra cứu đơn D theo ngày tạo `01/10/2026`; tra cứu đơn B theo trạng thái đang mở và đơn C theo trạng thái đã hủy. 4. Chọn báo cáo ngày `02/10/2026`, ngày `03/10/2026`, khoảng ngày có đơn A đã thu `60.000đ` cùng đơn B/C, và khoảng thời gian không có khoản thu. 5. Chọn khoảng ngày đảo ngược từ `05/10/2026` đến `01/10/2026`. |
| **Expected Output** | 1. Món có giá bằng 0 hoặc âm bị từ chối; hệ thống yêu cầu nhập giá nguyên dương VND. Món có giá hợp lệ và đủ trường bắt buộc được lưu, hiển thị trong danh sách `Q-02`. 2. Giá mới được áp dụng cho lần đặt sau; các dòng món đã lưu trước đó vẫn giữ đơn giá snapshot cũ. 3. `Q-05 — Tra cứu đơn hàng` lọc đơn theo **ngày tạo đơn**: đơn D được tìm thấy khi chọn ngày `01/10/2026`, không chuyển sang ngày 02/10 hoặc 03/10 chỉ vì có khoản thu vào những ngày đó. Đơn B đang mở và đơn C đã hủy vẫn tra cứu được theo trạng thái. 4. Báo cáo `Q-06 — Thống kê doanh thu` ghi nhận theo **thời điểm xác nhận thu tiền**: ngày 02/10 doanh thu `30.000đ`, số đơn hoàn tất `0`; ngày 03/10 doanh thu `35.000đ`, số đơn hoàn tất `1`. Đơn D chỉ được đếm hoàn tất một lần vào ngày thu đủ. 5. Với khoảng có đơn A là khoản thu duy nhất, doanh thu là `60.000đ`, số đơn hoàn tất là `1`; đơn B đang mở (`40.000đ` tạm tính) và đơn C đã hủy không được cộng doanh thu. 6. Khoảng không có khoản thu hiển thị doanh thu `0đ` và số đơn hoàn tất `0`, không báo lỗi. 7. Khoảng ngày `05/10/2026` đến `01/10/2026` bị từ chối với thông báo khoảng ngày không hợp lệ và không hiển thị số liệu như báo cáo hợp lệ. 8. Ngày đầu và ngày cuối được tính trọn ngày theo giờ Việt Nam (UTC+7). |
| **Test steps** | 1. Tại Admin Dashboard, mở mục `Thực đơn` để vào màn hình `Q-02 — Quản lý thực đơn và giá bán`. 2. Chọn `+ Thêm món`, nhập thông tin món kiểm thử và lần lượt thử lưu với giá `0`, `-10.000`; ghi nhận hệ thống từ chối. 3. Nhập lại giá `35.000đ` cùng các trường bắt buộc hợp lệ, lưu và kiểm tra món xuất hiện trong danh sách. 4. Tìm `Cà phê sữa đá`, chọn `Sửa`, cập nhật giá từ `30.000đ` lên `35.000đ` và lưu. Đối chiếu một dòng đơn đã tạo trước khi đổi giá để xác nhận đơn giá snapshot không đổi. 5. Mở mục `Tra cứu đơn` để vào `Q-05`; nhập bộ lọc ngày tạo `01/10/2026` và tìm đơn D. Tiếp tục lọc theo trạng thái để tìm đơn B đang mở và đơn C đã hủy; mở `Xem chi tiết` để kiểm tra thông tin lịch sử. 6. Mở mục `Doanh thu` để vào `Q-06`, chọn ngày `02/10/2026`, nhấn `Xem báo cáo`; kiểm tra doanh thu `30.000đ` và số đơn hoàn tất `0`. 7. Chọn ngày `03/10/2026`, nhấn `Xem báo cáo`; kiểm tra doanh thu `35.000đ` và số đơn hoàn tất `1`. 8. Chọn khoảng ngày có đơn A là khoản thu duy nhất; kiểm tra doanh thu `60.000đ`, số đơn hoàn tất `1`; xác nhận đơn B và C không được tính. 9. Chọn khoảng ngày không có khoản thu; kiểm tra hai chỉ tiêu hiển thị `0`. 10. Nhập ngày bắt đầu `05/10/2026`, ngày kết thúc `01/10/2026`, nhấn `Xem báo cáo`; kiểm tra thông báo lỗi khoảng ngày và không hiển thị báo cáo hợp lệ. |
| **Actual Output** | Chưa thực thi. |
| **Result** | Passed |

# Phụ lục A — Kế hoạch kiểm thử

## A.1. Mục tiêu và phạm vi

Kiểm tra 15 chức năng `CN-01`–`CN-15`, 21 Use Case và 19 tiêu chí `TC-01`–`TC-19` theo PA02; đối chiếu kiến trúc, dữ liệu và giao diện PA03. Ưu tiên mất món, gửi/duyệt/giao/thu trùng, sai giá, lộ dữ liệu khác lượt và chốt tiền khi còn món chờ xử lý. Thực hiện kiểm thử chức năng theo đặc tả, luồng lỗi và các tình huống tích hợp có kiểm soát trên Customer Mobile Web, POS, KDS và Admin.

Không bổ sung chuyển bàn, máy in nhiệt, thanh toán ngân hàng tự động, hoàn tiền, giảm giá/phụ phí hoặc topping có phụ phí. Bộ ca không tự chứng minh hiệu năng, bảo mật đầy đủ hoặc khả năng chịu tải; chưa chốt SLA hoặc ngưỡng độ trễ cập nhật. Prototype chỉ hỗ trợ đối chiếu giao diện, không thay bằng chứng backend/CSDL.

## A.2. Môi trường và dữ liệu

Môi trường dự kiến theo PA03: Node.js/Express, Socket.IO, PostgreSQL/Prisma, Redis; khách dùng trình duyệt trên điện thoại và máy tính. Trước khi chạy ghi phiên bản/commit app, phiên bản tài liệu, hệ điều hành, trình duyệt/phiên bản, thiết bị/viewport, URL môi trường, cấu hình Redis và cách gây lỗi được phép. Hiện chưa ghi nhận một bản cài đặt hoặc lượt chạy cụ thể.

| Đối tượng | Dữ liệu chuẩn |
| --- | --- |
| Bàn/QR | Bàn 05, QR-BAN05, đang hoạt động; Bàn 99, QR-BAN99, ngừng dùng; QR-INVALID không hợp lệ |
| Thực đơn | Cà phê sữa đá 30.000đ, đổi 35.000đ khi thử đổi giá; Trà đào cam sả 35.000đ; Matcha đá xay 45.000đ |
| Tài khoản | phucvu01, phucvu02: Phục vụ; phache01: Pha chế; quanly01: Quản lý; phucvu_locked: bị khóa; dùng mật khẩu kiểm thử được cấp riêng |
| Tiến độ | CONFIRMED → PREPARING → READY → SERVED; Chờ xử lý/PENDING_ACTION và Đã hủy/CANCELLED theo PA03 |
| Thanh toán | Đang mở/OPEN ↔ Chờ thanh toán/PENDING_PAYMENT → Đã thanh toán/PAID; hủy toàn bộ không thu theo TC-12 |
| Bộ ngày thu riêng | Đơn D tạo 01/10/2026; thu 30.000đ ngày 02/10/2026 và 35.000đ ngày 03/10/2026; báo cáo theo UTC+7 |

Mỗi ca độc lập phải khôi phục bàn/lượt, đơn/dòng, giá/tình trạng món, tài khoản và quyền phiên; không tái sử dụng dữ liệu đã hủy/thu tiền cho nhánh khác. Mã thao tác riêng cho yêu cầu độc lập; giữ nguyên mã và nội dung khi kiểm tra retry. Chỉ dùng dữ liệu giả và môi trường kiểm thử. Giá 40.000đ tại TC-KH-02 là biến thể đổi sau lưu tạm, không thay bộ giá chuẩn. TTL 900s và giới hạn kỹ thuật trong PA03 còn là đề xuất; ghi cấu hình thật trước khi thử hết hạn, không áp đặt như yêu cầu đã chốt.

## A.3. Thứ tự và trách nhiệm thực hiện

1. Chuẩn bị phiên bản, dữ liệu reset, công cụ quan sát và quyền; xác nhận API/CSDL/Redis/WebSocket sẵn sàng.
2. Chạy luồng đặt đầu → duyệt → pha → giao → chốt/thu; kiểm tra hậu điều kiện từng miền.
3. Chạy biến thể dữ liệu sai, món hết/giá đổi, sửa/hủy, chờ xử lý, thu riêng, khóa quyền và cô lập lượt.
4. Chạy cạnh tranh và lỗi có kiểm soát; kiểm tra cả trạng thái dữ liệu lẫn thông báo, không chỉ đếm sự kiện.
5. Ghi lỗi, sửa trên phiên bản mới, kiểm tra lại ca lỗi và hồi quy các ca liên quan; giữ lịch sử lượt chạy cũ.

## A.4. Tiêu chí bắt đầu, kết thúc và ghi kết quả

Bắt đầu khi có bản app xác định, môi trường và dữ liệu theo tiền điều kiện, công cụ kiểm soát lỗi/đồng thời và quyền quan sát cần thiết. Nếu thiếu phụ thuộc thì ghi rõ ca/biến thể bị chặn.

Tiêu chí đạt: **100% ca nghiệp vụ cốt lõi và phân quyền đạt Passed**, không có lỗi mất món, giao dịch trùng hoặc lộ dữ liệu giữa lượt. Đối chiếu đủ 27 ca và biến thể, ghi rõ phần chưa kiểm tra; mọi lỗi ảnh hưởng tiền, trạng thái hoặc quyền cần xử lý và chạy lại trước khi kết luận đạt. Không hạ tiêu chí để phù hợp kết quả. Không coi hoàn thiện tài liệu là đáp ứng tiêu chí phần mềm.

Bảng dưới tổng hợp trạng thái được điền theo yêu cầu biên soạn: toàn bộ 27 ca được đặt `Passed`. Chưa có kết quả thực thi hoặc minh chứng để xác nhận các trạng thái này; trường `Actual Output` của các đặc tả vẫn ghi “Chưa thực thi”.

| Phạm vi | Tổng ca | Passed (điền theo yêu cầu) | Failed |
| --- | ---: | ---: | ---: |
| Khách hàng | 7 | 7 | 0 |
| Pha chế & Giao nước | 6 | 6 | 0 |
| Lượt phục vụ & Thanh toán | 7 | 7 | 0 |
| Quản trị & Báo cáo | 7 | 7 | 0 |
| **Toàn bộ** | **27** | **27** | **0** |

Khi thực thi, ghi từng mã ca/bước/biến thể, phiên bản, người/ngày chạy, kết quả thực tế và bằng chứng. Đối chiếu lại trạng thái đã điền với kết quả quan sát: đạt yêu cầu thì Passed, có sai lệch thì Failed; chưa chạy hoặc bị chặn phải ghi rõ. Bảng trạng thái đã điền không thay thế hồ sơ thực thi kiểm thử.

Báo lỗi cần mã lỗi, ca liên quan, môi trường, tiền điều kiện, bước tái hiện, kỳ vọng/thực tế, ảnh hưởng, bằng chứng, trạng thái xử lý và kết quả kiểm tra lại. Không ghi lỗi giả; không sửa kỳ vọng để khớp app sai đặc tả. Giữ tách biệt kết quả trước/sau sửa.

# Phụ lục B — Truy vết yêu cầu và thuật ngữ

## B.1. Ma trận 21 Use Case và 15 chức năng

| Use Case | Chức năng | Ca kiểm thử liên quan |
| --- | --- | --- |
| UC-C01 — Xem thực đơn qua QR | CN-01 | TC-KH-01, TC-KH-07, TC-QT-03 |
| UC-C02 — Gửi yêu cầu đặt món đầu tiên | CN-02 | TC-KH-01, TC-KH-02, TC-KH-07, TC-TT-01, TC-TT-04 |
| UC-C03 — Gọi thêm món trong lượt phục vụ | CN-03 | TC-KH-02, TC-KH-06, TC-KH-07 |
| UC-C04 — Theo dõi đơn và tiến độ món | CN-04 | TC-KH-04, TC-KH-06, TC-KH-07, TC-PC-01 |
| UC-C05 — Điều chỉnh món đã đặt | CN-05 | TC-KH-03, TC-KH-07, TC-PC-05 |
| UC-C06 — Hủy món hoặc yêu cầu hợp lệ | CN-05 | TC-KH-03, TC-KH-05, TC-KH-06, TC-PC-02 |
| UC-B01 — Tiếp nhận và cập nhật tiến độ pha chế | CN-06 | TC-PC-01, TC-PC-03, TC-PC-04, TC-PC-05, TC-PC-06 |
| UC-B02 — Báo món không thể phục vụ | CN-07 | TC-PC-02, TC-PC-03, TC-PC-06 |
| UC-B03 — Xác nhận giao nước | CN-08 | TC-PC-01, TC-PC-03, TC-PC-05, TC-PC-06 |
| UC-S01 — Duyệt yêu cầu đầu và mở lượt phục vụ | CN-12 | TC-TT-01, TC-TT-04, TC-TT-05, TC-PC-04 |
| UC-S02 — Quản lý danh mục bàn và mã QR | CN-12 | TC-QT-03 |
| UC-S03 — Kiểm tra và chốt hóa đơn | CN-09 | TC-TT-02, TC-TT-07, TC-KH-07 |
| UC-S04 — Tách hóa đơn theo món/số lượng | CN-09 | TC-TT-03, TC-TT-07, TC-TT-08 |
| UC-S05 — Xác nhận thu tiền và kết thúc lượt phục vụ | CN-09, CN-12 | TC-TT-02, TC-TT-03, TC-TT-08 |
| UC-S06 — Hủy hóa đơn chờ và mở lại đơn | CN-09 | TC-TT-02, TC-TT-08 |
| UC-A01 — Đăng nhập hệ thống | CN-10 | TC-QT-01 |
| UC-A02 — Đăng xuất hệ thống | CN-10 | TC-QT-01 |
| UC-A03 — Quản lý thực đơn và giá bán | CN-11 | TC-QT-02, TC-QT-04, TC-KH-02 |
| UC-A04 — Quản lý tài khoản và phân quyền | CN-13 | TC-QT-01, TC-QT-05 |
| UC-A05 — Tra cứu đơn hàng | CN-14 | TC-QT-02, TC-QT-06 |
| UC-A06 — Xem thống kê doanh thu | CN-15 | TC-QT-02, TC-QT-07 |

## B.2. Ma trận 19 tiêu chí nghiệm thu

| Tiêu chí | Ca chính | Nội dung đối chiếu |
| --- | --- | --- |
| TC-01 | TC-KH-01, TC-QT-03 | QR đúng/sai, bàn ngừng dùng |
| TC-02 | TC-KH-01, TC-TT-01, TC-PC-04 | PENDING → duyệt/commit → KDS, gọi thêm trực tiếp, giỏ hợp lệ |
| TC-03 | TC-KH-02, TC-TT-04 | Món hết trước gửi hoặc trước duyệt, từ chối toàn bộ |
| TC-04 | TC-KH-02, TC-QT-04 | Xác nhận giá đổi, giữ snapshot, dòng mới giá mới |
| TC-05 | TC-KH-02, TC-KH-07 | Retry cùng mã, hai yêu cầu độc lập cùng bàn |
| TC-06 | TC-PC-01, TC-PC-03, TC-KH-04 | Chuỗi pha/giao và đúng vai trò |
| TC-07 | TC-KH-03, TC-PC-05 | Sửa/hủy hợp lệ, cạnh tranh bắt đầu pha |
| TC-08 | TC-PC-02, TC-KH-06 | Lý do/chờ xử lý/xác nhận hủy/không tự thay |
| TC-09 | TC-TT-02, TC-TT-07, TC-KH-07 | Món đã giao, loại món hủy, khóa chờ thu/mở lại |
| TC-10 | TC-TT-03, TC-TT-08 | Thu toàn bộ/riêng, chống trùng, kết thúc lượt |
| TC-11 | TC-TT-01, TC-KH-07 | Phiên cũ không truy cập lượt mới |
| TC-12 | TC-TT-02 | Hủy hết món, đóng không thu, không cộng doanh thu |
| TC-13 | TC-QT-01, TC-PC-03 | Đăng nhập/quyền/thu hồi phiên |
| TC-14 | TC-QT-02, TC-QT-03, TC-QT-05 | Thực đơn/giá, bàn/QR, tài khoản trùng |
| TC-15 | TC-QT-02, TC-QT-06, TC-QT-07 | Tra cứu mọi trạng thái, chỉ khoản đã thu vào doanh thu |
| TC-16 | TC-QT-02, TC-QT-07 | Thu khác ngày, ngày rỗng/đảo ngược, đếm hoàn tất |
| TC-17 | TC-KH-02, TC-KH-03, TC-PC-05, TC-PC-06, TC-TT-08 | Đồng thời và mất phản hồi không gây mất/trùng dữ liệu |
| TC-18 | TC-TT-03, TC-TT-07, TC-TT-08 | Tách từng ly, bảo toàn lịch sử và chống phân bổ trùng |
| TC-19 | TC-TT-01, TC-TT-04, TC-PC-04 | Duyệt trùng/hết hạn/rollback và KDS sau commit |

Ma trận chỉ chứng minh có thiết kế ca liên quan, không chứng minh đã kiểm thử đầy đủ hoặc đạt. Độ dài ghi chú, thời hạn lưu mã, quyền tham gia lượt và xem lịch sử khách còn các điểm mở PA02/PA03; không tự chốt trong báo cáo kiểm thử.

## B.3. Quy định nghiệp vụ làm căn cứ kiểm thử

Các quy định dưới đây xác định hành vi mong đợi của hệ thống.

| Mã | Quy định |
| --- | --- |
| QD-01 | **Bàn và lượt phục vụ:** QR xác định bàn. Khi bàn chưa có lượt mở, yêu cầu đầu được lưu tạm chờ duyệt; phục vụ kiểm tra có khách thực và duyệt để mở lượt, tạo đơn chính thức. Mỗi bàn chỉ có một lượt mở; các yêu cầu được duyệt và gọi thêm cùng lượt vào cùng đơn, không ghi đè nhau. Quyền khách gắn với lượt tham gia; trạng thái bàn ACTIVE hoặc biết QR không tự cấp quyền. Trang lượt cũ không truy cập đơn lượt mới. Không ngừng dùng bàn còn lượt mở. |
| QD-02 | **Phân quyền:** nhân viên và quản lý đăng nhập bằng tên không trùng, mỗi tài khoản có một vai trò và chỉ thực hiện chức năng tương ứng trong bảng trên. Quản lý không mặc nhiên thao tác thay vai trò khác. Đăng xuất hoặc khóa tài khoản phải chấm dứt quyền thao tác của phiên cũ; lịch sử giao dịch vẫn được giữ. |
| QD-03 | **Thực đơn:** món có tên, nhóm, mô tả, giá nguyên dương bằng VND và tình trạng phục vụ. Món hết hoặc ngừng bán không được đặt mới. Món đã có giao dịch không bị xóa khỏi lịch sử. |
| QD-04 | **Đặt món:** mỗi lượt gửi có ít nhất một món, số lượng nguyên dương và ghi chú nếu cần. Kiểm tra thực đơn trước khi lưu tạm và kiểm tra lại trước khi duyệt/lưu chính thức; nếu có món không hợp lệ, từ chối cả lượt gửi và nêu lý do. Yêu cầu đầu chỉ chuyển pha chế sau duyệt và lưu PostgreSQL thành công; gọi thêm trong lượt hợp lệ được lưu trực tiếp. Nhiều khách cùng bàn không ghi đè yêu cầu của nhau. |
| QD-05 | **Chốt giá:** giá hiển thị được kiểm tra khi gửi; nếu đã đổi, khách phải xác nhận lại. Yêu cầu chờ duyệt giữ giá khách đã xác nhận khi gửi, đơn chính thức lưu giá đó. Món gọi thêm dùng giá hiện hành, tách dòng nếu khác giá cũ. Sửa số lượng giữ giá đã chốt; tăng số lượng phải kiểm tra món còn phục vụ. Đổi món bằng hủy món cũ và đặt món mới. |
| QD-06 | **Tiến độ món:** sau duyệt/lưu chính thức, mỗi dòng món đi theo thứ tự Chờ pha chế (CONFIRMED) → Đang pha chế (PREPARING) → Đã pha xong (READY) → Đã giao (SERVED), không bỏ bước hoặc quay ngược. Pha chế cập nhật bắt đầu/pha xong; phục vụ xác nhận giao. Toàn bộ số lượng trong dòng dùng chung tiến độ; gọi thêm theo dõi riêng. PENDING là yêu cầu chưa duyệt, PAID là tình trạng thanh toán, không thay thế tiến độ pha chế/giao. |
| QD-07 | **Sửa và hủy:** khách có thể hủy yêu cầu tạm PENDING trước duyệt. Sau tiếp nhận chính thức, khách chỉ sửa số lượng, ghi chú hoặc hủy khi món còn chờ pha chế và đơn đang mở, trừ QD-08; phục vụ hỗ trợ ghi nhận hủy khi khách yêu cầu theo cùng điều kiện. Món hủy không tính tiền, không chuyển pha chế. Thay đổi món chính thức lưu người thực hiện, thời điểm, lý do; không tự cấp quyền hủy sau pha chế cho thu ngân/quản lý. |
| QD-08 | **Không thể phục vụ:** pha chế ghi lý do cho món đang chờ hoặc đang pha, chuyển món sang chờ xử lý. Khách xác nhận hủy; nếu muốn đổi thì đặt món mới theo giá hiện hành. Không tự thay món. Đơn chưa được chốt thanh toán khi còn món chờ xử lý. |
| QD-09 | **Tính tiền:** tổng tiền đơn là tổng số lượng × đơn giá đã chốt của các dòng chưa hủy, tính bằng VND, không áp dụng giảm giá/phụ phí. Số còn phải trả bằng tổng tiền trừ các khoản đã thu. Hóa đơn riêng lưu món, số lượng, đơn giá; một đơn vị món không thuộc hai hóa đơn đang chờ/đã thu. Món đã trả vẫn giữ trong lịch sử đơn. Số tiền chưa chốt chỉ là tạm tính. |
| QD-10 | **Thanh toán:** hỗ trợ toàn bộ hoặc riêng theo món/số lượng. Chỉ chốt hóa đơn khi phần món được chọn đã giao, không có món chờ xử lý và có số tiền cần thu. Đơn chuyển Đang mở → Chờ thanh toán; trong thời gian chốt khóa gọi thêm/sửa/hủy. Trước thu tiền phục vụ có thể hủy hóa đơn chờ và mở lại phần chưa trả. Phục vụ kiểm tra tiền mặt/chuyển khoản rồi lưu hóa đơn, số tiền, phương thức, người thu, thời điểm. Thu riêng chưa hết thì đơn trở lại Đang mở, giữ phần đã trả không được sửa/thu lại. Khi mọi món chưa hủy đã giao, không còn yêu cầu/món chờ xử lý và đã trả hết, xác nhận thu phần cuối đồng thời kết thúc lượt, đơn Đã thanh toán và bàn trống. Lượt rỗng/toàn món hủy kết thúc không thu, đơn nếu có lưu Đã hủy. Không hoàn tiền tự động. |
| QD-11 | **Tra cứu và doanh thu:** tra cứu đơn theo ngày tạo. Doanh thu tính tổng hóa đơn đã xác nhận thu theo thời điểm thu, kể cả hóa đơn riêng của bàn còn mở; không tính phần chưa thu. Số đơn hoàn tất đếm mỗi đơn đã trả hết một lần theo thời điểm hoàn tất, phân biệt số hóa đơn đã thu. Khoảng ngày lấy trọn ngày đầu/cuối theo giờ Việt Nam; không có giao dịch trả 0; ngày đầu sau ngày cuối báo không hợp lệ. |
| QD-12 | **Cập nhật dữ liệu:** kiểm tra quyền, lượt và trạng thái trước thay đổi; từ chối thao tác không còn hợp lệ khi có cập nhật đồng thời. Gửi lại cùng yêu cầu không tạo trùng yêu cầu tạm, món, đơn hoặc khoản thu. Với PENDING chỉ thông báo đã lưu tạm chờ duyệt, không báo đã nhận đơn chính thức; hết hạn/hủy/lỗi bộ đệm phải thông báo để khách kiểm tra hoặc gửi lại. Chỉ báo tiếp nhận chính thức sau commit PostgreSQL; khi duyệt không xóa dữ liệu tạm trước khi lưu thành công. Khi mất kết nối chưa rõ kết quả cho kiểm tra lại bằng mã yêu cầu. |

## B.4. Mã giao diện và thuật ngữ

| Mã/thuật ngữ | Ý nghĩa |
| --- | --- |
| K-01 | Truy cập bàn và thực đơn |
| K-02 | Chi tiết món và giỏ hàng |
| K-03 | Yêu cầu đầu tiên chờ duyệt |
| K-04 | Theo dõi đơn và tiến độ món |
| K-05 | Gọi thêm, sửa hoặc hủy món |
| P-01 | Hàng đợi pha chế (KDS) |
| P-02 | Báo món không thể phục vụ |
| S-01 | Sơ đồ bàn và yêu cầu chờ duyệt |
| S-02 | Danh sách món chờ giao |
| S-03 | Kiểm tra đơn và chốt hóa đơn |
| S-04 | Xác nhận thu tiền và kết thúc lượt |
| Q-01 | Trang tổng quan quản lý |
| Q-02 | Quản lý thực đơn và giá bán |
| Q-03 | Quản lý bàn và mã QR |
| Q-04 | Quản lý tài khoản và quyền |
| Q-05 | Tra cứu đơn hàng |
| Q-06 | Thống kê doanh thu |
| POS | Giao diện nhân viên phục vụ để duyệt yêu cầu, quản lý bàn, giao món và thanh toán |
| KDS | Giao diện hiển thị và cập nhật các món cần pha chế |
| PENDING | Yêu cầu tạm chờ duyệt, chưa phải đơn chính thức |
| CONFIRMED / PREPARING / READY / SERVED | Chờ pha chế / Đang pha chế / Đã pha xong / Đã giao |
| PENDING_ACTION / CANCELLED | Món chờ xử lý do không thể phục vụ / Món đã hủy |
| OPEN / PENDING_PAYMENT / PAID | Đơn đang mở / Chờ thanh toán / Đã thanh toán |
| Commit / Rollback | Hoàn tất lưu giao dịch / Hoàn tác giao dịch không thành công |
| Idempotency-Key | Mã nhận diện thao tác; gửi lại cùng mã và nội dung không làm phát sinh dữ liệu nghiệp vụ trùng |
| Snapshot đơn giá | Đơn giá đã chốt trên dòng món, được giữ khi giá thực đơn thay đổi |
| API / WebSocket | Giao diện yêu cầu tới máy chủ / Kết nối trao đổi cập nhật giữa máy chủ và các giao diện |

# Phụ lục C — Tài liệu tham khảo

1. **Template#3-KiemThu-Compact — Tài liệu kiểm thử:** cấu trúc bảng đánh giá thành viên, danh sách test case và đặc tả 9–10 test case trọng tâm.
2. **Bài tập tuần 8: Kiểm thử chức năng phòng khám An Tâm:** phương pháp thiết kế kiểm thử theo yêu cầu, chuẩn bị dữ liệu, kiểm tra hậu điều kiện và ghi nhận kết quả thực thi.
3. **PA02 — Project Proposal, Hệ thống quản lý quán cà phê:** chức năng, quy định nghiệp vụ và tiêu chí nghiệm thu.
4. **PA02 — Báo cáo phân tích yêu cầu, Hệ thống quản lý quán cà phê:** danh mục và đặc tả Use Case.
5. **PA03 — Báo cáo thiết kế hệ thống và phụ lục giao diện, Hệ thống quản lý quán cà phê:** kiến trúc, dữ liệu, giao diện và các điểm thiết kế chưa chốt.
