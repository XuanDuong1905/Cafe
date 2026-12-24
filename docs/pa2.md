# PHÂN TÍCH YÊU CẦU

## HỆ THỐNG WEBSITE QUẢN LÝ QUÁN CÀ PHÊ — NHÓM 18

**Học phần:** Nhập môn Công nghệ phần mềm<br>
**Đơn vị:** Khoa Công nghệ thông tin — Trường Đại học Khoa học tự nhiên TP.HCM<br>

### Mục lục

- [1. Bảng đánh giá thành viên](#muc-1)
- [2. Mô tả bài toán](#muc-2)
- [3. Tổng quan yêu cầu](#muc-3)
  - [3.1. Danh sách các stakeholder](#stakeholders)
  - [3.2.1. Đặc tả yêu cầu chức năng](#functional)
  - [3.2.2. Đặc tả yêu cầu phi chức năng](#non-functional)
- [4. Đặc tả yêu cầu](#muc-4)
  - [4.1. Sơ đồ Use Case](#use-case-diagrams)
  - [4.2. Đặc tả Use Case](#use-case-specifications)
- [5. Bản mẫu (Prototype)](#muc-5)
- [Tài liệu tham khảo](#references)
- [Phụ lục A. Activity Diagram](#appendix-a)
- [Phụ lục B. State Chart](#appendix-b)
- [Phụ lục C. Truy vết yêu cầu](#appendix-c)


<a id="muc-1"></a>
## 1. Bảng đánh giá thành viên

| MSSV | Họ Tên | % đóng góp (tối đa 100%) |
|---|---|---|
| 24120292 | Cao Xuân Dương | 100% |
| 24120463 | Nguyễn Hồ Quang Tiến | 100% |
| 24120389 | Từ Quốc Nghĩa | 100% |
| 24120137 | Lê Hùng Thắng | 100% |



<a id="muc-2"></a>
## 2. Mô tả bài toán

### 2.1. Bối cảnh và mục tiêu

Bài toán được xây dựng theo bối cảnh giả định của một quán cà phê tại một địa điểm kinh doanh. Hiện tại, nhân viên nhận món trực tiếp hoặc ghi trên giấy, chuyển yêu cầu đến quầy pha chế và tính tiền khi khách yêu cầu. Trong giờ cao điểm, việc truyền đạt qua nhiều người có thể làm thất lạc phiếu, thiếu món hoặc chậm ghi nhận thay đổi. Thông tin đơn và tiền thu lưu rời rạc khiến việc đối chiếu, theo dõi tiến độ và tổng hợp doanh thu mất thời gian.

Hệ thống website được đề xuất để tập trung thông tin bán hàng tại bàn: khách tự chọn món qua mã QR; nhân viên tiếp nhận, pha chế, giao nước và ghi nhận thanh toán; quản lý cập nhật thực đơn, tài khoản và theo dõi hoạt động. Mục tiêu là hạn chế sai sót khi truyền đạt yêu cầu, tách đúng từng lượt phục vụ và bảo đảm thông tin món, tiến độ, số tiền được xử lý nhất quán. Hệ thống hỗ trợ nghiệp vụ, không thay công việc pha chế, giao nước hay kiểm tra nhận tiền ngoài thực tế.

### 2.2. Đặt món và tiếp nhận yêu cầu

Mỗi bàn có mã QR xác định bàn tương ứng. Khách dùng trình duyệt điện thoại để xem tên món, nhóm, mô tả, giá bán và tình trạng phục vụ; chọn số lượng, ghi chú và kiểm tra giỏ trước gửi. Danh sách gửi phải có ít nhất một món, số lượng nguyên dương. Món hết hoặc ngừng bán không được đặt mới. Khi giá đổi trước gửi, khách phải xác nhận lại; nếu có món không hợp lệ, hệ thống từ chối cả lượt gửi và nêu lý do.

Khi bàn chưa có lượt mở, yêu cầu đầu được lưu tạm ở trạng thái PENDING. Khách chỉ thấy chờ xác nhận, chưa được coi là đơn chính thức và chưa chuyển pha chế. Nhân viên phục vụ kiểm tra có khách thực, duyệt yêu cầu và mở lượt; hệ thống kiểm tra lại món, lưu chính thức thành công rồi mới chuyển quầy pha chế. Yêu cầu tạm có thể bị khách hủy trước duyệt hoặc hết hạn. Mỗi bàn tối đa một lượt đang mở; các yêu cầu hợp lệ trong cùng lượt không ghi đè nhau.

Khách có quyền tham gia lượt đang mở được gọi thêm vào cùng đơn mà không cần duyệt lại. Biết QR hoặc thấy bàn đang hoạt động không tự cấp quyền; trang của lượt khách trước không được xem hoặc đặt vào lượt mới. Món gọi thêm dùng giá hiện hành, theo dõi tiến độ riêng và tách dòng nếu khác đơn giá cũ. Giá đã xác nhận trong yêu cầu chờ duyệt được giữ khi tiếp nhận chính thức.

### 2.3. Pha chế, giao nước và điều chỉnh

Pha chế chỉ nhận món đã được tiếp nhận và lưu chính thức. Mỗi dòng món có tiến độ Chờ pha chế (CONFIRMED), Đang pha chế (PREPARING), Đã pha xong (READY), Đã giao (SERVED); không bỏ bước hoặc quay ngược. Pha chế cập nhật bắt đầu/hoàn tất, phục vụ giao đúng bàn rồi xác nhận đã giao. Toàn bộ số lượng trong dòng dùng chung tiến độ; khách xem được tiến độ của các dòng thuộc lượt được phép.

Khách chỉ sửa số lượng, ghi chú hoặc hủy món chính thức khi món còn chờ pha chế và đơn đang mở, trừ trường hợp không thể phục vụ. Sửa số lượng giữ giá đã chốt; tăng số lượng phải kiểm tra món còn phục vụ. Pha chế báo không thể phục vụ phải có lý do, chuyển món sang chờ xử lý để khách xác nhận hủy; muốn đổi thì đặt món mới theo giá hiện hành, không tự thay món. Món hủy hợp lệ không tính tiền nhưng vẫn giữ dấu vết. Thay đổi chính thức ghi người thực hiện, thời điểm và lý do.

### 2.4. Thanh toán và quản lý hoạt động

Nhân viên phục vụ kiểm tra đơn và lập hóa đơn cho toàn bộ hoặc một phần món/số lượng khách muốn trả riêng. Tổng tiền bằng số lượng nhân với đơn giá đã chốt của các dòng chưa hủy, tính bằng VND, không giảm giá hoặc phụ phí; số còn phải trả bằng tổng tiền trừ các khoản đã thu. Chỉ chốt khi phần món chọn đã giao, không còn món chờ xử lý và có số tiền cần thu. Trong thời gian chốt thanh toán, hệ thống khóa gọi thêm, sửa và hủy.

Trước thu tiền, phục vụ có thể hủy hóa đơn chờ và mở lại phần chưa trả. Nhân viên kiểm tra tiền mặt hoặc chuyển khoản thực tế rồi xác nhận; hệ thống lưu chi tiết, phương thức, người thu và thời điểm. Thu riêng chưa hết thì đơn trở lại đang mở, giữ nguyên lịch sử phần đã trả và không cho sửa hoặc thu lại. Khi mọi món tính tiền đã giao, không còn yêu cầu/món chờ xử lý và đã trả hết, xác nhận thu phần cuối đồng thời kết thúc lượt. Lượt rỗng hoặc toàn món hủy kết thúc không thu, không tạo doanh thu.

Quản lý cập nhật món, giá và tình trạng phục vụ; quản lý bàn/QR, tài khoản, phân quyền; tra cứu đơn và xem thống kê. Doanh thu lấy từ hóa đơn đã xác nhận thu theo thời điểm thu, kể cả khoản thu riêng của bàn còn mở; không lấy tổng tạm tính hoặc phần chưa thu. Số đơn hoàn tất chỉ tăng khi toàn bộ đơn đã thanh toán, phân biệt với số hóa đơn đã thu. Khoảng thời gian báo cáo dùng giờ Việt Nam.

### 2.5. Phạm vi và giới hạn

Bản đầu phục vụ khách tại bàn của một quán, với bốn vai trò khách hàng, pha chế, phục vụ và quản lý. Phạm vi gồm QR, thực đơn, đặt/gọi thêm/theo dõi/điều chỉnh món theo quyền, duyệt mở lượt, pha chế/giao, thu toàn bộ hoặc tách hóa đơn, quản trị và báo cáo. Mặc dù quán có thể bán mang đi trong hoạt động thực tế, phần mềm đề xuất không hỗ trợ mua mang đi, đặt từ xa, giao hàng, nhiều chi nhánh, quản lý kho, nhân sự hoặc khách hàng thân thiết.

Hệ thống không tích hợp cổng thanh toán, xác thực giao dịch ngân hàng, hóa đơn điện tử hoặc hoàn tiền sau thanh toán. Nhân viên trực tiếp xác minh đã nhận tiền; khách không có quyền xác nhận thu thay nhân viên. Bản đầu chưa hỗ trợ hoạt động offline. Các chi tiết chưa có căn cứ như cách cấp quyền tham gia lượt, TTL yêu cầu tạm và giới hạn dữ liệu cần nhóm thống nhất, không coi là yêu cầu đã chốt.

### 2.6. Môi trường hoạt động và ràng buộc

Website chạy trên trình duyệt điện thoại, máy tính bảng hoặc máy tính có Internet; khách không cần cài ứng dụng. Giao diện responsive dùng React/TypeScript, HTML/CSS, trao đổi qua API backend và không truy cập cơ sở dữ liệu trực tiếp. Dữ liệu chính thức lưu tập trung trong PostgreSQL; công nghệ backend được xác định theo giải pháp chung của nhóm. Prototype HTML/JavaScript chỉ minh họa yêu cầu, không thay cho triển khai công nghệ đã đề xuất.

Kết nối sử dụng HTTPS. Nhân viên đăng nhập bằng tài khoản được cấp và chỉ thao tác đúng vai trò; quản lý không mặc nhiên làm thay vai trò khác. Hệ thống kiểm tra quyền, lượt và trạng thái trước cập nhật, bảo vệ giá đã chốt, tránh mất món và trùng yêu cầu/giao dịch khi gửi lại hoặc xử lý đồng thời. Chỉ báo tiếp nhận chính thức sau commit; khi duyệt không xóa dữ liệu tạm trước lưu thành công. Nếu mất phản hồi chưa rõ kết quả, khách kiểm tra bằng cùng mã yêu cầu, không mặc định thành công hay chưa lưu. Mã nguồn quản lý bằng Git/GitHub; thiết kế, triển khai phù hợp nguồn lực nhóm và học phần.

<a id="muc-3"></a>
## 3. Tổng quan yêu cầu

<a id="stakeholders"></a>
### 3.1. Danh sách các stakeholder

| STT | Stakeholder | Mô tả vai trò và nhu cầu |
|---|---|---|
| 1 | Khách hàng tại bàn | Xem thực đơn qua QR, chọn và gửi món, gọi thêm, theo dõi tiến độ và tiền; sửa/hủy đúng quyền và trạng thái; yêu cầu thanh toán và nhận thông tin kết quả. Không thao tác xác nhận thu tiền trên POS. |
| 2 | Nhân viên pha chế | Chỉ tiếp nhận món đã lưu chính thức; xem bàn, món, số lượng, ghi chú; cập nhật bắt đầu/hoàn tất; báo món không thể phục vụ kèm lý do. |
| 3 | Nhân viên phục vụ | Kiểm tra khách thực, duyệt mở lượt; giao và xác nhận giao nước; hỗ trợ hủy theo cùng điều kiện; kiểm tra/chốt/tách hóa đơn, kiểm tra tiền thực nhận và xác nhận thu, kết thúc lượt. Công việc thu ngân nằm trong vai trò phục vụ, không tách thêm quyền nghiệp vụ. |
| 4 | Chủ quán / Quản lý | Quản lý thực đơn, giá, tình trạng phục vụ, danh mục bàn/QR, tài khoản và phân quyền; tra cứu đơn, xem doanh thu đã thu và số đơn hoàn tất. Không mặc nhiên thao tác thay phục vụ hoặc pha chế. |
| 5 | Nhóm phát triển / kiểm thử / vận hành | Sử dụng yêu cầu, sơ đồ và truy vết để phát triển, kiểm chứng tính nhất quán, bảo mật và vận hành. Là stakeholder kỹ thuật, không phải actor nghiệp vụ trong Use Case tổng thể. |

#### Vai trò và giới hạn truy cập

| Vai trò | Nhóm chức năng trực tiếp | Giới hạn |
|---|---|---|
| Khách hàng | UC-C01–C06; nhận kết quả của UC-B02, UC-S01, UC-S05 | QR xác định bàn, không tự cấp quyền xem/sửa đơn; quyền phải gắn đúng lượt/thao tác. |
| Nhân viên pha chế | UC-B01, UC-B02, UC-A01, UC-A02 | Không xác nhận giao nước hoặc thu tiền thay phục vụ. |
| Nhân viên phục vụ | UC-B03, UC-S01, UC-S03–S06, UC-A01, UC-A02 | Không quản trị giá, tài khoản hay xem báo cáo doanh thu. |
| Quản lý | UC-S02, UC-A01–A06 | Không kế thừa tự động quyền của các vai trò khác. |

Tên `WAITER`/`CASHIER` trong minh họa kiến trúc là cách đặt tên kỹ thuật chưa được dùng để tạo thêm vai trò trong báo cáo. Mọi thao tác được kiểm tra quyền ở phía máy chủ; tên enum/API cụ thể thuộc giai đoạn thiết kế.

### 3.2. Danh sách yêu cầu

<a id="functional"></a>
#### 3.2.1. Đặc tả yêu cầu chức năng

Các yêu cầu bao phủ CN-01–CN-15, giữ mã FR/CN gốc. Quyền, lượt và trạng thái được kiểm tra tại thời điểm cập nhật; các tiêu chí TC là căn cứ kiểm chứng, không phải kết quả đã đạt.

##### 3.2.1.1. Khách hàng / Đặt món

| User Story | Requirement | Details |
|---|---|---|
| Là **Khách hàng** (CN-01), tôi muốn quét mã QR tại bàn để xem thực đơn chính xác của bàn mình đang ngồi. | **FR-C01.1**: Hệ thống phải xác định và hiển thị đúng bàn từ QR hợp lệ; không tự chuyển khách sang bàn khác. | • **Chi tiết / điều kiện:** QR/bàn hợp lệ để xem thực đơn; không tự cấp quyền xem đơn.<br>• **Quy định:** QD-01, QD-03<br>• **Tiêu chí:** TC-01, TC-11 |
| Là **Khách hàng** (CN-01), tôi muốn quét mã QR tại bàn để xem thực đơn chính xác của bàn mình đang ngồi. | **FR-C01.2**: Hệ thống phải hiển thị thông tin thực đơn theo QD-03 và không cho đặt mới món hết hoặc ngừng bán. Cách trình bày món ngừng bán cần thống nhất tại Q-C04. | • **Chi tiết / điều kiện:** QR/bàn hợp lệ để xem thực đơn; không tự cấp quyền xem đơn.<br>• **Quy định:** QD-01, QD-03<br>• **Tiêu chí:** TC-01, TC-11 |
| Là **Khách hàng** (CN-01), tôi muốn quét mã QR tại bàn để xem thực đơn chính xác của bàn mình đang ngồi. | **FR-C01.3**: Với QR không hợp lệ hoặc bàn đã ngừng dùng, hệ thống phải thông báo không thể đặt và không tạo yêu cầu đặt món. | • **Chi tiết / điều kiện:** QR/bàn hợp lệ để xem thực đơn; không tự cấp quyền xem đơn.<br>• **Quy định:** QD-01, QD-03<br>• **Tiêu chí:** TC-01, TC-11 |
| Là **Khách hàng** (CN-01), tôi muốn quét mã QR tại bàn để xem thực đơn chính xác của bàn mình đang ngồi. | **FR-C01.4**: Biết QR hoặc thấy bàn đang ACTIVE không tự cấp quyền xem đơn/gọi thêm. Trang của lượt A không được truy cập đơn của lượt B tại cùng bàn; QR không cho phép tra cứu đơn lượt cũ. | • **Chi tiết / điều kiện:** QR/bàn hợp lệ để xem thực đơn; không tự cấp quyền xem đơn.<br>• **Quy định:** QD-01, QD-03<br>• **Tiêu chí:** TC-01, TC-11 |
| Là **Khách hàng** (CN-02), tôi muốn chọn món và gửi yêu cầu đặt món đầu tiên để nhân viên phục vụ tiếp nhận. | **FR-C02.1**: Khách phải có thể chọn món, nhập số lượng/ghi chú, xem và điều chỉnh giỏ trước khi gửi. Mỗi lượt gửi phải có ít nhất một món; số lượng phải là số nguyên dương. | • **Chi tiết / điều kiện:** Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý.<br>• **Quy định:** QD-01, QD-03, QD-04, QD-05, QD-12<br>• **Tiêu chí:** TC-02, TC-03, TC-04, TC-05, TC-17, TC-19 |
| Là **Khách hàng** (CN-02), tôi muốn chọn món và gửi yêu cầu đặt món đầu tiên để nhân viên phục vụ tiếp nhận. | **FR-C02.2**: Hệ thống phải kiểm tra thực đơn trước khi lưu tạm và kiểm tra lại trước khi duyệt/lưu chính thức. Nếu có món không hợp lệ, từ chối cả lượt gửi, nêu món/lý do; không tự nhận một phần danh sách. | • **Chi tiết / điều kiện:** Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý.<br>• **Quy định:** QD-01, QD-03, QD-04, QD-05, QD-12<br>• **Tiêu chí:** TC-02, TC-03, TC-04, TC-05, TC-17, TC-19 |
| Là **Khách hàng** (CN-02), tôi muốn chọn món và gửi yêu cầu đặt món đầu tiên để nhân viên phục vụ tiếp nhận. | **FR-C02.3**: Nếu giá đã đổi so với giá khách đang xem trước khi gửi, hệ thống phải yêu cầu khách xác nhận lại. Yêu cầu PENDING giữ giá khách đã xác nhận khi gửi; khi duyệt, đơn chính thức lưu giá đó, không tự thay bằng giá mới. | • **Chi tiết / điều kiện:** Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý.<br>• **Quy định:** QD-01, QD-03, QD-04, QD-05, QD-12<br>• **Tiêu chí:** TC-02, TC-03, TC-04, TC-05, TC-17, TC-19 |
| Là **Khách hàng** (CN-02), tôi muốn chọn món và gửi yêu cầu đặt món đầu tiên để nhân viên phục vụ tiếp nhận. | **FR-C02.4**: Khi lưu tạm thành công, hệ thống chỉ thông báo “chờ nhân viên xác nhận”, đồng thời thông báo cho phục vụ. Yêu cầu chưa duyệt không phải đơn chính thức và không được chuyển đến KDS. | • **Chi tiết / điều kiện:** Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý.<br>• **Quy định:** QD-01, QD-03, QD-04, QD-05, QD-12<br>• **Tiêu chí:** TC-02, TC-03, TC-04, TC-05, TC-17, TC-19 |
| Là **Khách hàng** (CN-02), tôi muốn chọn món và gửi yêu cầu đặt món đầu tiên để nhân viên phục vụ tiếp nhận. | **FR-C02.5**: Điểm phối hợp với CN-12: phục vụ kiểm tra khách thực và duyệt; chỉ sau khi lưu PostgreSQL thành công mới báo tiếp nhận chính thức và chuyển pha chế. Lưu thất bại không được báo duyệt thành công hoặc xóa dữ liệu tạm trước khi lưu thành công. | • **Chi tiết / điều kiện:** Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý.<br>• **Quy định:** QD-01, QD-03, QD-04, QD-05, QD-12<br>• **Tiêu chí:** TC-02, TC-03, TC-04, TC-05, TC-17, TC-19 |
| Là **Khách hàng** (CN-02), tôi muốn chọn món và gửi yêu cầu đặt món đầu tiên để nhân viên phục vụ tiếp nhận. | **FR-C02.6**: Gửi lại cùng yêu cầu chỉ được ghi nhận một lần. Các yêu cầu riêng của nhiều khách cùng bàn không được ghi đè nhau; việc duyệt phải bảo đảm mỗi bàn tối đa một lượt mở và một đơn của lượt đó. | • **Chi tiết / điều kiện:** Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý.<br>• **Quy định:** QD-01, QD-03, QD-04, QD-05, QD-12<br>• **Tiêu chí:** TC-02, TC-03, TC-04, TC-05, TC-17, TC-19 |
| Là **Khách hàng** (CN-02), tôi muốn chọn món và gửi yêu cầu đặt món đầu tiên để nhân viên phục vụ tiếp nhận. | **FR-C02.7**: Khi yêu cầu tạm hết hạn, bị hủy hoặc lỗi bộ đệm, hệ thống phải thông báo để khách kiểm tra/gửi lại; yêu cầu hết hạn không được chuyển pha chế. Thời hạn cụ thể chưa chốt, xem Q-C02. | • **Chi tiết / điều kiện:** Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý.<br>• **Quy định:** QD-01, QD-03, QD-04, QD-05, QD-12<br>• **Tiêu chí:** TC-02, TC-03, TC-04, TC-05, TC-17, TC-19 |
| Là **Khách hàng** (CN-02), tôi muốn chọn món và gửi yêu cầu đặt món đầu tiên để nhân viên phục vụ tiếp nhận. | **FR-C02.8**: Nếu mất kết nối và chưa rõ kết quả, hệ thống không được hiển thị thành công; phải cho khách kiểm tra lại bằng mã yêu cầu. Kiểm tra/gửi lại cùng yêu cầu không được tạo trùng. | • **Chi tiết / điều kiện:** Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý.<br>• **Quy định:** QD-01, QD-03, QD-04, QD-05, QD-12<br>• **Tiêu chí:** TC-02, TC-03, TC-04, TC-05, TC-17, TC-19 |
| Là **Khách hàng** (CN-03), tôi muốn gọi thêm món trong lượt phục vụ để tiếp tục dùng đồ uống mà không cần tạo lượt mới. | **FR-C03.1**: Trước khi nhận gọi thêm, hệ thống phải kiểm tra quyền khách, đúng lượt và trạng thái đơn. Không chấp nhận chỉ vì QR hợp lệ hoặc bàn ACTIVE; trang lượt cũ không được đặt vào lượt mới. Cơ chế cấp quyền tham gia chưa chốt, xem Q-C01. | • **Chi tiết / điều kiện:** Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý.<br>• **Quy định:** QD-01, QD-03, QD-04, QD-05, QD-10, QD-12<br>• **Tiêu chí:** TC-02, TC-03, TC-04, TC-05, TC-09, TC-11, TC-17 |
| Là **Khách hàng** (CN-03), tôi muốn gọi thêm món trong lượt phục vụ để tiếp tục dùng đồ uống mà không cần tạo lượt mới. | **FR-C03.2**: Danh sách bổ sung phải có ít nhất một món, số lượng nguyên dương; kiểm tra lại món và giá trước khi lưu. Món không hợp lệ làm từ chối cả lượt gửi; giá đổi phải được khách xác nhận lại. | • **Chi tiết / điều kiện:** Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý.<br>• **Quy định:** QD-01, QD-03, QD-04, QD-05, QD-10, QD-12<br>• **Tiêu chí:** TC-02, TC-03, TC-04, TC-05, TC-09, TC-11, TC-17 |
| Là **Khách hàng** (CN-03), tôi muốn gọi thêm món trong lượt phục vụ để tiếp tục dùng đồ uống mà không cần tạo lượt mới. | **FR-C03.3**: Yêu cầu gọi thêm hợp lệ được lưu trực tiếp vào đơn của lượt, không cần phục vụ duyệt lại. Chỉ sau commit PostgreSQL thành công mới báo tiếp nhận chính thức và chuyển pha chế. | • **Chi tiết / điều kiện:** Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý.<br>• **Quy định:** QD-01, QD-03, QD-04, QD-05, QD-10, QD-12<br>• **Tiêu chí:** TC-02, TC-03, TC-04, TC-05, TC-09, TC-11, TC-17 |
| Là **Khách hàng** (CN-03), tôi muốn gọi thêm món trong lượt phục vụ để tiếp tục dùng đồ uống mà không cần tạo lượt mới. | **FR-C03.4**: Món gọi thêm dùng giá hiện hành đã được khách xác nhận. Nếu khác giá của món cũ thì tách dòng; không cập nhật ngược đơn giá món đã ghi nhận. Các dòng gọi thêm phải được theo dõi tiến độ riêng. | • **Chi tiết / điều kiện:** Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý.<br>• **Quy định:** QD-01, QD-03, QD-04, QD-05, QD-10, QD-12<br>• **Tiêu chí:** TC-02, TC-03, TC-04, TC-05, TC-09, TC-11, TC-17 |
| Là **Khách hàng** (CN-03), tôi muốn gọi thêm món trong lượt phục vụ để tiếp tục dùng đồ uống mà không cần tạo lượt mới. | **FR-C03.5**: Các yêu cầu khác nhau được thêm vào cùng đơn mà không mất/ghi đè món. Gửi lại cùng yêu cầu không được thêm món lần thứ hai; mất kết nối chưa rõ kết quả được xử lý như FR-C02.8. | • **Chi tiết / điều kiện:** Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý.<br>• **Quy định:** QD-01, QD-03, QD-04, QD-05, QD-10, QD-12<br>• **Tiêu chí:** TC-02, TC-03, TC-04, TC-05, TC-09, TC-11, TC-17 |
| Là **Khách hàng** (CN-03), tôi muốn gọi thêm món trong lượt phục vụ để tiếp tục dùng đồ uống mà không cần tạo lượt mới. | **FR-C03.6**: Trong thời gian chốt thanh toán phải từ chối gọi thêm. Khi phục vụ mở lại đơn trước thu tiền hoặc thu riêng chưa hết khiến đơn trở lại đang mở, khách có quyền hợp lệ được gọi thêm; phần đã trả vẫn được giữ nguyên. | • **Chi tiết / điều kiện:** Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý.<br>• **Quy định:** QD-01, QD-03, QD-04, QD-05, QD-10, QD-12<br>• **Tiêu chí:** TC-02, TC-03, TC-04, TC-05, TC-09, TC-11, TC-17 |
| Là **Khách hàng** (CN-04), tôi muốn theo dõi tiến độ món và hóa đơn tạm tính để nắm rõ trạng thái đơn hàng. | **FR-C04.1**: Hệ thống chỉ trả thông tin đơn thuộc lượt khách được phép xem. Sau khi lượt A kết thúc và lượt B mở tại cùng bàn, trang lượt A không được hiển thị dữ liệu lượt B. Quyền xem lại lượt đã kết thúc cần thống nhất tại Q-C05. | • **Chi tiết / điều kiện:** Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý.<br>• **Quy định:** QD-01, QD-06, QD-08, QD-09, QD-10, QD-12<br>• **Tiêu chí:** TC-06, TC-08, TC-09, TC-11, TC-18 |
| Là **Khách hàng** (CN-04), tôi muốn theo dõi tiến độ món và hóa đơn tạm tính để nắm rõ trạng thái đơn hàng. | **FR-C04.2**: Yêu cầu PENDING phải được trình bày là chưa duyệt, không đồng nhất với món đã tiếp nhận. Tiến độ dòng món chính thức phải phản ánh CONFIRMED → PREPARING → READY → SERVED; khách không tự cập nhật tiến độ. | • **Chi tiết / điều kiện:** Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý.<br>• **Quy định:** QD-01, QD-06, QD-08, QD-09, QD-10, QD-12<br>• **Tiêu chí:** TC-06, TC-08, TC-09, TC-11, TC-18 |
| Là **Khách hàng** (CN-04), tôi muốn theo dõi tiến độ món và hóa đơn tạm tính để nắm rõ trạng thái đơn hàng. | **FR-C04.3**: Toàn bộ số lượng trong một dòng dùng chung tiến độ; các dòng gọi thêm được theo dõi riêng. PAID là tình trạng thanh toán, không thay cho tiến độ pha chế/giao. | • **Chi tiết / điều kiện:** Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý.<br>• **Quy định:** QD-01, QD-06, QD-08, QD-09, QD-10, QD-12<br>• **Tiêu chí:** TC-06, TC-08, TC-09, TC-11, TC-18 |
| Là **Khách hàng** (CN-04), tôi muốn theo dõi tiến độ món và hóa đơn tạm tính để nắm rõ trạng thái đơn hàng. | **FR-C04.4**: Khi pha chế báo không thể phục vụ, khách phải thấy lý do và tình trạng chờ xử lý, được hướng đến xác nhận hủy hoặc đặt món mới theo CN-05; hệ thống không tự thay món. Không tự đặt mã trạng thái kỹ thuật cho “chờ xử lý” khi nguồn chưa quy định. | • **Chi tiết / điều kiện:** Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý.<br>• **Quy định:** QD-01, QD-06, QD-08, QD-09, QD-10, QD-12<br>• **Tiêu chí:** TC-06, TC-08, TC-09, TC-11, TC-18 |
| Là **Khách hàng** (CN-04), tôi muốn theo dõi tiến độ món và hóa đơn tạm tính để nắm rõ trạng thái đơn hàng. | **FR-C04.5**: Hệ thống phải hiển thị tổng tạm tính bằng VND theo tổng số lượng × đơn giá đã chốt của các dòng chưa hủy, không giảm giá/phụ phí. Số còn phải trả bằng tổng tiền trừ khoản đã thu; tiền chưa chốt phải được ghi rõ là tạm tính. | • **Chi tiết / điều kiện:** Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý.<br>• **Quy định:** QD-01, QD-06, QD-08, QD-09, QD-10, QD-12<br>• **Tiêu chí:** TC-06, TC-08, TC-09, TC-11, TC-18 |
| Là **Khách hàng** (CN-04), tôi muốn theo dõi tiến độ món và hóa đơn tạm tính để nắm rõ trạng thái đơn hàng. | **FR-C04.6**: Sau hủy hợp lệ, món không còn tính tiền nhưng vẫn giữ dấu vết. Món đã trả và thông tin đã thu không được xóa khỏi lịch sử đơn khi thu riêng; không tính lại giá cũ theo giá thực đơn mới. | • **Chi tiết / điều kiện:** Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý.<br>• **Quy định:** QD-01, QD-06, QD-08, QD-09, QD-10, QD-12<br>• **Tiêu chí:** TC-06, TC-08, TC-09, TC-11, TC-18 |
| Là **Khách hàng** (CN-04), tôi muốn theo dõi tiến độ món và hóa đơn tạm tính để nắm rõ trạng thái đơn hàng. | **FR-C04.7**: Giao diện phải phản ánh tiến độ do pha chế/phục vụ cập nhật và trạng thái đơn đang chờ thanh toán để khách biết giới hạn thao tác. Không tự đặt cam kết thời gian cập nhật khi chưa có chỉ tiêu được thống nhất. | • **Chi tiết / điều kiện:** Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý.<br>• **Quy định:** QD-01, QD-06, QD-08, QD-09, QD-10, QD-12<br>• **Tiêu chí:** TC-06, TC-08, TC-09, TC-11, TC-18 |
| Là **Khách hàng** (CN-05), tôi muốn điều chỉnh hoặc hủy món hợp lệ khi chưa pha chế để cập nhật đúng mong muốn dùng món. | **FR-C05.1**: Khách được hủy yêu cầu tạm còn PENDING trước duyệt. Nếu đã được duyệt trước khi xử lý hủy, phải kiểm tra theo điều kiện món chính thức, không tiếp tục coi là yêu cầu tạm. Nguồn chưa cho phép sửa trực tiếp PENDING, xem Q-C03. | • **Chi tiết / điều kiện:** Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý.<br>• **Quy định:** QD-01, QD-05, QD-06, QD-07, QD-08, QD-09, QD-10, QD-12<br>• **Tiêu chí:** TC-07, TC-08, TC-09, TC-10, TC-17 |
| Là **Khách hàng** (CN-05), tôi muốn điều chỉnh hoặc hủy món hợp lệ khi chưa pha chế để cập nhật đúng mong muốn dùng món. | **FR-C05.2**: Với món chính thức, khách chỉ được sửa số lượng, ghi chú hoặc hủy khi món còn CONFIRMED và đơn đang mở, trừ trường hợp không thể phục vụ theo QD-08. Số lượng sau sửa phải là số nguyên dương; thao tác hủy được thể hiện riêng. | • **Chi tiết / điều kiện:** Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý.<br>• **Quy định:** QD-01, QD-05, QD-06, QD-07, QD-08, QD-09, QD-10, QD-12<br>• **Tiêu chí:** TC-07, TC-08, TC-09, TC-10, TC-17 |
| Là **Khách hàng** (CN-05), tôi muốn điều chỉnh hoặc hủy món hợp lệ khi chưa pha chế để cập nhật đúng mong muốn dùng món. | **FR-C05.3**: Sửa số lượng phải giữ giá đã chốt; nếu tăng số lượng phải kiểm tra món còn phục vụ. Giảm số lượng làm giảm đúng số tiền tương ứng; hủy hợp lệ loại tiền món khỏi tổng, không chuyển món hủy sang pha chế. | • **Chi tiết / điều kiện:** Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý.<br>• **Quy định:** QD-01, QD-05, QD-06, QD-07, QD-08, QD-09, QD-10, QD-12<br>• **Tiêu chí:** TC-07, TC-08, TC-09, TC-10, TC-17 |
| Là **Khách hàng** (CN-05), tôi muốn điều chỉnh hoặc hủy món hợp lệ khi chưa pha chế để cập nhật đúng mong muốn dùng món. | **FR-C05.4**: Nếu pha chế đã bắt đầu trước khi xử lý sửa/hủy thông thường, phải từ chối, không đổi số tiền. Kiểm tra đồng thời phải ngăn mất cập nhật hoặc đưa món đã hủy sang pha chế. | • **Chi tiết / điều kiện:** Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý.<br>• **Quy định:** QD-01, QD-05, QD-06, QD-07, QD-08, QD-09, QD-10, QD-12<br>• **Tiêu chí:** TC-07, TC-08, TC-09, TC-10, TC-17 |
| Là **Khách hàng** (CN-05), tôi muốn điều chỉnh hoặc hủy món hợp lệ khi chưa pha chế để cập nhật đúng mong muốn dùng món. | **FR-C05.5**: Khi pha chế báo món không thể phục vụ kèm lý do và chuyển chờ xử lý, khách được xác nhận hủy theo QD-08, kể cả món trước đó đã đang pha. Món hủy không tính tiền; còn món chờ xử lý thì đơn chưa được chốt thanh toán. | • **Chi tiết / điều kiện:** Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý.<br>• **Quy định:** QD-01, QD-05, QD-06, QD-07, QD-08, QD-09, QD-10, QD-12<br>• **Tiêu chí:** TC-07, TC-08, TC-09, TC-10, TC-17 |
| Là **Khách hàng** (CN-05), tôi muốn điều chỉnh hoặc hủy món hợp lệ khi chưa pha chế để cập nhật đúng mong muốn dùng món. | **FR-C05.6**: Đổi món phải thực hiện bằng hủy hợp lệ món cũ và gửi món mới theo CN-02/CN-03 phù hợp với tình trạng lượt; món mới dùng giá hiện hành và phải qua kiểm tra đặt món. Không tự thay món hoặc tự tạo yêu cầu pha chế mới khi khách chưa gửi hợp lệ. | • **Chi tiết / điều kiện:** Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý.<br>• **Quy định:** QD-01, QD-05, QD-06, QD-07, QD-08, QD-09, QD-10, QD-12<br>• **Tiêu chí:** TC-07, TC-08, TC-09, TC-10, TC-17 |
| Là **Khách hàng** (CN-05), tôi muốn điều chỉnh hoặc hủy món hợp lệ khi chưa pha chế để cập nhật đúng mong muốn dùng món. | **FR-C05.7**: Khi đơn chờ thanh toán, hệ thống phải khóa sửa/hủy. Khi đơn được mở lại chỉ phần chưa trả có thể thao tác nếu còn đáp ứng điều kiện trạng thái; phần đã trả không được sửa hoặc hủy để hoàn tiền. | • **Chi tiết / điều kiện:** Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý.<br>• **Quy định:** QD-01, QD-05, QD-06, QD-07, QD-08, QD-09, QD-10, QD-12<br>• **Tiêu chí:** TC-07, TC-08, TC-09, TC-10, TC-17 |
| Là **Khách hàng** (CN-05), tôi muốn điều chỉnh hoặc hủy món hợp lệ khi chưa pha chế để cập nhật đúng mong muốn dùng món. | **FR-C05.8**: Thay đổi món chính thức phải lưu người thực hiện, thời điểm và lý do, giữ dấu vết món hủy. Kết quả phải được cập nhật cho khách và phía pha chế liên quan sau lưu thành công. | • **Chi tiết / điều kiện:** Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý.<br>• **Quy định:** QD-01, QD-05, QD-06, QD-07, QD-08, QD-09, QD-10, QD-12<br>• **Tiêu chí:** TC-07, TC-08, TC-09, TC-10, TC-17 |
| Là **Khách hàng** (CN-05), tôi muốn điều chỉnh hoặc hủy món hợp lệ khi chưa pha chế để cập nhật đúng mong muốn dùng món. | **FR-C05.9**: Gửi lại cùng thao tác không được gây thay đổi lặp. Khi mất kết nối chưa rõ kết quả, không báo thành công; cho kiểm tra lại bằng mã yêu cầu theo QD-12. | • **Chi tiết / điều kiện:** Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý.<br>• **Quy định:** QD-01, QD-05, QD-06, QD-07, QD-08, QD-09, QD-10, QD-12<br>• **Tiêu chí:** TC-07, TC-08, TC-09, TC-10, TC-17 |

##### 3.2.1.2. Pha chế / Giao nước

| User Story | Requirement | Details |
|---|---|---|
| Là **Nhân viên pha chế** (CN-06), tôi muốn xem danh sách món đã duyệt và cập nhật tiến độ theo thứ tự chuẩn để thông báo cho phục vụ. | **CN-06**: Cho phép pha chế xem các dòng món đã được duyệt và lưu chính thức theo bàn, món, số lượng, ghi chú; đánh dấu bắt đầu và hoàn tất theo đúng thứ tự `CONFIRMED → PREPARING → READY`. Toàn bộ số lượng trên cùng dòng dùng chung tiến độ. | • **Chi tiết / điều kiện:** Đầu vào: Dòng món chính thức; thao tác bắt đầu/hoàn tất; phiên đăng nhập<br>Kết quả: Trạng thái mới được lưu; KDS, giao diện khách và hàng chờ giao phản ánh kết quả phù hợp<br>• **Quy định:** QD-02, QD-06, QD-07, QD-12<br>• **Tiêu chí:** TC-06, TC-07, TC-17 |
| Là **Nhân viên pha chế** (CN-07), tôi muốn báo món không thể phục vụ kèm lý do để khách hàng và phục vụ kịp thời xử lý. | **CN-07**: Cho phép pha chế báo một dòng món ở `CONFIRMED` hoặc `PREPARING` không thể phục vụ và bắt buộc ghi lý do. Hệ thống chuyển món sang Chờ xử lý, thông báo khách và ngăn chốt thanh toán cho đến khi xử lý xong; không tự thay món. | • **Chi tiết / điều kiện:** Đầu vào: Dòng món hợp lệ; lý do; phiên đăng nhập<br>Kết quả: Lý do và dấu vết thao tác được lưu; món Chờ xử lý; khách được thông báo<br>• **Quy định:** QD-02, QD-06, QD-08, QD-12<br>• **Tiêu chí:** TC-08, TC-17 |
| Là **Nhân viên phục vụ** (CN-08), tôi muốn xem danh sách món pha xong (READY) và xác nhận đã giao để hoàn tất phục vụ món. | **CN-08**: Cho phép phục vụ xem các dòng món `READY` kèm số bàn và xác nhận sau khi giao thực tế. Chỉ chuyển `READY → SERVED`; dòng đã giao không còn trong hàng chờ và không thể xác nhận lần hai. | • **Chi tiết / điều kiện:** Đầu vào: Dòng món `READY`; thao tác xác nhận; phiên đăng nhập<br>Kết quả: Trạng thái `SERVED` được lưu; hàng chờ và tiến độ khách được cập nhật<br>• **Quy định:** QD-02, QD-06, QD-12<br>• **Tiêu chí:** TC-06, TC-17 |

##### 3.2.1.3. Phục vụ / Bàn / Thanh toán

| User Story | Requirement | Details |
|---|---|---|
| Là **Nhân viên phục vụ** (CN-12), tôi muốn duyệt yêu cầu đặt món đầu tiên để kích hoạt lượt phục vụ và đẩy đơn sang quầy pha chế. | **FR-S01**: **FR-S01: Duyệt yêu cầu đặt món đầu tiên và khởi tạo lượt phục vụ bàn**<br>*(Ánh xạ: CN-12)* | • **Chi tiết / điều kiện:** Mỗi bàn tối đa một lượt mở. Yêu cầu đầu lưu tạm PENDING, TTL chưa chốt; phục vụ xác minh khách thực và kiểm tra lại quyền, lượt, trạng thái, món khi duyệt. Giữ giá khách đã xác nhận; chỉ phát KDS sau commit. Duyệt đồng thời chỉ tạo một lượt/đơn; yêu cầu hết hạn không vào KDS. Lỗi lưu không xóa tạm trước commit; mất phản hồi kiểm tra cùng mã. Có món không khả dụng thì từ chối cả lượt gửi.<br>• **Quy định:** QD-01, QD-04, QD-12<br>• **Tiêu chí:** TC-02, TC-19 |
| Là **Quản lý** (CN-12), tôi muốn quản lý danh mục bàn và cấp phát mã QR bàn để bố trí chỗ ngồi và phục vụ khách. | **FR-S02**: **FR-S02: Quản lý danh mục bàn và cấp phát mã QR bàn**<br>*(Ánh xạ: CN-12)* | • **Chi tiết / điều kiện:** Thêm/cập nhật tên bàn, khu vực và QR nhận diện đúng bàn; tên không trùng trong cùng khu vực. Không ngừng sử dụng bàn còn lượt mở. QR sai/bàn ngừng dùng phải báo không thể đặt, không tự chuyển bàn. Quản lý không được coi thao tác quản lý danh mục là quyền chuyển lượt khách sang bàn khác.<br>• **Quy định:** QD-01, QD-02<br>• **Tiêu chí:** TC-01, TC-14 |
| Là **Nhân viên phục vụ** (CN-09), tôi muốn kiểm tra và khóa chốt hóa đơn để chuyển đơn sang trạng thái chờ thanh toán. | **FR-S03**: **FR-S03: Kiểm tra đơn hàng và khóa chốt hóa đơn thanh toán**<br>*(Ánh xạ: CN-09)* | • **Chi tiết / điều kiện:** Chốt toàn bộ phần chưa trả chỉ khi mọi món được chọn đã SERVED, không có món Chờ xử lý và số tiền cần thu > 0. Tổng tiền = tổng số lượng × giá đã chốt của món chưa hủy, trừ khoản đã thu để ra số còn phải trả; VND, không giảm giá/phụ phí. Lưu hóa đơn Chờ thu, đưa đơn Chờ thanh toán, khóa gọi thêm/sửa/hủy; chưa xác nhận đã thu.<br>• **Quy định:** QD-08–QD-10<br>• **Tiêu chí:** TC-08, TC-09 |
| Là **Nhân viên phục vụ** (CN-09), tôi muốn tách hóa đơn theo món và số lượng để phục vụ nhu cầu trả tiền riêng của khách. | **FR-S04**: **FR-S04: Tách hóa đơn (Split Bill) theo món và số lượng**<br>*(Ánh xạ: CN-09)* | • **Chi tiết / điều kiện:** Cho chọn phần món/số lượng đã SERVED khi đơn còn mở hoặc đang chờ thanh toán; món khác chưa pha xong không cản trở trả riêng, nhưng món Chờ xử lý vẫn ngăn chốt. Số lượng chọn nguyên dương, không vượt phần chưa trả/chưa phân bổ; một đơn vị món không thuộc hai hóa đơn chờ/đã thu. Giữ giá đã chốt và lịch sử số lượng gốc. Tạo/chốt hóa đơn riêng Chờ thu, đơn Chờ thanh toán, khóa gọi thêm/sửa/hủy. Chưa thu thì chưa giảm số còn phải trả; chỉ sau thu thành công mới cập nhật phần đã trả.<br>• **Quy định:** QD-09, QD-10, QD-12<br>• **Tiêu chí:** TC-17, TC-18 |
| Là **Nhân viên phục vụ** (CN-09, CN-12), tôi muốn xác nhận thu tiền thực tế để hoàn tất giao dịch và kết thúc lượt phục vụ bàn. | **FR-S05**: **FR-S05: Xác nhận thu tiền giao dịch và kết thúc lượt phục vụ bàn**<br>*(Ánh xạ: CN-09, CN-12)* | • **Chi tiết / điều kiện:** Phục vụ kiểm tra tiền mặt/chuyển khoản thực tế rồi xác nhận hóa đơn Chờ thu; VietQR chỉ hỗ trợ thông tin chuyển khoản. Lưu một lần hóa đơn, tiền, phương thức, người thu, thời điểm thực thu. Thu riêng chưa hết: đơn Đang mở, bàn Đang phục vụ, giữ phần đã trả không sửa/thu lại. Chỉ đóng khi mọi món chưa hủy SERVED/trả hết, không còn yêu cầu/món Chờ xử lý: đơn Đã thanh toán, kết thúc lượt, bàn Trống, vô hiệu quyền lượt cũ. Lượt rỗng/toàn món hủy kết thúc không thu, đơn nếu có Đã hủy. Gửi lặp không tạo khoản thu thứ hai; mất phản hồi kiểm tra cùng mã, không khẳng định chưa lưu.<br>• **Quy định:** QD-10–QD-12<br>• **Tiêu chí:** TC-10–TC-12, TC-17, TC-18 |
| Là **Nhân viên phục vụ** (CN-09), tôi muốn hủy hóa đơn chờ thanh toán để mở lại quyền gọi thêm món cho khách khi cần. | **FR-S06**: **FR-S06: Hủy hóa đơn chờ thanh toán và mở lại đơn hàng**<br>*(Ánh xạ: CN-09)* | • **Chi tiết / điều kiện:** Chỉ hủy hóa đơn Chờ thu trước khi có khoản thu thành công; kiểm tra lại quyền và trạng thái tại thời điểm cập nhật. Hủy hóa đơn chờ, giải phóng phân bổ chưa thu, đưa đơn Chờ thanh toán trở lại Đang mở. Khôi phục thao tác phần chưa trả cho khách còn quyền với lượt, không cấp quyền chỉ qua QR. Lần chốt sau giữ giá đã ghi nhận và các khoản đã thu; không sửa/hủy/hoàn tiền phần đã trả.<br>• **Quy định:** QD-10<br>• **Tiêu chí:** TC-09 |

##### 3.2.1.4. Quản trị / Báo cáo

| User Story | Requirement | Details |
|---|---|---|
| Là **Nhân viên / Quản lý** (CN-10), tôi muốn đăng nhập và đăng xuất an toàn để sử dụng đúng chức năng theo vai trò được phân quyền. | **FR-A01**: Hệ thống cho phép nhân viên pha chế, nhân viên phục vụ và quản lý gửi tên đăng nhập, mật khẩu để xác thực | • **Chi tiết / điều kiện:** Đầu vào: Tên đăng nhập, mật khẩu<br>Kết quả: Phiên hợp lệ và giao diện đúng vai trò hoặc thông báo từ chối<br>• **Quy định:** QD-02<br>• **Tiêu chí:** TC-13 |
| Là **Nhân viên / Quản lý** (CN-10), tôi muốn đăng nhập và đăng xuất an toàn để sử dụng đúng chức năng theo vai trò được phân quyền. | **FR-A02**: Từ chối đăng nhập khi sai thông tin, tài khoản bị khóa hoặc không còn hiệu lực | • **Chi tiết / điều kiện:** Đầu vào: Thông tin xác thực<br>Kết quả: Không tạo phiên; thông báo chung, không tiết lộ trạng thái nhạy cảm quá mức<br>• **Quy định:** QD-02<br>• **Tiêu chí:** TC-13 |
| Là **Nhân viên / Quản lý** (CN-10), tôi muốn đăng nhập và đăng xuất an toàn để sử dụng đúng chức năng theo vai trò được phân quyền. | **FR-A03**: Khi đăng nhập thành công, hệ thống gắn vai trò và định danh tài khoản vào phiên để kiểm tra quyền ở các yêu cầu tiếp theo | • **Chi tiết / điều kiện:** Đầu vào: Tài khoản hợp lệ<br>Kết quả: Phiên xác thực gắn một vai trò<br>• **Quy định:** QD-02<br>• **Tiêu chí:** TC-13 |
| Là **Nhân viên / Quản lý** (CN-10), tôi muốn đăng nhập và đăng xuất an toàn để sử dụng đúng chức năng theo vai trò được phân quyền. | **FR-A04**: Người dùng có thể đăng xuất; phiên hiện tại bị vô hiệu hóa và không thể tiếp tục dùng để gọi chức năng được bảo vệ | • **Chi tiết / điều kiện:** Đầu vào: Phiên đang đăng nhập<br>Kết quả: Phiên bị kết thúc; chuyển về màn hình đăng nhập<br>• **Quy định:** QD-02<br>• **Tiêu chí:** TC-13 |
| Là **Quản lý** (CN-11), tôi muốn quản lý thực đơn và giá bán để duy trì danh mục đồ uống và cập nhật tình trạng món kịp thời. | **FR-A05**: Quản lý xem danh sách món gồm tên, nhóm, mô tả, giá VND và tình trạng phục vụ | • **Chi tiết / điều kiện:** Đầu vào: Yêu cầu mở danh sách / bộ lọc<br>Kết quả: Danh sách món hiện có<br>• **Quy định:** QD-02, QD-03<br>• **Tiêu chí:** TC-14 |
| Là **Quản lý** (CN-11), tôi muốn quản lý thực đơn và giá bán để duy trì danh mục đồ uống và cập nhật tình trạng món kịp thời. | **FR-A06**: Quản lý tạo món mới với tên, nhóm, mô tả, giá nguyên dương và trạng thái phục vụ | • **Chi tiết / điều kiện:** Đầu vào: Thông tin món mới<br>Kết quả: Món được lưu và hiển thị trong danh sách<br>• **Quy định:** QD-02, QD-03<br>• **Tiêu chí:** TC-14 |
| Là **Quản lý** (CN-11), tôi muốn quản lý thực đơn và giá bán để duy trì danh mục đồ uống và cập nhật tình trạng món kịp thời. | **FR-A07**: Quản lý cập nhật thông tin món và giá; hệ thống lưu lịch sử đơn giá đã chốt trong các dòng đơn cũ | • **Chi tiết / điều kiện:** Đầu vào: Mã món, trường cần sửa<br>Kết quả: Món cập nhật; đơn cũ giữ nguyên giá snapshot<br>• **Quy định:** QD-03, QD-05<br>• **Tiêu chí:** TC-04, TC-14 |
| Là **Quản lý** (CN-11), tôi muốn quản lý thực đơn và giá bán để duy trì danh mục đồ uống và cập nhật tình trạng món kịp thời. | **FR-A08**: Quản lý chuyển tình trạng món giữa đang phục vụ, tạm hết hoặc ngừng bán; món hết/ngừng bán không được đặt mới | • **Chi tiết / điều kiện:** Đầu vào: Mã món, trạng thái mới<br>Kết quả: Trạng thái được cập nhật; khách không thể đặt món không khả dụng<br>• **Quy định:** QD-03, QD-04<br>• **Tiêu chí:** TC-03, TC-14 |
| Là **Quản lý** (CN-11), tôi muốn quản lý thực đơn và giá bán để duy trì danh mục đồ uống và cập nhật tình trạng món kịp thời. | **FR-A09**: Không xóa vật lý món đã phát sinh giao dịch; món không còn kinh doanh được ngừng bán/ẩn khỏi thực đơn đặt mới | • **Chi tiết / điều kiện:** Đầu vào: Yêu cầu ngừng món<br>Kết quả: Lịch sử đơn vẫn giữ tham chiếu và thông tin món<br>• **Quy định:** QD-03<br>• **Tiêu chí:** TC-14 |
| Là **Quản lý** (CN-13), tôi muốn quản lý tài khoản và phân quyền để kiểm soát chặt chẽ quyền truy cập của nhân viên. | **FR-A10**: Quản lý tạo tài khoản nhân viên với tên đăng nhập duy nhất và một vai trò hợp lệ | • **Chi tiết / điều kiện:** Đầu vào: Tên đăng nhập, thông tin tài khoản, vai trò<br>Kết quả: Tài khoản mới được lưu<br>• **Quy định:** QD-02<br>• **Tiêu chí:** TC-14 |
| Là **Quản lý** (CN-13), tôi muốn quản lý tài khoản và phân quyền để kiểm soát chặt chẽ quyền truy cập của nhân viên. | **FR-A11**: Quản lý thay đổi vai trò hoặc khóa tài khoản không còn sử dụng | • **Chi tiết / điều kiện:** Đầu vào: Tài khoản đích, vai trò/trạng thái mới<br>Kết quả: Quyền được cập nhật; phiên cũ bị chấm dứt khi khóa<br>• **Quy định:** QD-02<br>• **Tiêu chí:** TC-13, TC-14 |
| Là **Quản lý** (CN-13), tôi muốn quản lý tài khoản và phân quyền để kiểm soát chặt chẽ quyền truy cập của nhân viên. | **FR-A12**: Hệ thống từ chối tên đăng nhập trùng và vai trò không thuộc danh sách cho phép | • **Chi tiết / điều kiện:** Đầu vào: Dữ liệu tài khoản<br>Kết quả: Không tạo/cập nhật dữ liệu không hợp lệ<br>• **Quy định:** QD-02<br>• **Tiêu chí:** TC-14 |
| Là **Quản lý** (CN-14), tôi muốn tra cứu lịch sử đơn hàng để nắm bắt chi tiết các giao dịch và món đã phục vụ. | **FR-A13**: Quản lý tra cứu đơn theo mã đơn, bàn, trạng thái và khoảng ngày tạo | • **Chi tiết / điều kiện:** Đầu vào: Một hoặc nhiều điều kiện lọc<br>Kết quả: Danh sách đơn khớp điều kiện; hỗ trợ mở chi tiết<br>• **Quy định:** QD-02, QD-11<br>• **Tiêu chí:** TC-15 |
| Là **Quản lý** (CN-14), tôi muốn tra cứu lịch sử đơn hàng để nắm bắt chi tiết các giao dịch và món đã phục vụ. | **FR-A14**: Chi tiết đơn hiển thị mã đơn, bàn/lượt, thời điểm tạo, dòng món, số lượng, đơn giá đã chốt, trạng thái món và thông tin thanh toán liên quan | • **Chi tiết / điều kiện:** Đầu vào: Đơn được chọn<br>Kết quả: Chi tiết lịch sử; không sửa giao dịch từ màn tra cứu<br>• **Quy định:** QD-05, QD-09, QD-10<br>• **Tiêu chí:** TC-15 |
| Là **Quản lý** (CN-15), tôi muốn xem thống kê doanh thu theo khoảng ngày để theo dõi hiệu quả kinh doanh của quán. | **FR-A15**: Quản lý chọn khoảng ngày bắt đầu và kết thúc để xem báo cáo theo giờ Việt Nam, bao gồm trọn ngày đầu và ngày cuối | • **Chi tiết / điều kiện:** Đầu vào: Ngày bắt đầu, ngày kết thúc<br>Kết quả: Báo cáo theo khoảng đã chọn hoặc lỗi nếu khoảng ngày đảo ngược<br>• **Quy định:** QD-11<br>• **Tiêu chí:** TC-16 |
| Là **Quản lý** (CN-15), tôi muốn xem thống kê doanh thu theo khoảng ngày để theo dõi hiệu quả kinh doanh của quán. | **FR-A16**: Doanh thu được tính bằng tổng các khoản thanh toán đã xác nhận thu trong khoảng, theo thời điểm thu; không tính phần chưa thu hoặc tổng tạm tính | • **Chi tiết / điều kiện:** Đầu vào: Khoảng thời gian<br>Kết quả: Tổng doanh thu VND<br>• **Quy định:** QD-09, QD-11<br>• **Tiêu chí:** TC-15, TC-16 |
| Là **Quản lý** (CN-15), tôi muốn xem thống kê doanh thu theo khoảng ngày để theo dõi hiệu quả kinh doanh của quán. | **FR-A17**: Báo cáo hiển thị số đơn đã thanh toán hoàn tất; mỗi đơn chỉ được đếm một lần theo thời điểm hoàn tất, phân biệt với số hóa đơn/đợt thu | • **Chi tiết / điều kiện:** Đầu vào: Khoảng thời gian<br>Kết quả: Số đơn hoàn tất và chỉ tiêu phân biệt nếu hiển thị<br>• **Quy định:** QD-11<br>• **Tiêu chí:** TC-16 |
| Là **Quản lý** (CN-15), tôi muốn xem thống kê doanh thu theo khoảng ngày để theo dõi hiệu quả kinh doanh của quán. | **FR-A18**: Khi không có khoản thu trong khoảng thời gian hợp lệ, doanh thu và số đơn hoàn tất hiển thị bằng 0 | • **Chi tiết / điều kiện:** Đầu vào: Khoảng thời gian không có giao dịch<br>Kết quả: Báo cáo rỗng với giá trị 0, không phải lỗi<br>• **Quy định:** QD-11<br>• **Tiêu chí:** TC-16 |
| Là **Hệ thống**, tôi muốn kiểm tra phiên và phân quyền ở backend để bảo vệ toàn diện các chức năng quản trị khỏi truy cập trái phép. | **FR-A19**: Mọi chức năng quản trị kiểm tra vai trò và trạng thái phiên ở backend; truy cập trực tiếp URL/API không vượt qua được phân quyền | • **Chi tiết / điều kiện:** Đầu vào: Phiên và yêu cầu chức năng<br>Kết quả: Cho phép đúng vai trò hoặc trả lỗi không có quyền<br>• **Quy định:** QD-02<br>• **Tiêu chí:** TC-13, TC-17 |

##### Quy tắc chung của luồng phục vụ và thanh toán

- PENDING là yêu cầu chưa duyệt, không hiển thị như món đã tiếp nhận trên KDS. Chỉ chuyển pha chế sau commit thành công; khi duyệt không xóa dữ liệu tạm trước lưu thành công.
- Dòng món đi theo CONFIRMED → PREPARING → READY → SERVED, không bỏ bước/quay ngược; toàn bộ số lượng trong dòng dùng chung tiến độ. PAID không thay cho tiến độ món.
- Giá là số nguyên dương VND. Giá đã chốt không đổi theo giá thực đơn mới; món hủy không tính tiền nhưng giữ dấu vết; phần đã trả không bị xóa, sửa hoặc thu lại.
- Khi tách hóa đơn, chọn món/số lượng đã SERVED và chưa bị phân bổ vào hóa đơn chờ/đã thu. Tạo hóa đơn riêng không làm giảm lịch sử số lượng của dòng món gốc; số còn phải trả chỉ giảm khi đã xác nhận thu.
- Mỗi hóa đơn, toàn bộ hoặc riêng, phải được chốt hợp lệ trước khi thu. Không còn món Chờ xử lý, phần món chọn đã giao và có số tiền cần thu. Trong thời gian chốt, đơn Chờ thanh toán và khóa gọi thêm/sửa/hủy.
- Trước thu tiền, phục vụ có thể hủy hóa đơn chờ và mở lại phần chưa trả. Thu riêng chưa hết thì đơn trở lại Đang mở; chỉ khách còn quyền với lượt được tiếp tục thao tác.
- Thu phần cuối chỉ kết thúc lượt khi mọi món chưa hủy đã giao/trả hết và không còn yêu cầu/món Chờ xử lý. Lượt rỗng/toàn món hủy kết thúc không thu. Không hoàn tiền tự động.
- Cập nhật đồng thời hoặc gửi lặp không làm mất món hay tạo khoản thu thứ hai. Mất phản hồi là chưa rõ kết quả; kiểm tra cùng mã, không khẳng định đã thành công hoặc chưa lưu.
- Tra cứu đơn theo ngày tạo; doanh thu theo thời điểm thực thu; số đơn hoàn tất theo thời điểm trả đủ, không đếm hóa đơn con thành đơn mới.

<a id="non-functional"></a>
#### 3.2.2. Đặc tả yêu cầu phi chức năng

Giữ mã NFR theo miền để truy vết. Các chỉ tiêu định lượng và lựa chọn kỹ thuật chưa được xác nhận được ghi rõ là đề xuất, không áp dụng thành cam kết chung.

##### 3.2.2.1. Khách hàng / Đặt món

| User Story / Mục tiêu chất lượng | Requirement | Details |
|---|---|---|
| Là **Hệ thống / Stakeholder**, cần bảo đảm tiêu chuẩn **Cách ly quyền theo lượt** để hệ thống vận hành an toàn, ổn định và tiện dụng. | **NFR-C01**: **Cách ly quyền theo lượt:** dữ liệu đơn và thao tác gọi thêm/sửa/hủy phải được kiểm tra quyền với đúng lượt tại phía xử lý, không chỉ ẩn nút giao diện. Biết QR, mã bàn hoặc trạng thái ACTIVE không tự cấp quyền. Trang lượt cũ không được đọc hoặc thay đổi đơn lượt mới. | • **Kiểm chứng:** Tạo lượt A rồi kết thúc, mở lượt B cùng bàn; dùng trang/thông tin quyền cũ và gọi trực tiếp yêu cầu xem/gọi thêm/sửa/hủy vào B. Kiểm tra bị từ chối, không trả dữ liệu đơn B hoặc làm thay đổi B. Kiểm tra truy cập chỉ bằng QR không tự cấp quyền.<br>• **Căn cứ:** Có nguồn: QD-01, QD-12; TC-11. Cách cấp quyền và phạm vi quyền dòng món còn mở tại Q-C01.<br>• **Trạng thái:** Theo QD/phạm vi; chi tiết mở giữ riêng |
| Là **Hệ thống / Stakeholder**, cần bảo đảm tiêu chuẩn **Bảo vệ kết nối** để hệ thống vận hành an toàn, ổn định và tiện dụng. | **NFR-C02**: **Bảo vệ kết nối:** giao tiếp giữa trình duyệt khách và hệ thống phải dùng HTTPS; không truyền dữ liệu đơn hoặc thông tin quyền qua kết nối HTTP không mã hóa. | • **Kiểm chứng:** Kiểm tra URL/kết nối và các yêu cầu mạng của trang thực đơn, đặt món, xem đơn, sửa/hủy trên môi trường triển khai; xác nhận sử dụng HTTPS, không tải dữ liệu nghiệp vụ qua HTTP.<br>• **Căn cứ:** Có nguồn: Mục 2.4 — môi trường và ràng buộc.<br>• **Trạng thái:** Theo QD/phạm vi; chi tiết mở giữ riêng |
| Là **Hệ thống / Stakeholder**, cần bảo đảm tiêu chuẩn **Chính xác tiền và giá** để hệ thống vận hành an toàn, ổn định và tiện dụng. | **NFR-C03**: **Chính xác tiền và giá:** giá đã chốt không bị thay đổi theo thực đơn mới; tổng tiền bằng tổng số lượng × đơn giá đã chốt của dòng chưa hủy, tính bằng VND, không giảm giá/phụ phí. Món gọi thêm khác giá cũ không làm mất dấu đơn giá riêng; khoản đã thu và số còn phải trả phải nhất quán. | • **Kiểm chứng:** Đối chiếu 2 món giá 30.000 đồng và 1 món gọi thêm giá 35.000 đồng cho tổng 95.000 đồng; sửa số lượng vẫn giữ đơn giá cũ. Hủy hợp lệ thì loại đúng tiền; thanh toán riêng giữ phần đã trả và tính đúng số còn nợ.<br>• **Căn cứ:** Có nguồn: QD-05, QD-09, QD-10; TC-04, TC-07, TC-09, TC-18 (phần hiển thị/giới hạn thao tác).<br>• **Trạng thái:** Theo QD/phạm vi; chi tiết mở giữ riêng |
| Là **Hệ thống / Stakeholder**, cần bảo đảm tiêu chuẩn **Không tạo trùng khi gửi lại (idempotency)** để hệ thống vận hành an toàn, ổn định và tiện dụng. | **NFR-C04**: **Không tạo trùng khi gửi lại (idempotency):** xử lý lại cùng mã yêu cầu không được tạo thêm yêu cầu tạm, dòng món hoặc lặp thay đổi sửa/hủy. Hai yêu cầu độc lập phải được phân biệt, không bị gộp nhầm thành yêu cầu lặp. | • **Kiểm chứng:** Gửi cùng yêu cầu nhiều lần, gồm trường hợp mất phản hồi rồi gửi lại; kiểm tra chỉ có một kết quả nghiệp vụ. Gửi hai yêu cầu độc lập cùng bàn và xác nhận cả hai được giữ đúng, không bị loại nhầm.<br>• **Căn cứ:** Có nguồn: QD-04, QD-12; TC-05, TC-17. Cách kiểm tra mã sau hết hạn cần thống nhất tại Q-C02.<br>• **Trạng thái:** Theo QD/phạm vi; chi tiết mở giữ riêng |
| Là **Hệ thống / Stakeholder**, cần bảo đảm tiêu chuẩn **Nhất quán khi cập nhật đồng thời** để hệ thống vận hành an toàn, ổn định và tiện dụng. | **NFR-C05**: **Nhất quán khi cập nhật đồng thời:** kiểm tra quyền, lượt, trạng thái món và đơn tại thời điểm thay đổi; không mất/ghi đè món hoặc chấp nhận thao tác dựa trên dữ liệu cũ. Không đưa món đã hủy sang pha chế hoặc sửa phần đã trả. | • **Kiểm chứng:** Cho hai khách gọi món đồng thời; cho sửa/hủy cạnh tranh với bắt đầu pha chế; cho gọi thêm cạnh tranh với chốt thanh toán. Kiểm tra chỉ thao tác còn hợp lệ được lưu, số tiền và tiến độ nhất quán. Đối chiếu kết quả duyệt đồng thời với TV3, không tạo hai lượt mở.<br>• **Căn cứ:** Có nguồn: QD-01, QD-04, QD-07, QD-10, QD-12; TC-05, TC-07, TC-09, TC-17, TC-19 (điểm phối hợp TV3).<br>• **Trạng thái:** Theo QD/phạm vi; chi tiết mở giữ riêng |
| Là **Hệ thống / Stakeholder**, cần bảo đảm tiêu chuẩn **Toàn vẹn kết quả lưu** để hệ thống vận hành an toàn, ổn định và tiện dụng. | **NFR-C06**: **Toàn vẹn kết quả lưu:** phân biệt lưu tạm PENDING với tiếp nhận chính thức. Chỉ xác nhận tiếp nhận chính thức và chuyển pha chế sau commit PostgreSQL thành công; khi duyệt, không xóa dữ liệu tạm trước khi lưu thành công. | • **Kiểm chứng:** Phối hợp TV3/TV2 tạo lỗi lưu khi duyệt và khi gọi thêm; kiểm tra khách không nhận thông báo thành công chính thức, KDS không nhận món chưa commit. Kiểm tra dữ liệu tạm không bị xóa trước lưu thành công và gửi lại không tạo trùng.<br>• **Căn cứ:** Có nguồn: QD-04, QD-12; TC-02, TC-19. Lưu ý: PENDING chỉ được xác nhận là đã lưu tạm chờ duyệt.<br>• **Trạng thái:** Theo QD/phạm vi; chi tiết mở giữ riêng |
| Là **Hệ thống / Stakeholder**, cần bảo đảm tiêu chuẩn **Khả năng truy vết** để hệ thống vận hành an toàn, ổn định và tiện dụng. | **NFR-C07**: **Khả năng truy vết:** thay đổi món chính thức phải giữ người thực hiện, thời điểm, lý do; món hủy và món đã trả vẫn có dấu vết trong lịch sử đơn, không bị xóa chỉ để tính lại tổng tiền. | • **Kiểm chứng:** Sửa số lượng/ghi chú và hủy món hợp lệ; kiểm tra dấu vết đủ thông tin và tổng tiền đúng. Thu riêng rồi xem lại đơn, đối chiếu món đã trả vẫn còn. Không yêu cầu triển khai thêm màn hình audit cho khách nếu nguồn không quy định.<br>• **Căn cứ:** Có nguồn: QD-07, QD-09, QD-10; TC-07, TC-18. Định danh khách và nguồn lý do cần chốt tại Q-C06.<br>• **Trạng thái:** Theo QD/phạm vi; chi tiết mở giữ riêng |
| Là **Hệ thống / Stakeholder**, cần bảo đảm tiêu chuẩn **Phục hồi khi chưa rõ kết quả** để hệ thống vận hành an toàn, ổn định và tiện dụng. | **NFR-C08**: **Phục hồi khi chưa rõ kết quả:** khi mất kết nối trước nhận kết quả, không hiển thị thao tác thành công; cho khách kiểm tra bằng mã yêu cầu. PENDING hết hạn/hủy/lỗi bộ đệm phải được thông báo để kiểm tra hoặc gửi lại. Không cam kết đặt món offline hoặc tự đồng bộ đơn offline. | • **Kiểm chứng:** Ngắt kết nối trước và sau thời điểm lưu, khôi phục kết nối rồi kiểm tra/gửi lại cùng mã. Xác nhận không báo thành công sai, không trùng dữ liệu. Tạo PENDING hết hạn/lỗi bộ đệm và đối chiếu thông báo; thời hạn cụ thể TBD.<br>• **Căn cứ:** Có nguồn: Mục 2.3, QD-12; TC-17, TC-19. Chi tiết tra cứu sau hết hạn tại Q-C02.<br>• **Trạng thái:** Theo QD/phạm vi; chi tiết mở giữ riêng |
| Là **Hệ thống / Stakeholder**, cần bảo đảm tiêu chuẩn **Tương thích trình duyệt và responsive** để hệ thống vận hành an toàn, ổn định và tiện dụng. | **NFR-C09**: **Tương thích trình duyệt và responsive:** khách sử dụng website có Internet trên điện thoại, máy tính bảng hoặc máy tính mà không phải cài ứng dụng riêng. Giao diện phải thích ứng với kích thước màn hình để thực hiện chọn món, kiểm tra giỏ, gửi yêu cầu, xem tiến độ và sửa/hủy. | • **Kiểm chứng:** Kiểm tra các thao tác trên viewport điện thoại, tablet, desktop và thiết bị thực khi có; đối chiếu nội dung/nút thao tác không bị che hoặc mất do bố cục. Ghi lại thiết bị, độ phân giải, trình duyệt/phiên bản đã thử; ma trận hỗ trợ chính thức còn TBD.<br>• **Căn cứ:** Có nguồn: Mục 2.4. Cách kiểm tra bố cục là đề xuất kiểm chứng; chưa chốt danh sách trình duyệt/kích thước bắt buộc.<br>• **Trạng thái:** Theo QD/phạm vi; chi tiết mở giữ riêng |
| Là **Hệ thống / Stakeholder**, cần bảo đảm tiêu chuẩn **Thông tin trạng thái rõ ràng** để hệ thống vận hành an toàn, ổn định và tiện dụng. | **NFR-C10**: **Thông tin trạng thái rõ ràng:** giao diện phải phân biệt chờ duyệt với đã tiếp nhận; tiến độ pha chế/giao với tình trạng thanh toán; tiền tạm tính với khoản đã thu/còn phải trả. Khi từ chối vì món hết, giá đổi, sai lượt, trạng thái không còn hợp lệ hoặc chưa rõ kết quả, phải thể hiện nguyên nhân phù hợp để khách quyết định thao tác tiếp. | • **Kiểm chứng:** Review prototype và chạy các tình huống PENDING, giá đổi, món hết, đang pha không được hủy, món không thể phục vụ, chờ thanh toán, phiên cũ và mất kết nối. Kiểm tra thông báo không khiến khách hiểu yêu cầu tạm là đơn chính thức, PAID là đã giao hoặc tổng tạm tính là tiền đã thu.<br>• **Căn cứ:** Có nguồn: QD-04…QD-10, QD-12; TC-02…TC-04, TC-06…TC-09, TC-11, TC-17. Câu chữ/bố cục cụ thể sẽ được review trong prototype.<br>• **Trạng thái:** Theo QD/phạm vi; chi tiết mở giữ riêng |
| Là **Hệ thống / Stakeholder**, cần bảo đảm tiêu chuẩn **Hiệu năng** để hệ thống vận hành an toàn, ổn định và tiện dụng. | **NFR-C11**: **Hiệu năng — TBD:** cần chốt thời gian tải thực đơn, phản hồi gửi/sửa/hủy, độ trễ hiển thị tiến độ và tải khách đồng thời. Không đặt con số hoặc coi “thời gian thực” là tức thời tuyệt đối khi chưa có căn cứ. | • **Kiểm chứng:** Chốt môi trường mạng/thiết bị, bộ dữ liệu, tải đồng thời, cách đo và ngưỡng chấp nhận trước; sau đó đo tải trang, phản hồi và độ trễ cập nhật ở tải đã thống nhất.<br>• **Căn cứ:** Đề xuất cần thống nhất; Mục 3.1.2 nêu định hướng cập nhật thời gian thực, chưa đưa ngưỡng đo. Chưa phải yêu cầu định lượng đã chốt.<br>• **Trạng thái:** Chưa chốt |
| Là **Hệ thống / Stakeholder**, cần bảo đảm tiêu chuẩn **Khả dụng** để hệ thống vận hành an toàn, ổn định và tiện dụng. | **NFR-C12**: **Khả dụng — TBD:** nguồn yêu cầu có Internet và chưa hỗ trợ mất kết nối, nhưng chưa quy định tỷ lệ uptime hay thời gian phục hồi dịch vụ. Không tự cam kết các chỉ tiêu này hoặc khả năng hoạt động offline. | • **Kiểm chứng:** Khi nhóm chốt phạm vi triển khai, xác định thời gian quan sát, cách ghi sự cố, thời gian phục hồi và ngưỡng chấp nhận. Trước đó chỉ kiểm tra hành vi lỗi/kết nối theo NFR-C08.<br>• **Căn cứ:** Đề xuất cần thống nhất; Mục 2.3, Mục 2.4. Chưa phải SLA đã cam kết.<br>• **Trạng thái:** Chưa chốt |

##### 3.2.2.2. Pha chế / Giao nước

| User Story / Mục tiêu chất lượng | Requirement | Details |
|---|---|---|
| Là **Hệ thống / Stakeholder**, cần bảo đảm tiêu chuẩn **Bảo mật truyền tin** để hệ thống vận hành an toàn, ổn định và tiện dụng. | **NFR-B01**: Mọi thao tác KDS/POS và dữ liệu đơn phải trao đổi qua HTTPS; kênh sự kiện dùng WSS khi triển khai WebSocket. | • **Kiểm chứng:** Kiểm tra cấu hình triển khai và quan sát request không dùng HTTP/WS thuần.<br>• **Căn cứ:** Proposal 2.4 và 3.1.2<br>• **Trạng thái:** Theo QD/phạm vi |
| Là **Hệ thống / Stakeholder**, cần bảo đảm tiêu chuẩn **Xác thực và phân quyền** để hệ thống vận hành an toàn, ổn định và tiện dụng. | **NFR-B02**: Mỗi cập nhật phải kiểm tra phiên còn hiệu lực và vai trò: pha chế không xác nhận giao; phục vụ không cập nhật pha chế. Đăng xuất hoặc khóa tài khoản làm phiên cũ mất quyền. | • **Kiểm chứng:** Kiểm thử truy cập đúng/sai vai trò, URL trực tiếp, phiên hết hạn và tài khoản bị khóa.<br>• **Căn cứ:** QD-02; TC-06, TC-13<br>• **Trạng thái:** Theo QD/phạm vi |
| Là **Hệ thống / Stakeholder**, cần bảo đảm tiêu chuẩn **Toàn vẹn và tính nguyên tử** để hệ thống vận hành an toàn, ổn định và tiện dụng. | **NFR-B03**: Chỉ thông báo thành công sau khi thay đổi trạng thái đã được lưu. Nếu lưu thất bại, trạng thái cũ và các danh sách liên quan không được thể hiện như đã cập nhật. | • **Kiểm chứng:** Mô phỏng lỗi lưu; kiểm tra trạng thái, lịch sử và sự kiện không báo thành công sai.<br>• **Căn cứ:** QD-12; TC-17, TC-19<br>• **Trạng thái:** Theo QD/phạm vi |
| Là **Hệ thống / Stakeholder**, cần bảo đảm tiêu chuẩn **Nhất quán đồng thời** để hệ thống vận hành an toàn, ổn định và tiện dụng. | **NFR-B04**: Hệ thống kiểm tra trạng thái hiện tại tại thời điểm cập nhật, từ chối thao tác lỗi thời và không cho món đã hủy sang pha chế hoặc một món được giao hai lần. | • **Kiểm chứng:** Gửi hai cập nhật cạnh tranh vào cùng dòng món; xác nhận chỉ một chuyển hợp lệ được ghi nhận.<br>• **Căn cứ:** QD-12; TC-07, TC-17<br>• **Trạng thái:** Theo QD/phạm vi |
| Là **Hệ thống / Stakeholder**, cần bảo đảm tiêu chuẩn **Idempotency** để hệ thống vận hành an toàn, ổn định và tiện dụng. | **NFR-B05**: Gửi lại cùng mã yêu cầu cập nhật không tạo thay đổi, lịch sử hoặc thông báo trùng. | • **Kiểm chứng:** Gửi lặp thao tác bắt đầu, hoàn tất, báo lỗi và xác nhận giao với cùng mã yêu cầu.<br>• **Căn cứ:** QD-12; TC-17<br>• **Trạng thái:** Theo QD/phạm vi |
| Là **Hệ thống / Stakeholder**, cần bảo đảm tiêu chuẩn **Khả dụng khi lỗi kết nối** để hệ thống vận hành an toàn, ổn định và tiện dụng. | **NFR-B06**: Hệ thống không hỗ trợ làm việc offline. Khi kết quả chưa xác định vì mất kết nối, giao diện phải báo trạng thái chưa rõ và cho tải/kiểm tra lại thay vì khẳng định thành công. | • **Kiểm chứng:** Ngắt kết nối trước/sau khi gửi, sau đó tải lại và đối chiếu trạng thái mà không phát sinh bản ghi trùng.<br>• **Căn cứ:** Proposal 2.3; QD-12; TC-17<br>• **Trạng thái:** Theo QD/phạm vi |
| Là **Hệ thống / Stakeholder**, cần bảo đảm tiêu chuẩn **Tương thích giao diện** để hệ thống vận hành an toàn, ổn định và tiện dụng. | **NFR-B07**: KDS và POS là website chạy trên trình duyệt máy tính hoặc máy tính bảng, bố cục phải dùng được ở các kích thước màn hình mục tiêu. | • **Kiểm chứng:** Kiểm tra responsive trên trình duyệt desktop/tablet; không có thành phần điều khiển chính bị che hoặc tràn.<br>• **Căn cứ:** Proposal 2.4<br>• **Trạng thái:** Theo QD/phạm vi |
| Là **Hệ thống / Stakeholder**, cần bảo đảm tiêu chuẩn **Khả năng nhận biết trạng thái** để hệ thống vận hành an toàn, ổn định và tiện dụng. | **NFR-B08**: Giao diện phải phân biệt rõ `CONFIRMED`, `PREPARING`, `READY`, `SERVED`, Chờ xử lý và trạng thái lỗi; thao tác nguy hiểm cần phản hồi rõ kết quả. | • **Kiểm chứng:** Đối chiếu nhãn/màu/nội dung trên prototype và kiểm thử từng trạng thái, không chỉ dựa duy nhất vào màu.<br>• **Căn cứ:** QD-06, QD-08; yêu cầu khả dụng suy ra từ mục tiêu tránh bỏ sót/giao trùng<br>• **Trạng thái:** Theo QD/phạm vi |
| Là **Hệ thống / Stakeholder**, cần bảo đảm tiêu chuẩn **Cập nhật tiến độ** để hệ thống vận hành an toàn, ổn định và tiện dụng. | **NFR-B09**: Sau khi thay đổi được lưu, các bên liên quan phải nhận hoặc tải lại được trạng thái mới. | • **Kiểm chứng:** Cập nhật tiến độ một dòng món, đối chiếu trạng thái hiển thị trên KDS, trang khách và hàng chờ giao; kiểm tra tải lại khi kênh sự kiện gián đoạn.<br>• **Căn cứ:** Proposal 3.1.2; QD-12<br>• **Trạng thái:** Theo QD/phạm vi |

##### 3.2.2.3. Phục vụ / Bàn / Thanh toán

| User Story / Mục tiêu chất lượng | Requirement | Details |
|---|---|---|
| Là **Hệ thống / Stakeholder**, cần bảo đảm tiêu chuẩn **Bảo mật và phân quyền** để hệ thống vận hành an toàn, ổn định và tiện dụng. | **NFR-SEC-01**: Giao tiếp dùng HTTPS/WSS; nhân viên phục vụ phải đăng nhập và được kiểm tra phiên, quyền ở mọi thao tác duyệt bàn, tách hóa đơn và thanh toán. TLS 1.3, JWT Bearer Token và tên endpoint trong bản nháp là lựa chọn kỹ thuật đề xuất, chưa dùng để bổ sung cam kết triển khai. | • **Kiểm chứng:** Kiểm tra từ chối khi thiếu/sai thông tin xác thực hoặc sai vai trò; phiên hết hạn hoặc tài khoản bị khóa phải mất quyền thao tác. Nếu chọn JWT/API như đề xuất, kiểm tra token và phản hồi 401/403 ở các endpoint tương ứng.<br>• **Căn cứ:** QD-02; định hướng kiến trúc mục 3.1.2 của proposal.<br>• **Trạng thái:** Phân quyền theo QD-02; TLS/JWT/API là đề xuất thiết kế |
| Là **Hệ thống / Stakeholder**, cần bảo đảm tiêu chuẩn ****Bảo mật phiên bàn (Session Isolation)**** để hệ thống vận hành an toàn, ổn định và tiện dụng. | **NFR-SEC-02**: Sau khi kết thúc lượt phục vụ (`SESSION_CLOSED`), mã phiên của bàn cũ phải bị hủy kích hoạt. Khách hàng sử dụng lại URL hoặc QR cũ tuyệt đối không thể truy cập đơn của lượt mới, không thể sửa đổi hoặc xem lịch sử đơn của lượt khách khác. | • **Kiểm chứng:** • Test case `TC-11`: Sử dụng điện thoại đã mở trang đặt món của lượt vừa thanh toán, refresh trang hoặc gửi yêu cầu đặt món $\rightarrow$ Hệ thống phản hồi phiên đã kết thúc và từ chối truy cập.<br>• **Căn cứ:** Quy định `QD-01`, Tiêu chí `TC-11`.<br>• **Trạng thái:** Theo QD/phạm vi |
| Là **Hệ thống / Stakeholder**, cần bảo đảm tiêu chuẩn ****Toàn vẹn tài chính (Data Integrity & Consistency)**** để hệ thống vận hành an toàn, ổn định và tiện dụng. | **NFR-INT-01**: Mọi giao dịch thay đổi trạng thái hóa đơn, tách hóa đơn và xác nhận thanh toán phải được bao bọc trong một Transaction của CSDL PostgreSQL tuân thủ nghiêm ngặt chuẩn ACID. Tuyệt đối không để xảy ra tình trạng hóa đơn ghi nhận thu tiền nhưng trạng thái đơn không đổi, hoặc mất mát dữ liệu khi server gặp sự cố. | • **Kiểm chứng:** • Kiểm tra Transaction Rollback: Giả lập ngắt kết nối CSDL hoặc lỗi hệ thống giữa các bước ghi nhận thanh toán $\rightarrow$ Dữ liệu quay về trạng thái trước giao dịch, không phát sinh hóa đơn rác.<br>• **Căn cứ:** Ràng buộc kiến trúc [03-1-2-kien-truc-va-phan-cung.md](sources/references/proposal.md#L97).<br>• **Trạng thái:** Theo QD/phạm vi |
| Là **Hệ thống / Stakeholder**, cần bảo đảm tiêu chuẩn ****Tính chính xác & Chống trùng lặp (Accuracy & Idempotency)**** để hệ thống vận hành an toàn, ổn định và tiện dụng. | **NFR-ACC-01**: Một đơn vị món cụ thể không bao giờ được phép phân bổ vào hai hóa đơn con đang chờ thanh toán hoặc đã thanh toán. Gửi lại nhiều lần cùng một yêu cầu xác nhận thanh toán (do mạng giật lag hoặc nhân viên click đúp) chỉ ghi nhận duy nhất 1 lần thu tiền, không sinh giao dịch kép (Double Payment). | • **Kiểm chứng:** • Test case `TC-10`, `TC-17`, `TC-18`: Gửi đồng thời (Parallel Requests) 2 yêu cầu thanh toán cùng mã hóa đơn $\rightarrow$ Hệ thống áp dụng Idempotency Key / DB Unique Constraint, trả về thành công cho giao dịch đầu và bỏ qua/thông báo giao dịch lặp.<br>• **Căn cứ:** Quy định `QD-10`, `QD-12`, Tiêu chí `TC-10`, `TC-17`.<br>• **Trạng thái:** Theo QD/phạm vi |
| Là **Hệ thống / Stakeholder**, cần bảo đảm tiêu chuẩn ****Hiệu năng & Thời gian đáp ứng (Performance)**** để hệ thống vận hành an toàn, ổn định và tiện dụng. | **NFR-PER-01**: Thời gian phản hồi của hệ thống đối với thao tác duyệt đơn, chốt hóa đơn, tách hóa đơn và ghi nhận thanh toán trên giao diện POS không vượt quá 1.0 giây trong điều kiện mạng nội bộ quán ổn định. Tín hiệu thông báo đơn mới (`ORDER_PENDING`) và món pha xong (`ORDER_READY`) qua WebSocket phải hiển thị trên POS trong vòng dưới 500ms. | • **Kiểm chứng:** • Đo kiểm thời gian Round-Trip Time (RTT) qua Chrome DevTools Network Tab và WebSocket Event Monitor tại môi trường thử nghiệm với 20 bàn hoạt động đồng thời.<br>• **Căn cứ:** Giả định quy mô 1 quán cà phê (dưới 50 bàn), Mục 2.4 Proposal.<br>• **Trạng thái:** Đề xuất cần xác nhận |
| Là **Hệ thống / Stakeholder**, cần bảo đảm tiêu chuẩn ****Khả năng sử dụng & Trực quan (Usability)**** để hệ thống vận hành an toàn, ổn định và tiện dụng. | **NFR-USA-01**: Giao diện thanh toán trên máy POS phải hiển thị trực quan dưới dạng bảng chọn danh sách (DataGridView) có checkbox hoặc bộ đếm số lượng cho phép nhân viên phục vụ thực hiện thao tác tách món dễ dàng, tránh nhầm lẫn trong giờ cao điểm. | • **Kiểm chứng:** • Nhân viên phục vụ có thể hoàn tất thao tác tách bill và sinh mã VietQR trong không quá 3 bước chạm/click trên màn hình máy tính bảng.<br>• **Căn cứ:** Yêu cầu bài giảng về hiển thị dữ liệu phức tạp (DataGridView) và mô tả nghiệp vụ POS.<br>• **Trạng thái:** Đề xuất cần xác nhận |
| Là **Hệ thống / Stakeholder**, cần bảo đảm tiêu chuẩn ****Độ tin cậy & Xử lý sự cố mạng (Reliability)**** để hệ thống vận hành an toàn, ổn định và tiện dụng. | **NFR-REL-01**: Trong trường hợp mất kết nối mạng Internet tạm thời giữa POS và máy chủ khi đang thực hiện thanh toán, hệ thống không được báo trạng thái thành công giả. Khi kết nối phục hồi, hệ thống cung cấp cơ chế tra cứu trạng thái giao dịch theo mã yêu cầu để đối soát trước khi nhân viên thu tiền lại. | • **Kiểm chứng:** • Test case `TC-17`: Ngắt mạng máy khách ngay khi bấm "Xác nhận thu tiền" $\rightarrow$ POS hiển thị cảnh báo chưa rõ kết quả và hướng dẫn kiểm tra lại, không gây trừ tiền hoặc lưu sai trạng thái.<br>• **Căn cứ:** Quy định `QD-12`, Tiêu chí `TC-17`.<br>• **Trạng thái:** Theo QD/phạm vi |

##### 3.2.2.4. Quản trị / Báo cáo

| User Story / Mục tiêu chất lượng | Requirement | Details |
|---|---|---|
| Là **Hệ thống / Stakeholder**, cần bảo đảm tiêu chuẩn **Bảo mật / xác thực** để hệ thống vận hành an toàn, ổn định và tiện dụng. | **NFR-A01**: Mật khẩu được bảo vệ bằng cơ chế lưu trữ an toàn; thông tin xác thực không được lưu dưới dạng văn bản thuần | • **Kiểm chứng:** Kiểm tra cách lưu trữ thông tin tài khoản và thử nghiệm đăng nhập<br>• **Căn cứ:** QD-02; yêu cầu bảo mật hệ thống<br>• **Trạng thái:** Theo QD/phạm vi |
| Là **Hệ thống / Stakeholder**, cần bảo đảm tiêu chuẩn **Phân quyền** để hệ thống vận hành an toàn, ổn định và tiện dụng. | **NFR-A02**: Mọi chức năng quản trị phải kiểm tra vai trò ở phía máy chủ; người dùng không có quyền không thể truy cập bằng cách gọi trực tiếp URL hoặc API | • **Kiểm chứng:** Thử truy cập chức năng quản trị bằng tài khoản của vai trò khác<br>• **Căn cứ:** QD-02, TC-13<br>• **Trạng thái:** Theo QD/phạm vi |
| Là **Hệ thống / Stakeholder**, cần bảo đảm tiêu chuẩn **Quản lý phiên** để hệ thống vận hành an toàn, ổn định và tiện dụng. | **NFR-A03**: Đăng xuất hoặc khóa tài khoản phải làm mất hiệu lực phiên cũ; phiên đã bị thu hồi không thể tiếp tục thực hiện thao tác | • **Kiểm chứng:** Đăng nhập, đăng xuất hoặc khóa tài khoản rồi thử sử dụng lại phiên cũ<br>• **Căn cứ:** QD-02, TC-13<br>• **Trạng thái:** Theo QD/phạm vi |
| Là **Hệ thống / Stakeholder**, cần bảo đảm tiêu chuẩn **Toàn vẹn dữ liệu** để hệ thống vận hành an toàn, ổn định và tiện dụng. | **NFR-A04**: Tên đăng nhập phải duy nhất; giá món là số nguyên dương theo VND; vai trò tài khoản thuộc danh sách vai trò hợp lệ | • **Kiểm chứng:** Kiểm thử dữ liệu hợp lệ, dữ liệu trùng và các giá trị biên<br>• **Căn cứ:** QD-02, QD-03, TC-14<br>• **Trạng thái:** Theo QD/phạm vi |
| Là **Hệ thống / Stakeholder**, cần bảo đảm tiêu chuẩn **Toàn vẹn lịch sử** để hệ thống vận hành an toàn, ổn định và tiện dụng. | **NFR-A05**: Việc cập nhật giá hoặc tình trạng món không làm thay đổi đơn giá đã được ghi nhận trong các đơn hàng trước đó | • **Kiểm chứng:** Tạo đơn, cập nhật giá món và đối chiếu dữ liệu đơn cũ<br>• **Căn cứ:** QD-03, QD-05, TC-04<br>• **Trạng thái:** Theo QD/phạm vi |
| Là **Hệ thống / Stakeholder**, cần bảo đảm tiêu chuẩn **Chính xác báo cáo** để hệ thống vận hành an toàn, ổn định và tiện dụng. | **NFR-A06**: Doanh thu được tổng hợp từ các khoản đã xác nhận thu theo thời điểm thu; phần chưa thanh toán và tổng tiền tạm tính không được tính vào doanh thu | • **Kiểm chứng:** Đối chiếu báo cáo với dữ liệu thanh toán gồm đơn mở và thanh toán từng phần<br>• **Căn cứ:** QD-09, QD-11, TC-15, TC-16<br>• **Trạng thái:** Theo QD/phạm vi |
| Là **Hệ thống / Stakeholder**, cần bảo đảm tiêu chuẩn **Múi giờ** để hệ thống vận hành an toàn, ổn định và tiện dụng. | **NFR-A07**: Các khoảng ngày trong báo cáo được tính theo giờ Việt Nam (UTC+7), bao gồm toàn bộ ngày bắt đầu và ngày kết thúc | • **Kiểm chứng:** Kiểm thử giao dịch ở thời điểm sát ranh giới ngày<br>• **Căn cứ:** QD-11, TC-16<br>• **Trạng thái:** Theo QD/phạm vi |
| Là **Hệ thống / Stakeholder**, cần bảo đảm tiêu chuẩn **Xử lý lỗi** để hệ thống vận hành an toàn, ổn định và tiện dụng. | **NFR-A08**: Khi không thể tải dữ liệu hoặc truy vấn báo cáo, hệ thống hiển thị thông báo phù hợp và không trình bày dữ liệu lỗi thời như kết quả mới | • **Kiểm chứng:** Mô phỏng lỗi kết nối hoặc lỗi API khi tra cứu và xem báo cáo<br>• **Căn cứ:** QD-12<br>• **Trạng thái:** Theo QD/phạm vi |
| Là **Hệ thống / Stakeholder**, cần bảo đảm tiêu chuẩn **Hiệu năng** để hệ thống vận hành an toàn, ổn định và tiện dụng. | **NFR-A09**: Tra cứu đơn và tổng hợp báo cáo được giới hạn theo điều kiện lọc và khoảng thời gian người dùng lựa chọn nhằm tránh xử lý dữ liệu không cần thiết | • **Kiểm chứng:** Kiểm thử với các khoảng thời gian và tập dữ liệu có quy mô khác nhau<br>• **Căn cứ:** CN-14, CN-15<br>• **Trạng thái:** Theo QD/phạm vi |
| Là **Hệ thống / Stakeholder**, cần bảo đảm tiêu chuẩn **Khả năng sử dụng** để hệ thống vận hành an toàn, ổn định và tiện dụng. | **NFR-A10**: Các biểu mẫu quản trị có nhãn rõ ràng, thông báo lỗi gắn với trường dữ liệu và phản hồi kết quả sau thao tác | • **Kiểm chứng:** Kiểm thử các luồng tạo, cập nhật món và quản lý tài khoản<br>• **Căn cứ:** Yêu cầu giao diện quản trị<br>• **Trạng thái:** Theo QD/phạm vi |
| Là **Hệ thống / Stakeholder**, cần bảo đảm tiêu chuẩn **Tương thích** để hệ thống vận hành an toàn, ổn định và tiện dụng. | **NFR-A11**: Giao diện quản trị hoạt động trên trình duyệt máy tính và có bố cục thích ứng với các kích thước màn hình phù hợp | • **Kiểm chứng:** Kiểm thử trên trình duyệt máy tính và màn hình tablet<br>• **Căn cứ:** Mục 2.4 của proposal<br>• **Trạng thái:** Theo QD/phạm vi |

<a id="muc-4"></a>
## 4. Đặc tả yêu cầu

<a id="use-case-diagrams"></a>
### 4.1. Sơ đồ Use Case

Sơ đồ tổng thể mô hình hóa dịch vụ phần mềm nhìn từ bên ngoài (`model_level: system`): bốn actor, 21 UC, một ranh giới website. Nhóm miền chỉ phục vụ bố cục, không phải quyền kế thừa. CSDL, KDS và các module backend không được thêm thành actor.

#### 4.1.1. Use Case toàn hệ thống

![Use Case toàn hệ thống — 21 UC](assets/integration/diagrams/system-use-case.png)

[SVG để phóng to](assets/integration/diagrams/system-use-case.svg) · [Nguồn PlantUML](sources/integration/diagrams/system-use-case.puml)

Mô hình được phân tích theo mục tiêu actor trước, sau đó rà quan hệ cấu trúc. Chỉ giữ UC-B02 `«extend»` UC-B01 tại điều kiện không thể phục vụ trước/trong pha chế, tương ứng nhánh 3a/6b. Không dùng include để mô tả “chốt trước, thu sau”; không dùng extend cho tách hóa đơn vì có thể khởi đầu từ đơn đang mở; hủy hóa đơn chờ là mục tiêu riêng sau chốt. Đăng nhập là UC độc lập và tiền điều kiện, không include vào mọi UC. Không có generalization vì không xác định kế thừa quyền.

Các đường nối khách với UC-B02, UC-S01, UC-S05 chỉ thể hiện nhận kết quả; không cấp quyền nhân viên cho khách. Danh mục, ma trận actor–UC và quyết định quan hệ được lưu trong [hồ sơ mô hình tổng thể](sources/integration/system-model-catalog.md).

#### 4.1.2. Khách hàng / Đặt món

| UC ID | Tên Use Case | Actor chính | Actor phụ trong mô hình tích hợp | Mục tiêu / kết quả quan sát được | Nguồn |
|---|---|---|---|---|---|
| UC-C01 | Xem thực đơn qua QR | ACT-C01 — Khách hàng | — | Xác định đúng bàn, xem món/giá/tình trạng phục vụ; QR sai hoặc bàn ngừng dùng có thông báo phù hợp. | CN-01; FR-C01.1…FR-C01.4; QD-01, QD-03; TC-01, TC-11. |
| UC-C02 | Gửi yêu cầu đặt món đầu tiên | ACT-C01 — Khách hàng | — | Gửi lựa chọn hợp lệ và nhận xác nhận lưu tạm PENDING chờ duyệt, không bị hiểu nhầm là đơn chính thức. Kết quả duyệt sau đó là điểm phối hợp với UC-S01, không phải actor khách tự duyệt. | CN-02; FR-C02.1…FR-C02.8; QD-01, QD-03…QD-05, QD-12; TC-02…TC-05, TC-17, TC-19. |
| UC-C03 | Gọi thêm món trong lượt phục vụ | ACT-C01 — Khách hàng | — | Bổ sung món vào cùng đơn của lượt được phép, lưu chính thức và chuyển pha chế sau commit, không cần duyệt lại. | CN-03; FR-C03.1…FR-C03.6; QD-01, QD-03…QD-05, QD-10, QD-12; TC-02…TC-05, TC-09, TC-11, TC-17. |
| UC-C04 | Theo dõi đơn và tiến độ món | ACT-C01 — Khách hàng | — | Xem đúng đơn được phép, tiến độ từng dòng, món chờ xử lý, tổng tạm tính, khoản đã thu/còn phải trả; không lộ đơn lượt khác. | CN-04; FR-C04.1…FR-C04.7; QD-01, QD-06, QD-08…QD-10, QD-12; TC-06, TC-08, TC-09, TC-11, TC-18. |
| UC-C05 | Điều chỉnh món đã đặt | ACT-C01 — Khách hàng | — | Sửa số lượng/ghi chú của dòng chính thức đủ điều kiện, giữ giá đã chốt, cập nhật đúng tiền và dấu vết. | CN-05; FR-C05.2…FR-C05.4, FR-C05.7…FR-C05.9; QD-01, QD-05…QD-07, QD-09, QD-10, QD-12; TC-07, TC-09, TC-10, TC-17. |
| UC-C06 | Hủy món hoặc yêu cầu hợp lệ | ACT-C01 — Khách hàng | — | Hủy PENDING trước duyệt hoặc hủy dòng chính thức đủ điều kiện; xác nhận hủy món không thể phục vụ theo QD-08. Món hủy hợp lệ không tính tiền, không tự thay món. | CN-05; FR-C05.1, FR-C05.2, FR-C05.4…FR-C05.9; QD-01, QD-05…QD-10, QD-12; TC-07…TC-10, TC-17. |

![Use Case miền Khách hàng / Đặt món](assets/members/TV1-Cao-Xuan-Duong/diagrams/use-case/customer-use-case.png)

Mô hình miền TV1 chỉ sử dụng association; trạng thái PENDING VALIDATION.

#### 4.1.3. Pha chế / Giao nước

![Sơ đồ Use Case pha chế và giao nước](assets/members/TV2-Nguyen-Ho-Quang-Tien/diagrams/use-case-tv2.png)

| Use Case | Tác nhân chính | Tác nhân phụ |
|---|---|---|
| UC-B01 — Tiếp nhận và cập nhật tiến độ pha chế | Nhân viên pha chế | — |
| UC-B02 — Báo món không thể phục vụ | Nhân viên pha chế | Khách hàng |
| UC-B03 — Xác nhận giao nước | Nhân viên phục vụ | — |

UC-B02 mở rộng UC-B01 khi món không thể phục vụ, trước khi bắt đầu hoặc trong khi pha chế. Nhân viên nhập lý do; khách nhận thông báo để xử lý món.

#### 4.1.4. Phục vụ / Bàn / Thanh toán

![Use Case Phục vụ / Bàn / Thanh toán](assets/integration/diagrams/service-use-case.png)

[SVG](assets/integration/diagrams/service-use-case.svg) · [PlantUML](sources/integration/diagrams/service-use-case.puml)

Sáu UC là mục tiêu độc lập. Không đặt include/extend để biểu diễn thứ tự thanh toán: UC-S04 có thể bắt đầu khi đơn Đang mở; UC-S05 yêu cầu hóa đơn đã chốt; UC-S06 chỉ áp dụng hóa đơn chờ chưa thu. Khách chỉ nhận kết quả ở UC-S01/UC-S05.

| Use Case ID | Tên Use Case | Actor chính | Chức năng (CN) | Mục tiêu nghiệp vụ của Actor |
|:---|:---|:---|:---:|:---|
| **UC-S01** | Duyệt yêu cầu đầu và mở lượt phục vụ | Nhân viên phục vụ | `CN-12` | Xác nhận khách thực tế tại bàn để kích hoạt phiên phục vụ và tạo đơn chính thức chuyển pha chế. |
| **UC-S02** | Quản lý danh mục bàn và mã QR | Quản lý | `CN-12` | Khởi tạo danh mục bàn, gán vị trí và cấp phát mã QR tĩnh cho từng bàn hoạt động. |
| **UC-S03** | Kiểm tra và chốt hóa đơn | Nhân viên phục vụ | `CN-09` | Kiểm tra toàn bộ món đã giao (`SERVED`), khóa đơn không cho gọi thêm/sửa món để tính tổng tiền tạm tính. |
| **UC-S04** | Tách hóa đơn theo món/số lượng | Nhân viên phục vụ | `CN-09` | Chọn một phần món/số lượng khách muốn trả trước để lập hóa đơn con thanh toán độc lập. |
| **UC-S05** | Xác nhận thu tiền và kết thúc lượt phục vụ | Nhân viên phục vụ | `CN-09`, `CN-12` | Lưu khoản thu tiền mặt/chuyển khoản đã kiểm tra thực tế; chỉ đóng lượt khi mọi món tính tiền đã giao/trả hết và không còn yêu cầu/món Chờ xử lý. |
| **UC-S06** | Hủy hóa đơn chờ và mở lại đơn | Nhân viên phục vụ | `CN-09` | Hủy trạng thái chốt hóa đơn, khôi phục quyền đặt thêm món cho khách khi khách đổi ý trước khi thu tiền. |

#### 4.1.5. Quản trị / Báo cáo

```mermaid
flowchart LR
    M[Quản lý]
    P[Nhân viên phục vụ]
    B[Nhân viên pha chế]
    subgraph SYS[Website quản lý quán cà phê]
      A1([UC-A01 Đăng nhập hệ thống])
      A2([UC-A02 Đăng xuất hệ thống])
      A3([UC-A03 Quản lý thực đơn và giá bán])
      A4([UC-A04 Quản lý tài khoản và phân quyền])
      A5([UC-A05 Tra cứu đơn hàng])
      A6([UC-A06 Xem thống kê doanh thu])
    end
    M --- A1
    M --- A2
    P --- A1
    P --- A2
    B --- A1
    B --- A2
    M --- A3
    M --- A4
    M --- A5
    M --- A6
```

##### Giải thích mô hình
- Sáu UC được giữ theo danh mục khởi điểm PA02; không gộp đăng nhập và đăng xuất vì mỗi UC là mục tiêu riêng của Actor.
- Các thao tác thêm, cập nhật thông tin và thay đổi tình trạng món được mô tả trong UC-A03.
- Tạo tài khoản, thay đổi vai trò và khóa tài khoản được mô tả trong UC-A04.
- Lựa chọn bộ lọc và xem chi tiết đơn là các bước trong UC-A05.
- Lựa chọn khoảng ngày và xem các chỉ tiêu là các bước trong UC-A06.
- Sơ đồ không sử dụng quan hệ `include` hoặc `extend` vì các hành vi được mô hình hóa là những mục tiêu độc lập của Actor; trình tự xử lý được trình bày trong đặc tả Use Case.

<a id="use-case-specifications"></a>
### 4.2. Đặc tả Use Case

Tổng hợp 21 đặc tả đã có: UC-C01–C06, UC-B01–B03, UC-S01–S06 và UC-A01–A06. Mỗi bảng có chín trường theo PDF; giữ mục tiêu đã có và thống nhất điều kiện/nhánh theo QD/TC. Các kích hoạt, nhánh và truy vết bên dưới bảng tiếp tục thuộc đặc tả tương ứng. Không thêm UC-S07 từ bản sơ đồ tổng vào danh mục đặc tả.

#### 4.2.1. UC-C01 — Xem thực đơn qua QR

| Trường | Nội dung |
|---|---|
| Use case ID | UC-C01 |
| Tên Use Case | Xem thực đơn qua QR |
| Tóm tắt | Khách truy cập đúng bàn và xem món, giá, tình trạng phục vụ trước khi chọn. |
| Tác nhân | Chính: ACT-C01 — Khách hàng; phụ: không có trong phạm vi UC này. |
| Điều kiện tiên quyết | Khách có đường dẫn/QR cần truy cập và thiết bị có trình duyệt, kết nối Internet. QR hợp lệ/bàn đang dùng là điều kiện được kiểm tra trong luồng, không giả định luôn đúng. |
| Kết quả | Thành công: hiển thị đúng bàn và thực đơn; không tự cấp quyền vào đơn. Thất bại xác định: báo không thể truy cập/đặt, không tạo yêu cầu và không tự chuyển bàn. |
| Kịch bản chính | **M1.** Khách mở đường dẫn từ QR.<br>**M2.** Hệ thống xác định bàn và kiểm tra bàn đang dùng.<br>**M3.** Hệ thống hiển thị số bàn, món, nhóm, mô tả, giá VND và tình trạng phục vụ.<br>**M4.** Khách xem thực đơn và kết thúc mục tiêu xem. |
| Kịch bản phụ | A1 tại M3: món hết/ngừng bán; E1 tại M2: QR/bàn không hợp lệ; E2 tại M3: không tải được dữ liệu. Chi tiết dưới bảng. |
| Ràng buộc phi chức năng | NFR-C01 cách ly lượt; NFR-C02 HTTPS; NFR-C09 responsive/trình duyệt; NFR-C10 thông tin rõ ràng. |

- **Kích hoạt:** Khách muốn xem thực đơn của bàn qua QR.
- **A1 — tại M3:** Có món hết/ngừng bán → hệ thống không cho chọn đặt mới món đó; khách tiếp tục xem ở M4. Cách ẩn/hiện món ngừng bán chưa chốt (Q-C04).
- **E1 — tại M2:** QR không hợp lệ/bàn ngừng dùng → thông báo không thể đặt, không chuyển bàn khác; kết thúc không thành công, không tạo yêu cầu.
- **E2 — tại M3:** Lỗi tải/mất kết nối → thông báo không tải được, không coi dữ liệu cũ là bảo đảm có thể đặt; kết thúc lần xem lỗi. Khách có thể truy cập lại từ M1 khi có kết nối, không bổ sung chế độ offline.
- **Giới hạn:** Nếu truy cập đơn lượt khác từ trang này, áp dụng UC-C04/E1; xem thực đơn không tự cấp quyền xem đơn hoặc gọi thêm.
- **Truy vết:** CN-01; FR-C01.1…FR-C01.4; QD-01, QD-03; TC-01, TC-11 (giới hạn quyền liên UC-C04). **OPEN QUESTION:** Q-C01, Q-C04.

#### 4.2.2. UC-C02 — Gửi yêu cầu đặt món đầu tiên

| Trường | Nội dung |
|---|---|
| Use case ID | UC-C02 |
| Tên Use Case | Gửi yêu cầu đặt món đầu tiên |
| Tóm tắt | Khách gửi lựa chọn để lưu tạm PENDING và chờ phục vụ kiểm tra, duyệt mở lượt. Mục tiêu UC kết thúc ở kết quả lưu tạm; không kéo dài đến lúc được duyệt chính thức. |
| Tác nhân | Chính: ACT-C01 — Khách hàng; phụ: không có tương tác trực tiếp được mô hình hóa trong UC này. Phục vụ nhận thông báo để thực hiện UC-S01 riêng thuộc TV3. |
| Điều kiện tiên quyết | Bàn truy cập hợp lệ, khách có kết nối và bàn chưa có lượt mở khi bắt đầu. Điều kiện bàn/lượt phải được kiểm tra lại lúc gửi. |
| Kết quả | Thành công: yêu cầu được lưu tạm với món, số lượng, ghi chú, giá khách xác nhận và thông tin kiểm tra bằng mã yêu cầu; hiển thị chờ duyệt, chưa chuyển KDS. Thất bại xác định: lần gửi bị từ chối, không tạo yêu cầu hợp lệ mới. Khi mất phản hồi: kết quả chưa rõ, không báo thành công hoặc khẳng định chưa lưu. |
| Kịch bản chính | **M1.** Khách chọn món, số lượng và ghi chú nếu có.<br>**M2.** Hệ thống hiển thị giỏ và tiền dự kiến để kiểm tra.<br>**M3.** Khách kiểm tra, điều chỉnh nếu cần rồi xác nhận gửi.<br>**M4.** Hệ thống kiểm tra lại bàn/lượt, danh sách ít nhất một món, số lượng nguyên dương, món còn phục vụ và giá đã xác nhận.<br>**M5.** Hệ thống lưu tạm yêu cầu hợp lệ đúng bàn, giữ giá khách xác nhận, thông báo phục vụ có yêu cầu chờ duyệt.<br>**M6.** Hệ thống hiển thị mã/thông tin kiểm tra yêu cầu và thông báo chờ nhân viên xác nhận; chưa báo tiếp nhận chính thức, chưa chuyển pha chế. |
| Kịch bản phụ | A1 tại M2–M3: sửa giỏ; A2 tại M4: giá đổi cần xác nhận; A3 tại M4: gửi lại cùng mã. E1 tại M4: đầu vào/món không hợp lệ; E2 tại M4: lượt thay đổi; E3 tại M5–M6: lỗi lưu hoặc mất phản hồi. |
| Ràng buộc phi chức năng | NFR-C01 quyền/lượt; NFR-C02 HTTPS; NFR-C03 giá chính xác; NFR-C04 chống trùng; NFR-C05 đồng thời; NFR-C06 lưu tạm/chính thức; NFR-C08 phục hồi; NFR-C09, NFR-C10 giao diện/trạng thái. |

- **Kích hoạt:** Khách muốn gửi lần đặt đầu khi bàn chưa có lượt mở.
- **A1 — tại M2–M3:** Khách thay đổi giỏ trước gửi → hệ thống cập nhật nội dung/tiền dự kiến; quay về M2. Chưa có yêu cầu gửi chính thức từ các thao tác này.
- **A2 — tại M4:** Giá đã đổi → hệ thống nêu giá mới, yêu cầu xác nhận lại. Khách chấp nhận thì quay M4 để kiểm tra lại với giá vừa xác nhận; không chấp nhận thì quay M2 để điều chỉnh hoặc kết thúc không gửi.
- **A3 — tại M4:** Cùng mã yêu cầu đã được xử lý → hệ thống trả kết quả hiện có, không tạo bản ghi thứ hai; kết thúc theo trạng thái thực tế, không ép hiển thị PENDING nếu đã có kết quả khác. Cách tra cứu sau hết hạn còn Q-C02.
- **E1 — tại M4:** Danh sách rỗng, số lượng sai hoặc có món hết/ngừng bán → từ chối cả lần gửi, nêu lỗi/món; khách sửa giỏ thì quay M2, hoặc kết thúc không tạo yêu cầu mới.
- **E2 — tại M4:** Bàn không còn hợp lệ hoặc đã có lượt mở do xử lý đồng thời → không tự gắn yêu cầu vào lượt hay tự cấp quyền; báo điều kiện đã đổi, kết thúc lần gửi. Chỉ bắt đầu UC-C03 khi đã có quyền với lượt theo Q-C01.
- **E3 — tại M5–M6:** Nếu xác định lưu tạm thất bại, thông báo lỗi, không báo chờ duyệt thành công. Nếu mất kết nối/chưa rõ kết quả, cho kiểm tra lại bằng mã yêu cầu; không tạo mã mới để gửi lại một cách mù quáng. Khi nhận được trạng thái thực tế thì kết thúc hoặc quay M4 với cùng mã phù hợp QD-12.
- **Điểm phối hợp sau khi UC kết thúc:** UC-S01 kiểm tra lại món trước duyệt, giữ giá đã xác nhận trong PENDING; chỉ sau lưu chính thức thành công mới chuyển KDS/báo tiếp nhận. Hết hạn, hủy hoặc lỗi bộ đệm phải thông báo; PENDING hết hạn không được duyệt, dữ liệu tạm không xóa trước lưu thành công. Khách theo dõi qua UC-C04/A1; hủy qua UC-C06/A1. Đây không phải include/extend.
- **Truy vết:** CN-02; FR-C02.1…FR-C02.8; QD-01, QD-03…QD-05, QD-12; TC-02…TC-05, TC-17, TC-19 (phối hợp sau gửi). **OPEN QUESTION:** Q-C01…Q-C04.

#### 4.2.3. UC-C03 — Gọi thêm món trong lượt phục vụ

| Trường | Nội dung |
|---|---|
| Use case ID | UC-C03 |
| Tên Use Case | Gọi thêm món trong lượt phục vụ |
| Tóm tắt | Khách bổ sung món vào cùng đơn của lượt được phép; gọi thêm hợp lệ không cần duyệt lại. |
| Tác nhân | Chính: ACT-C01 — Khách hàng; phụ: không có. Pha chế tiếp nhận ở UC riêng sau khi dữ liệu được lưu chính thức. |
| Điều kiện tiên quyết | Khách có quyền tham gia đúng lượt còn mở; đơn đang mở, không chờ thanh toán; có kết nối. Hệ thống kiểm tra lại khi nhận gửi, không chỉ dựa vào trạng thái trên trang. |
| Kết quả | Thành công: món bổ sung được lưu một lần trong cùng đơn, giá hiện hành đã xác nhận, tiến độ ban đầu CONFIRMED và tiền tạm tính cập nhật; chuyển pha chế sau commit. Thất bại xác định: không thêm món từ lần gửi bị từ chối. Mất phản hồi thì kết quả chưa rõ. |
| Kịch bản chính | **M1.** Khách chọn gọi thêm, nhập món, số lượng, ghi chú.<br>**M2.** Hệ thống hiển thị danh sách bổ sung và giá để kiểm tra.<br>**M3.** Khách xác nhận gửi.<br>**M4.** Hệ thống kiểm tra lại quyền, lượt, đơn đang mở, món/số lượng/giá hợp lệ và mã yêu cầu.<br>**M5.** Hệ thống lưu món bổ sung vào cùng đơn theo giá đã xác nhận, giữ tiến độ dòng bổ sung riêng; khác giá cũ thì tách dòng, không thay giá cũ.<br>**M6.** Sau commit thành công, hệ thống báo tiếp nhận chính thức, cập nhật đơn/tạm tính và chuyển món bổ sung đến pha chế; không chờ duyệt lại. |
| Kịch bản phụ | A1 tại M2: sửa lựa chọn; A2 tại M4: giá đổi; A3 tại M4: gửi lặp. E1 tại M4: sai quyền/lượt hoặc chờ thanh toán; E2 tại M4: món/số lượng không hợp lệ; E3 tại M5–M6: lưu thất bại/mất phản hồi. |
| Ràng buộc phi chức năng | NFR-C01…NFR-C06 quyền, HTTPS, giá, chống trùng, đồng thời, commit; NFR-C08 phục hồi; NFR-C09, NFR-C10 hiển thị. |

- **Kích hoạt:** Khách có quyền trong lượt muốn đặt bổ sung.
- **A1 — tại M2:** Khách đổi danh sách/số lượng/ghi chú → hệ thống cập nhật tiền dự kiến, quay M2; chưa ghi món vào đơn.
- **A2 — tại M4:** Giá đổi → nêu giá mới, yêu cầu xác nhận. Đồng ý thì quay M4 kiểm tra lại; không đồng ý thì quay M2 hoặc kết thúc không gửi.
- **A3 — tại M4:** Cùng mã đã ghi nhận → trả kết quả hiện có, không thêm lần nữa; kết thúc. Hai mã yêu cầu độc lập hợp lệ vẫn được ghi nhận riêng, không ghi đè nhau.
- **E1 — tại M4:** Sai quyền, lượt đã kết thúc/đổi hoặc đơn chờ thanh toán → từ chối, không tự chuyển sang đơn lượt mới. Kết thúc không thêm món. Sau khi đơn được phục vụ mở lại/thu riêng chưa hết và quyền còn hợp lệ, khách có thể bắt đầu lần gọi thêm mới ở M1.
- **E2 — tại M4:** Rỗng, số lượng không nguyên dương hoặc món không còn phục vụ → từ chối cả lượt gửi, nêu lý do; khách sửa thì quay M2, hoặc kết thúc.
- **E3 — tại M5–M6:** Lưu xác định thất bại → không báo thành công/chuyển món chưa commit đến KDS; kết thúc lỗi. Mất phản hồi → không khẳng định món chưa lưu; kiểm tra lại cùng mã, không tạo trùng. Khi đã xác định thành công, hiển thị kết quả M6.
- **Truy vết:** CN-03; FR-C03.1…FR-C03.6; QD-01, QD-03…QD-05, QD-10, QD-12; TC-02…TC-05, TC-09, TC-11, TC-17 (theo QD-12). **OPEN QUESTION:** Q-C01, Q-C04.

#### 4.2.4. UC-C04 — Theo dõi đơn và tiến độ món

| Trường | Nội dung |
|---|---|
| Use case ID | UC-C04 |
| Tên Use Case | Theo dõi đơn và tiến độ món |
| Tóm tắt | Khách xem đúng đơn được phép và hiểu tiến độ từng dòng, món chờ xử lý và tiền tạm tính/đã thu/còn phải trả. |
| Tác nhân | Chính: ACT-C01 — Khách hàng; phụ: không có. Cập nhật từ pha chế/phục vụ phát sinh trong các UC miền khác, không phải khách tự cập nhật tiến độ. |
| Điều kiện tiên quyết | Khách có thông tin quyền với lượt/đơn cần xem; có kết nối. Với yêu cầu PENDING, có thông tin kiểm tra yêu cầu của mình; cơ chế xác minh cụ thể chưa chốt tại Q-C01/Q-C02. |
| Kết quả | Thành công: hiển thị dữ liệu được phép xem, tiến độ và tiền khớp dữ liệu đã ghi nhận; không thay đổi đơn. Thất bại: không trả dữ liệu không được phép; nếu không lấy được dữ liệu mới, không báo đó là trạng thái mới nhất. |
| Kịch bản chính | **M1.** Khách mở trang theo dõi đơn.<br>**M2.** Hệ thống kiểm tra quyền và nhận diện đúng lượt/đơn.<br>**M3.** Hệ thống hiển thị món, số lượng, ghi chú, giá đã chốt, tiến độ từng dòng và thông tin tiền; món hủy/đã trả còn dấu vết.<br>**M4.** Khi có dữ liệu cập nhật đã ghi nhận từ các miền, hệ thống phản ánh đúng tiến độ CONFIRMED → PREPARING → READY → SERVED, tình trạng đơn và tiền.<br>**M5.** Khách xem thông tin và kết thúc hoặc tiếp tục theo dõi ở M4. |
| Kịch bản phụ | A1 tại M2–M3: PENDING/kết quả duyệt; A2 tại M3–M4: món không thể phục vụ; A3 tại M3–M4: thanh toán riêng/chờ thanh toán. E1 tại M2: sai quyền/phiên cũ; E2 tại M3–M4: không lấy được cập nhật. |
| Ràng buộc phi chức năng | NFR-C01 cách ly; NFR-C02 HTTPS; NFR-C03 chính xác tiền; NFR-C07 dấu vết; NFR-C08 thông báo lỗi; NFR-C09, NFR-C10 hiển thị. Độ trễ cập nhật NFR-C11 còn TBD, không cam kết tức thời tuyệt đối. |

- **Kích hoạt:** Khách muốn biết kết quả yêu cầu hoặc tiến độ các món đã đặt.
- **A1 — tại M2–M3:** Đối tượng còn PENDING → hiển thị chờ duyệt, không dùng tiến độ pha chế thay thế PENDING. Nếu nhận kết quả duyệt/lưu chính thức thành công thì hiển thị đơn được phép xem ở M3; nếu hết hạn/hủy/lỗi, nêu kết quả để khách kiểm tra/gửi lại và kết thúc nhánh, không tự tạo đơn mới. Món hết trước duyệt làm từ chối cả lượt gửi theo TC-03.
- **A2 — tại M3–M4:** Món được báo không thể phục vụ → hiển thị lý do và chờ xử lý, không tự thay món. Khách có thể kết thúc lần xem và bắt đầu UC-C06 để xác nhận hủy; nếu tiếp tục xem thì trở lại M4. Đơn không được chốt khi còn món chờ xử lý.
- **A3 — tại M3–M4:** Có khoản thu riêng hoặc đơn chờ thanh toán → hiển thị phần đã trả, số còn nợ và giới hạn thao tác. PAID không thay thế SERVED; tiền chưa chốt vẫn ghi là tạm tính. Tiếp tục M4 hoặc kết thúc M5.
- **E1 — tại M2:** Sai quyền/lượt cũ không được phép → từ chối, không trả đơn lượt mới; kết thúc. Quyền xem lại chính lượt đã đóng chưa chốt tại Q-C05, không tự cấp lịch sử khách hàng.
- **E2 — tại M3–M4:** Lỗi tải/mất kết nối → thông báo không lấy được dữ liệu mới, không làm khách hiểu dữ liệu đang thấy chắc chắn là mới nhất; khi kết nối khôi phục, kiểm tra lại từ M2 hoặc kết thúc. Chưa quy định cơ chế WebSocket/polling trong luồng mục tiêu này.
- **Truy vết:** CN-04; FR-C04.1…FR-C04.7; QD-01, QD-06, QD-08…QD-10, QD-12; TC-06, TC-08, TC-09, TC-11, TC-18. **OPEN QUESTION:** Q-C01, Q-C02, Q-C05, Q-C06.

#### 4.2.5. UC-C05 — Điều chỉnh món đã đặt

| Trường | Nội dung |
|---|---|
| Use case ID | UC-C05 |
| Tên Use Case | Điều chỉnh món đã đặt |
| Tóm tắt | Khách sửa số lượng hoặc ghi chú dòng món chính thức khi đủ điều kiện; không thay món trực tiếp, không sửa PENDING khi chưa có quy định. |
| Tác nhân | Chính: ACT-C01 — Khách hàng; phụ: không có trong mô hình tích hợp. |
| Điều kiện tiên quyết | Khách có quyền với lượt/dòng cần sửa; đơn đang mở, dòng CONFIRMED, phần thao tác chưa trả; có kết nối. Kiểm tra lại tại thời điểm lưu để xử lý cạnh tranh với bắt đầu pha/thanh toán. |
| Kết quả | Thành công: lưu sửa một lần, giữ giá đã chốt, tổng tiền đúng; có người thực hiện/thời điểm/lý do và cập nhật cho bên liên quan. Thất bại xác định: yêu cầu sửa bị từ chối, không áp dụng thay đổi đó; cập nhật hợp lệ từ người khác vẫn được giữ. Mất phản hồi: kết quả chưa rõ. |
| Kịch bản chính | **M1.** Khách chọn dòng món và yêu cầu điều chỉnh.<br>**M2.** Hệ thống hiển thị số lượng, ghi chú và giá đã chốt.<br>**M3.** Khách nhập số lượng nguyên dương/ghi chú mới và thông tin lý do thay đổi để xác nhận.<br>**M4.** Hệ thống kiểm tra quyền, lượt, trạng thái món/đơn, phần chưa trả; nếu tăng số lượng thì kiểm tra món còn phục vụ.<br>**M5.** Hệ thống lưu thay đổi hợp lệ, giữ giá cũ, tính lại tiền và lưu dấu vết.<br>**M6.** Hệ thống hiển thị kết quả đã cập nhật và cập nhật thông tin cho pha chế liên quan sau lưu thành công. |
| Kịch bản phụ | A1 tại M3–M4: chỉ sửa ghi chú; A2 tại M3–M4: giảm số lượng; A3 tại M4: gửi lại cùng thao tác. E1 tại M4: trạng thái/quyền thay đổi; E2 tại M4: dữ liệu không hợp lệ hoặc món hết khi tăng; E3 tại M5–M6: lỗi lưu/mất phản hồi. |
| Ràng buộc phi chức năng | NFR-C01…NFR-C05 quyền, HTTPS, giá, chống trùng, đồng thời; NFR-C07 dấu vết; NFR-C08 phục hồi; NFR-C09, NFR-C10 hiển thị. |

- **Kích hoạt:** Khách muốn sửa số lượng/ghi chú của món đã được tiếp nhận.
- **A1 — tại M3–M4:** Chỉ đổi ghi chú → kiểm tra điều kiện sửa, số tiền giữ nguyên; tiếp tục M5.
- **A2 — tại M3–M4:** Giảm số lượng nhưng vẫn nguyên dương → giảm tiền tương ứng giá đã chốt, tiếp tục M5. Muốn bỏ toàn bộ dòng thì kết thúc không sửa, bắt đầu UC-C06; không tự diễn giải số lượng 0 là sửa hợp lệ.
- **A3 — tại M4:** Cùng mã thao tác đã áp dụng → trả kết quả hiện có, không áp dụng lần nữa; kết thúc.
- **E1 — tại M4:** Món đã PREPARING/READY/SERVED, đơn chờ thanh toán, phần đã trả hoặc quyền/lượt không hợp lệ → từ chối, thông báo điều kiện hiện tại; kết thúc, không ghi đè dữ liệu vừa thay đổi. Món chờ xử lý QD-08 không cấp quyền sửa trực tiếp; khách dùng UC-C06 nếu xác nhận hủy.
- **E2 — tại M4:** Số lượng sai hoặc tăng món không còn phục vụ → từ chối thay đổi, nêu lý do; khách sửa thì quay M2, hoặc kết thúc. Giảm số lượng/đổi ghi chú không tự bị cấm chỉ vì món hiện hết, nếu vẫn đáp ứng điều kiện sửa của QD-07.
- **E3 — tại M5–M6:** Lưu xác định thất bại → không báo thành công, không áp dụng sửa chưa lưu; kết thúc lỗi. Mất phản hồi → kiểm tra bằng mã thao tác, không tự gửi yêu cầu mới gây lặp; khi biết kết quả, hiển thị kết quả thực tế.
- **Truy vết:** CN-05; FR-C05.2…FR-C05.4, FR-C05.7…FR-C05.9; QD-01, QD-05…QD-07, QD-09, QD-10, QD-12; TC-07, TC-09, TC-10, TC-17. **OPEN QUESTION:** Q-C01, Q-C03, Q-C04, Q-C06; định dạng/cách thu lý do chưa chốt, không tự tạo danh mục lý do bắt buộc.

#### 4.2.6. UC-C06 — Hủy món hoặc yêu cầu hợp lệ

| Trường | Nội dung |
|---|---|
| Use case ID | UC-C06 |
| Tên Use Case | Hủy món hoặc yêu cầu hợp lệ |
| Tóm tắt | Khách hủy PENDING trước duyệt, hủy dòng CONFIRMED khi đơn mở, hoặc xác nhận hủy món không thể phục vụ theo QD-08. |
| Tác nhân | Chính: ACT-C01 — Khách hàng. Luồng dưới mô tả khách tự thao tác; quyền phục vụ hỗ trợ ghi nhận hủy theo QD-07 cần phối hợp miền nhân viên, không bị loại bỏ bởi hình con này. |
| Điều kiện tiên quyết | Có quyền với yêu cầu/dòng món và có kết nối. Luồng chính chọn dòng chính thức CONFIRMED của đơn mở, chưa trả; biến thể PENDING và chờ xử lý có điều kiện riêng A1/A2. |
| Kết quả | Thành công: yêu cầu/dòng được hủy hợp lệ, không phát sinh pha chế từ đối tượng đã hủy; dòng chính thức không tính tiền, vẫn có dấu vết. Thất bại xác định: không áp dụng hủy bị từ chối; không đảo ngược cập nhật hợp lệ của người khác. Mất phản hồi thì kết quả chưa rõ. |
| Kịch bản chính | **M1.** Khách chọn dòng món muốn hủy.<br>**M2.** Hệ thống hiển thị món, trạng thái và thông tin để khách xác nhận hủy.<br>**M3.** Khách xác nhận hủy với thông tin lý do thay đổi.<br>**M4.** Hệ thống kiểm tra lại quyền, lượt, đơn đang mở, dòng CONFIRMED và phần chưa trả.<br>**M5.** Hệ thống lưu hủy, người thực hiện/thời điểm/lý do, loại tiền dòng khỏi tổng, giữ dấu vết và ngăn đưa dòng hủy sang pha chế.<br>**M6.** Hệ thống thông báo kết quả, hiển thị tiền đã cập nhật và cập nhật cho bên liên quan sau lưu thành công. |
| Kịch bản phụ | A1 tại M1–M4: hủy PENDING; A2 tại M1–M4: xác nhận hủy món chờ xử lý; A3 tại M2–M3: không tiếp tục hủy; A4 tại M4: gửi lặp. E1 tại M4: không còn đủ điều kiện; E2 tại M5–M6: lỗi lưu/mất phản hồi. |
| Ràng buộc phi chức năng | NFR-C01…NFR-C05 quyền, HTTPS, tiền, chống trùng, đồng thời; NFR-C07 dấu vết món chính thức; NFR-C08 phục hồi; NFR-C09, NFR-C10 hiển thị. |

- **Kích hoạt:** Khách muốn bỏ yêu cầu/món hoặc xác nhận hủy món quán không thể phục vụ.
- **A1 — tại M1–M4:** Đối tượng là yêu cầu tạm → hệ thống hiển thị PENDING, khách xác nhận hủy; kiểm tra quyền và yêu cầu vẫn chưa duyệt. Nếu hợp lệ, ghi nhận hủy yêu cầu tạm, thông báo không còn chờ duyệt, kết thúc; không đòi có dòng món chính thức hoặc tạo hóa đơn. Nếu đã duyệt, chuyển E1, không tự áp dụng hủy hàng loạt vào đơn chính thức. Khách có thể xem lại trạng thái và bắt đầu yêu cầu hủy món phù hợp.
- **A2 — tại M1–M4:** Món được pha chế báo không thể phục vụ → hiển thị lý do và chờ xử lý; khách xác nhận hủy. Kiểm tra quyền, đơn và trạng thái chờ xử lý, cho hủy theo ngoại lệ QD-08 dù món trước đó đã đang pha; tiếp tục M5. Không tự thay món. Nếu muốn món khác, khách bắt đầu UC-C03 sau khi đủ điều kiện, giá hiện hành; đây không phải một giao dịch đổi món tự động.
- **A3 — tại M2–M3:** Khách không xác nhận → kết thúc không hủy, dữ liệu không bị thay đổi bởi thao tác này.
- **A4 — tại M4:** Cùng mã hủy đã được xử lý → trả kết quả hiện có, không trừ tiền/hủy lần thứ hai; kết thúc.
- **E1 — tại M4:** Sai quyền, PENDING đã duyệt/hết hạn, món đã bắt đầu pha không thuộc QD-08, đơn chờ thanh toán hoặc phần đã trả → từ chối, nêu điều kiện hiện tại; kết thúc. Không tự cho quản lý/thu ngân hủy sau pha chế và không hoàn tiền tự động. Nếu món hủy cạnh tranh với bắt đầu pha, chỉ chấp nhận thao tác còn hợp lệ tại thời điểm xử lý.
- **E2 — tại M5–M6:** Lưu xác định thất bại → không báo hủy thành công; kết thúc lỗi. Mất phản hồi → giữ kết quả chưa rõ và cho kiểm tra bằng cùng mã, không trừ tiền thêm khi gửi lại.
- **Điểm phối hợp:** Nếu toàn món bị hủy, việc kết thúc lượt không thu thuộc TV3 (QD-10/TC-12), không phải hậu điều kiện tự động của mỗi lần hủy trong UC này.
- **Truy vết:** CN-05; FR-C05.1, FR-C05.2, FR-C05.4…FR-C05.9; QD-01, QD-05…QD-10, QD-12; TC-07…TC-10, TC-17; TC-12 chỉ đối chiếu phối hợp đóng lượt. **OPEN QUESTION:** Q-C01, Q-C02, Q-C06.

#### 4.2.7. UC-B01 — Tiếp nhận và cập nhật tiến độ pha chế

| Trường | Nội dung |
|---|---|
| Use case ID | UC-B01 |
| Tên Use Case | Tiếp nhận và cập nhật tiến độ pha chế |
| Tóm tắt | Nhân viên pha chế xem dòng món đã được duyệt, đánh dấu bắt đầu và hoàn tất để các bên biết đúng tiến độ. |
| Tác nhân | **Chính:** Nhân viên pha chế. **Phụ:** Không có; khách và phục vụ nhận kết quả cập nhật qua các chức năng tương ứng. |
| Điều kiện tiên quyết | Nhân viên đã đăng nhập, phiên còn hiệu lực và có vai trò pha chế. Yêu cầu đã được duyệt, dòng món đã lưu chính thức và đang `CONFIRMED` hoặc `PREPARING`. |
| Kết quả | **Thành công:** dòng món được lưu ở `READY`, xuất hiện trong hàng chờ giao và tiến độ được công bố. **Lỗi lưu:** giữ trạng thái đã lưu gần nhất, không hoàn tác các bước thành công trước đó. **Mất kết nối:** kết quả có thể đã được lưu; hệ thống báo chưa xác định và cho kiểm tra lại bằng mã yêu cầu. |
| Kịch bản chính | 1. Nhân viên pha chế mở hàng chờ KDS.<br>2. Hệ thống hiển thị các dòng món chính thức ở `CONFIRMED`/`PREPARING`, gồm bàn, món, số lượng, ghi chú và trạng thái.<br>3. Nhân viên chọn một dòng `CONFIRMED` và yêu cầu bắt đầu pha chế.<br>4. Hệ thống kiểm tra phiên, vai trò và trạng thái hiện tại của dòng món.<br>5. Hệ thống ghi nhận dòng món ở `PREPARING` và hiển thị kết quả.<br>6. Sau khi pha chế xong, nhân viên chọn hoàn tất dòng món.<br>7. Hệ thống kiểm tra lại phiên, vai trò và trạng thái `PREPARING`.<br>8. Hệ thống ghi nhận dòng món ở `READY`.<br>9. Hệ thống cập nhật tiến độ cho khách, đưa món vào hàng chờ giao và kết thúc Use Case. |
| Kịch bản phụ | **2a.** Không có dòng cần pha: hiển thị hàng chờ trống; kết thúc.<br>**3a.** Món không thể phục vụ trước khi bắt đầu: thực hiện UC-B02; khi báo thành công, kết thúc UC-B01 cho dòng đó ở Chờ xử lý.<br>**3b.** Dòng được chọn đang `PREPARING`: chuyển tới bước 6, không yêu cầu bắt đầu lại.<br>**4a.** Dòng không còn `CONFIRMED`: từ chối, hiển thị trạng thái hiện hành; quay về bước 2.<br>**6a.** Nhân viên rời màn hình: giữ `PREPARING`; lần sau quay về bước 2 và áp dụng nhánh 3b.<br>**6b.** Món không thể phục vụ trong khi pha: thực hiện UC-B02; khi báo thành công, kết thúc UC-B01 cho dòng đó ở Chờ xử lý.<br>**7a.** Dòng không còn `PREPARING`: từ chối, hiển thị trạng thái hiện hành; quay về bước 2. |
| Ràng buộc phi chức năng | NFR-B01, NFR-B02, NFR-B03, NFR-B04, NFR-B05, NFR-B06, NFR-B08, NFR-B09. |

**Kích hoạt:** Nhân viên pha chế mở KDS hoặc nhận thông báo có món mới.

**Luồng ngoại lệ:**

- **4b/7b — Phiên không hợp lệ hoặc sai quyền:** từ chối thao tác, yêu cầu đăng nhập lại nếu cần; không đổi trạng thái.
- **5a/8a — Không lưu được:** thông báo thất bại; không phát trạng thái thành công đến các bên.
- **5b/8b — Mất kết nối, chưa rõ kết quả:** hiển thị “Chưa xác định kết quả”, cho phép tải lại/kiểm tra; gửi lại cùng mã yêu cầu không tạo cập nhật trùng.

**Quy tắc và truy vết:** CN-06; QD-02, QD-06, QD-07, QD-12; TC-06, TC-07, TC-17; SCR-B01, SCR-B02, SCR-B06. UC-B02 mở rộng UC-B01 khi món không thể phục vụ.

#### 4.2.8. UC-B02 — Báo món không thể phục vụ

| Trường | Nội dung |
|---|---|
| Use case ID | UC-B02 |
| Tên Use Case | Báo món không thể phục vụ |
| Tóm tắt | Nhân viên pha chế ghi nhận lý do một dòng món chính thức không thể làm để khách biết và quyết định hủy hoặc đặt món khác. |
| Tác nhân | **Chính:** Nhân viên pha chế. **Phụ:** Khách hàng nhận thông báo; xử lý hủy/đặt mới thuộc miền khách hàng. |
| Điều kiện tiên quyết | Nhân viên đã đăng nhập đúng vai trò. Dòng món đang `CONFIRMED` hoặc `PREPARING`; đơn chưa chốt thanh toán. |
| Kết quả | **Thành công:** lý do và dấu vết thao tác được ghi nhận; dòng món ở Chờ xử lý; khách được thông báo; đơn chưa thể chốt thanh toán. **Thất bại:** trạng thái và số tiền không đổi; không gửi thông báo “không thể phục vụ” như đã thành công. |
| Kịch bản chính | 1. Nhân viên pha chế chọn dòng món không thể thực hiện.<br>2. Hệ thống hiển thị chức năng báo không thể phục vụ và yêu cầu nhập lý do.<br>3. Nhân viên nhập lý do và xác nhận.<br>4. Hệ thống kiểm tra lý do không trống, phiên, vai trò và trạng thái hiện tại.<br>5. Hệ thống ghi nhận người thực hiện, thời điểm, lý do và chuyển dòng món sang Chờ xử lý.<br>6. Hệ thống thông báo cho khách, thể hiện dòng món cần xử lý và ngăn chốt thanh toán khi dòng này chưa được giải quyết.<br>7. Hệ thống thông báo thành công cho nhân viên và kết thúc Use Case. |
| Kịch bản phụ | **3a.** Quay lại: không thay đổi dữ liệu, trở về màn hình trước.<br>**4a.** Lý do rỗng/khoảng trắng: yêu cầu nhập lại, quay bước 3.<br>**4b.** Dòng món không còn CONFIRMED/PREPARING: từ chối, trả trạng thái hiện hành; kết thúc.<br>**Sau bước 7:** UC-B02 đã kết thúc. Khách xác nhận hủy qua UC-C06; nếu muốn món khác và còn quyền thì thực hiện UC-C03 hoặc UC-C02 theo tình trạng lượt; không tự thay món. |
| Ràng buộc phi chức năng | NFR-B01, NFR-B02, NFR-B03, NFR-B04, NFR-B05, NFR-B06, NFR-B08, NFR-B09. |

**Kích hoạt:** Trong khi xem hoặc xử lý một dòng món, nhân viên pha chế xác định món không thể phục vụ.

**Luồng ngoại lệ:**

- **4c — Sai quyền/phiên hết hiệu lực:** từ chối và không lưu lý do.
- **5a — Lỗi lưu:** giữ trạng thái trước đó, không báo khách như đã thành công.
- **5b — Mất kết nối, chưa rõ kết quả:** yêu cầu kiểm tra lại; gửi lại cùng mã không tạo lần báo trùng.

**Quy tắc và truy vết:** CN-07; QD-02, QD-06, QD-08, QD-12; TC-08, TC-17; SCR-B03, SCR-B06. Quan hệ `«extend»` UC-B01 tại điều kiện món không thể phục vụ.

#### 4.2.9. UC-B03 — Xác nhận giao nước

| Trường | Nội dung |
|---|---|
| Use case ID | UC-B03 |
| Tên Use Case | Xác nhận giao nước |
| Tóm tắt | Nhân viên phục vụ xem món đã pha xong, giao đúng bàn và xác nhận để dòng món chuyển sang đã giao, không còn trong hàng chờ. |
| Tác nhân | **Chính:** Nhân viên phục vụ. **Phụ:** Không có. |
| Điều kiện tiên quyết | Nhân viên đã đăng nhập, phiên còn hiệu lực và có vai trò phục vụ. Dòng món đang `READY`. |
| Kết quả | **Thành công:** dòng món ở `SERVED`, lưu người/thời điểm xác nhận, không còn trong hàng chờ giao và khách thấy đã giao. **Thất bại:** dòng món không bị chuyển sai hoặc xác nhận lần hai. |
| Kịch bản chính | 1. Nhân viên phục vụ mở hàng chờ giao.<br>2. Hệ thống hiển thị các dòng `READY` kèm bàn, món, số lượng và ghi chú cần thiết.<br>3. Nhân viên chọn một dòng, đối chiếu và giao món thực tế đến đúng bàn.<br>4. Nhân viên yêu cầu xác nhận đã giao.<br>5. Hệ thống hiển thị thông tin dòng món để nhân viên xác nhận lần cuối.<br>6. Nhân viên xác nhận.<br>7. Hệ thống kiểm tra phiên, vai trò và trạng thái hiện tại vẫn là `READY`.<br>8. Hệ thống ghi nhận `SERVED`, người và thời điểm xác nhận.<br>9. Hệ thống loại dòng khỏi hàng chờ giao, cập nhật tiến độ khách và thông báo thành công. |
| Kịch bản phụ | **2a.** Hàng chờ trống: hệ thống hiển thị không có món chờ giao; kết thúc.<br>**5a.** Nhân viên nhận ra sai bàn/món: đóng xác nhận, không đổi trạng thái; quay về bước 2.<br>**7a.** Dòng đã được người khác xác nhận hoặc không còn `READY`: hệ thống từ chối, hiển thị trạng thái hiện hành và làm mới hàng chờ; kết thúc. |
| Ràng buộc phi chức năng | NFR-B01, NFR-B02, NFR-B03, NFR-B04, NFR-B05, NFR-B06, NFR-B07, NFR-B08, NFR-B09. |

**Kích hoạt:** Nhân viên phục vụ mở hàng chờ giao hoặc nhận thông báo có món `READY`.

**Luồng ngoại lệ:**

- **7b — Pha chế hoặc vai trò khác xác nhận giao:** hệ thống từ chối do sai quyền.
- **8a — Lỗi lưu:** không hiển thị thành công, dòng vẫn được đối chiếu theo trạng thái thực tế.
- **8b — Mất kết nối, chưa rõ kết quả:** báo chưa xác định và cho tải lại; gửi lại cùng mã không ghi `SERVED` lần hai.

**Quy tắc và truy vết:** CN-08; QD-02, QD-06, QD-12; TC-06, TC-17; SCR-B04, SCR-B05, SCR-B06.

#### 4.2.10. UC-S01 — Duyệt yêu cầu đầu và mở lượt phục vụ

| Trường | Nội dung |
|---|---|
| Use case ID | UC-S01 |
| Tên Use Case | Duyệt yêu cầu đầu và mở lượt phục vụ |
| Tóm tắt | Phục vụ xác minh khách thực, duyệt yêu cầu đầu để mở một lượt và tạo đơn chính thức. |
| Tác nhân | Chính: Nhân viên phục vụ. Phụ: Khách hàng nhận kết quả. Pha chế tiếp nhận món ở UC-B01 sau commit. |
| Điều kiện tiên quyết | Phục vụ đã đăng nhập đúng quyền; bàn hợp lệ, chưa có lượt mở; có yêu cầu PENDING cần xử lý. Kiểm tra lại quyền, bàn/lượt, trạng thái và món khi duyệt. |
| Kết quả | Thành công: một lượt và một đơn được lưu chính thức, giữ giá khách đã xác nhận; dòng món CONFIRMED chỉ xuống KDS sau commit. Thất bại đã xác định: không tạo dữ liệu chính thức từ thao tác lỗi. Mất phản hồi: chưa rõ kết quả, kiểm tra cùng mã. |
| Kịch bản chính | 1. POS hiển thị yêu cầu chờ duyệt.<br>2. Phục vụ xác minh có khách thực tại bàn.<br>3. Phục vụ xem món, số lượng, ghi chú và chọn duyệt.<br>4. Hệ thống kiểm tra lại quyền, yêu cầu còn PENDING/chưa hết hạn, bàn chưa có lượt mở và toàn bộ món khả dụng.<br>5. Hệ thống lưu lượt/đơn, giá đã xác nhận và cập nhật bàn trong giao dịch nhất quán.<br>6. Sau commit thành công, thông báo tiếp nhận chính thức và phát món CONFIRMED xuống KDS; kết thúc. |
| Kịch bản phụ | 3a. Khách hủy/rời bàn trước duyệt: từ chối/hủy yêu cầu còn hợp lệ, báo kết quả; không tạo đơn.<br>4a. Có món hết: từ chối cả lượt gửi, nêu món/lý do để khách điều chỉnh; không nhận một phần.<br>4b. Yêu cầu hết hạn/đã hủy/đã duyệt hoặc bàn đã có lượt: từ chối thao tác lỗi thời, trả trạng thái hiện tại; không tạo lượt thứ hai.<br>5a. Hai người cùng duyệt: chỉ một kết quả hợp lệ; yêu cầu lặp nhận kết quả đã có.<br>5b. Lưu PostgreSQL thất bại: rollback, không xóa dữ liệu tạm trước commit, không phát KDS; cho thử lại theo trạng thái thực tế.<br>5c. Mất phản hồi: kiểm tra cùng mã, không kết luận chưa lưu và không tạo yêu cầu mới mù quáng. |
| Ràng buộc phi chức năng | NFR-SEC-01, NFR-INT-01, NFR-ACC-01, NFR-REL-01; NFR-PER-01 là mục tiêu đề xuất. QD-01/QD-04/QD-05/QD-12; TC-02/TC-03/TC-19. |

#### 4.2.11. UC-S02 — Quản lý danh mục bàn và mã QR

| Trường | Nội dung |
|---|---|
| Use case ID | UC-S02 |
| Tên Use Case | Quản lý danh mục bàn và mã QR |
| Tóm tắt | Quản lý tạo/cập nhật bàn và mã QR nhận diện đúng bàn. |
| Tác nhân | Chính: Quản lý. |
| Điều kiện tiên quyết | Quản lý đã đăng nhập, tài khoản còn hiệu lực và có quyền quản lý bàn/QR. |
| Kết quả | Thành công: danh mục bàn được lưu, có QR để tải/in; thất bại: giữ dữ liệu đã lưu gần nhất và báo nguyên nhân. |
| Kịch bản chính | 1. Quản lý mở danh mục bàn/QR.<br>2. Hệ thống hiển thị bàn, khu vực, tình trạng và QR.<br>3. Quản lý chọn thêm bàn, nhập tên/khu vực và xác nhận.<br>4. Hệ thống kiểm tra quyền và tên bàn không trùng trong cùng khu vực.<br>5. Hệ thống lưu bàn, tạo QR định danh liên kết trang đặt món.<br>6. Hiển thị bàn/QR đã lưu và cho tải QR; kết thúc. |
| Kịch bản phụ | 3a. Chỉnh thông tin hoặc tạo lại QR: chọn bàn, nhập thay đổi, kiểm tra và lưu như bước 4–6.<br>3b. Ngừng sử dụng bàn: chỉ chấp nhận khi không còn lượt mở; bàn còn khách bị từ chối. QR bàn đã ngừng dùng không cho đặt mới.<br>4a. Dữ liệu không hợp lệ: báo lỗi để sửa, không lưu.<br>5a. Lỗi lưu: không báo thành công, giữ dữ liệu đã lưu gần nhất. |
| Ràng buộc phi chức năng | NFR-SEC-01, NFR-INT-01; QD-01/QD-02; TC-01/TC-14. |

#### 4.2.12. UC-S03 — Kiểm tra và chốt hóa đơn

| Trường | Nội dung |
|---|---|
| Use case ID | UC-S03 |
| Tên Use Case | Kiểm tra và chốt hóa đơn |
| Tóm tắt | Phục vụ kiểm tra đơn và chốt hóa đơn toàn bộ phần chưa trả khi khách yêu cầu tính tiền. |
| Tác nhân | Chính: Nhân viên phục vụ. Khách yêu cầu tính tiền/đối chiếu trực tiếp với nhân viên ngoài phần mềm; không thêm actor phụ trực tiếp trong UC này. |
| Điều kiện tiên quyết | Phục vụ có phiên/quyền hợp lệ; đơn Đang mở. Điều kiện giao món, món Chờ xử lý và số tiền được kiểm tra lại trước chốt. |
| Kết quả | Thành công: hóa đơn Chờ thu, đơn Chờ thanh toán; khóa gọi thêm/sửa/hủy. Không đủ điều kiện: từ chối chốt, không ghi khoản thu. |
| Kịch bản chính | 1. Khách yêu cầu tính tiền.<br>2. Phục vụ mở đơn của lượt trên POS.<br>3. Hệ thống hiển thị món, số lượng, giá đã chốt, món hủy, khoản đã thu và phần còn phải trả.<br>4. Phục vụ đối chiếu và chọn chốt toàn bộ.<br>5. Hệ thống kiểm tra mọi món tính tiền được chọn đã SERVED, không có món Chờ xử lý, có số tiền cần thu; không phân bổ trùng món đã thuộc hóa đơn chờ/đã thu.<br>6. Lưu hóa đơn Chờ thu, đưa đơn sang Chờ thanh toán và khóa gọi thêm/sửa/hủy.<br>7. Hiển thị hóa đơn; kết thúc mục tiêu chốt, chưa ghi nhận đã thu. |
| Kịch bản phụ | 5a. Còn món CONFIRMED/PREPARING/READY: từ chối chốt toàn bộ, nêu món chưa giao.<br>5b. Còn món Chờ xử lý: từ chối chốt cho đến khi xử lý xong.<br>5c. Không có số tiền cần thu: không tạo giao dịch thu; lượt rỗng/toàn món hủy xử lý nhánh kết thúc không thu tại UC-S05.<br>6a. Khách gọi thêm/sửa/hủy trong thời gian chốt: từ chối; nếu muốn mở lại trước thu, phục vụ thực hiện UC-S06.<br>6b. Cập nhật đồng thời/lỗi lưu/mất phản hồi: kiểm tra trạng thái, không tạo hóa đơn trùng hoặc báo thành công sai; tra cứu cùng mã khi chưa rõ. |
| Ràng buộc phi chức năng | NFR-INT-01, NFR-ACC-01, NFR-REL-01; QD-08/QD-09/QD-10/QD-12; TC-08/TC-09/TC-17. |

#### 4.2.13. UC-S04 — Tách hóa đơn theo món/số lượng

| Trường | Nội dung |
|---|---|
| Use case ID | UC-S04 |
| Tên Use Case | Tách hóa đơn theo món/số lượng |
| Tóm tắt | Phục vụ chọn phần món/số lượng đã giao để tạo và chốt hóa đơn riêng, giữ lịch sử đầy đủ của đơn. |
| Tác nhân | Chính: Nhân viên phục vụ. Khách nêu phần muốn trả riêng cho nhân viên ngoài phần mềm; không trực tiếp thao tác POS trong UC này. |
| Điều kiện tiên quyết | Phục vụ có phiên/quyền hợp lệ; lượt còn mở, đơn Đang mở hoặc Chờ thanh toán. Chỉ phần được chọn phải SERVED; không có món Chờ xử lý. Món/số lượng chưa thuộc hóa đơn chờ/đã thu mới được phân bổ. |
| Kết quả | Thành công: hóa đơn riêng Chờ thu với món, số lượng, giá đã chốt và tiền tương ứng; đơn Chờ thanh toán, khóa gọi thêm/sửa/hủy. Chưa thu thì chưa giảm khoản phải trả và không xóa/giảm lịch sử dòng món gốc. Thất bại: không áp dụng phân bổ không hợp lệ. |
| Kịch bản chính | 1. Khách yêu cầu trả riêng.<br>2. Phục vụ mở chức năng tách hóa đơn từ đơn của lượt.<br>3. Hệ thống hiển thị bảng món, số lượng tổng/đã trả/đang phân bổ, phần khả dụng và giá đã chốt; món chưa SERVED không cho chọn.<br>4. Phục vụ chọn món và số lượng nguyên dương, kiểm tra tiền rồi xác nhận.<br>5. Hệ thống kiểm tra lại quyền/trạng thái, phần chọn SERVED, không có món Chờ xử lý, số lượng không vượt khả dụng và không phân bổ trùng.<br>6. Lưu hóa đơn riêng Chờ thu và chi tiết phân bổ, giữ giá cũ; đơn Chờ thanh toán, khóa gọi thêm/sửa/hủy.<br>7. Hiển thị hóa đơn riêng để thực hiện UC-S05 sau khi nhân viên kiểm tra tiền; kết thúc. |
| Kịch bản phụ | 4a. Không chọn món, số lượng 0/âm/không nguyên hoặc vượt khả dụng: báo lỗi, quay bước 3; không tạo hóa đơn.<br>4b. Chọn toàn bộ phần còn lại: có thể thực hiện UC-S03 thay cho tách riêng; không tạo hai hóa đơn cho cùng phần món.<br>5a. Hai người cùng tách/thu: thao tác lỗi thời bị từ chối, tải lại phần khả dụng.<br>5b. Món khác trong đơn chưa pha xong không cản trở tách phần đã SERVED; nhưng món Chờ xử lý vẫn ngăn chốt theo QD-08/QD-10.<br>6a. Lỗi lưu/mất phản hồi: không báo chốt thành công sai; kiểm tra cùng mã trước thử lại.<br>7a. Khách đổi ý khi chưa thu: UC-S06 hủy hóa đơn chờ, giải phóng phân bổ chưa thu và mở lại phần chưa trả. |
| Ràng buộc phi chức năng | NFR-INT-01, NFR-ACC-01, NFR-REL-01; NFR-USA-01 là mục tiêu giao diện đề xuất. QD-08/QD-09/QD-10/QD-12; TC-17/TC-18. |

#### 4.2.14. UC-S05 — Xác nhận thu tiền và kết thúc lượt phục vụ

| Trường | Nội dung |
|---|---|
| Use case ID | UC-S05 |
| Tên Use Case | Xác nhận thu tiền và kết thúc lượt phục vụ |
| Tóm tắt | Phục vụ xác minh tiền mặt/chuyển khoản thực tế rồi ghi nhận thu; chỉ đóng lượt khi đủ điều kiện QD-10. |
| Tác nhân | Chính: Nhân viên phục vụ. Phụ: Khách hàng nhận thông tin thanh toán. |
| Điều kiện tiên quyết | Luồng thu tiền: phục vụ có quyền; hóa đơn toàn bộ/riêng đã chốt và Chờ thu, số tiền > 0. Nhánh kết thúc không thu cho lượt rỗng/toàn món hủy có điều kiện riêng, không yêu cầu hóa đơn tiền dương. |
| Kết quả | Thành công: khoản thu được lưu một lần với hóa đơn, số tiền, phương thức, người thu, thời điểm; hóa đơn Đã thu. Chưa đủ điều kiện đóng: đơn trở lại Đang mở, giữ phần đã trả. Đủ điều kiện: đơn Đã thanh toán, kết thúc lượt và bàn Trống. Lỗi lưu đã xác định: không công bố thành công; mất phản hồi: chưa rõ kết quả, không khẳng định chưa ghi nhận. |
| Kịch bản chính | 1. POS hiển thị hóa đơn Chờ thu và số tiền.<br>2. Nhân viên xác định phương thức tiền mặt hoặc chuyển khoản qua thông tin VietQR.<br>3. Khách thanh toán; VietQR không tự xác nhận giao dịch ngân hàng.<br>4. Nhân viên kiểm tra thực tế đã nhận đủ tiền.<br>5. Nhân viên gửi xác nhận thu.<br>6. Hệ thống kiểm tra quyền, hóa đơn/trạng thái và cùng mã yêu cầu; lưu nguyên tử khoản thu, phương thức, người thu, thời điểm, cập nhật hóa đơn Đã thu.<br>7. Nếu chưa đủ điều kiện đóng, đơn trở lại Đang mở; phần đã trả giữ trong lịch sử và không sửa/thu lại.<br>8. Chỉ khi mọi món chưa hủy đã SERVED/trả hết và không còn yêu cầu/món Chờ xử lý, xác nhận phần cuối đồng thời chuyển đơn Đã thanh toán, kết thúc lượt, bàn Trống; quyền thao tác của lượt cũ mất hiệu lực.<br>9. Hiển thị kết quả, doanh thu tính theo thời điểm thực thu; kết thúc. |
| Kịch bản phụ | 4a. Chưa nhận đủ tiền: giữ hóa đơn Chờ thu, không xác nhận thu.<br>5a. Gửi lặp cùng mã: trả kết quả đã có, không tạo khoản thu thứ hai.<br>6a. Lỗi lưu đã xác định: giữ dữ liệu đã lưu gần nhất, không báo thành công.<br>6b. Mất kết nối/chưa rõ kết quả: báo chưa xác định; kiểm tra cùng mã khi có kết nối trước khi gửi lại, không thu tiền lại mù quáng.<br>8a. Lượt rỗng/toàn món hủy: phục vụ yêu cầu kết thúc không thu; hệ thống kiểm tra điều kiện, kết thúc lượt, bàn Trống; đơn nếu có Đã hủy, không tạo doanh thu/số đơn đã thanh toán.<br>8b. Còn món/yêu cầu cần xử lý hoặc chưa trả hết: không đóng lượt; giữ lịch sử và cho tiếp tục theo quyền. |
| Ràng buộc phi chức năng | NFR-SEC-01, NFR-SEC-02, NFR-INT-01, NFR-ACC-01, NFR-REL-01; QD-10/QD-11/QD-12; TC-10/TC-11/TC-12/TC-17/TC-18. |

#### 4.2.15. UC-S06 — Hủy hóa đơn chờ và mở lại đơn

| Trường | Nội dung |
|---|---|
| Use case ID | UC-S06 |
| Tên Use Case | Hủy hóa đơn chờ và mở lại đơn |
| Tóm tắt | Phục vụ hủy hóa đơn chưa thu để khách có quyền tiếp tục thao tác phần chưa trả. |
| Tác nhân | Chính: Nhân viên phục vụ. Khách đề nghị tiếp tục sử dụng với nhân viên ngoài phần mềm; không tự thao tác mở lại đơn trên POS. |
| Điều kiện tiên quyết | Phiên/quyền phục vụ hợp lệ; đơn Chờ thanh toán; hóa đơn cần hủy chưa được xác nhận thu thành công. |
| Kết quả | Thành công: hóa đơn chờ bị hủy, phân bổ chưa thu được giải phóng; đơn trở lại Đang mở; chỉ khôi phục thao tác phần chưa trả cho khách còn quyền với lượt. Khoản đã thu không bị sửa/hủy. Thất bại: từ chối nếu đã thu hoặc trạng thái không còn hợp lệ. |
| Kịch bản chính | 1. Khách yêu cầu mở lại trước thu tiền.<br>2. Phục vụ chọn hủy hóa đơn chờ/mở lại đơn.<br>3. Hệ thống hiển thị thông tin để xác nhận.<br>4. Phục vụ xác nhận.<br>5. Hệ thống kiểm tra lại quyền và hóa đơn vẫn chưa thu, hủy hóa đơn chờ, mở lại phần chưa trả.<br>6. Cập nhật cho khách đang có quyền tham gia lượt; không cấp quyền mới chỉ vì biết QR.<br>7. Hiển thị đơn Đang mở; lần chốt tiếp theo tính từ dữ liệu/giá đã ghi nhận và các khoản đã thu; kết thúc. |
| Kịch bản phụ | 4a. Hủy thao tác: kết thúc không thay đổi.<br>5a. Khoản thu đã được ghi nhận trước: từ chối hủy/mở lại phần đã trả; không hoàn tiền tự động.<br>5b. Lỗi lưu/cập nhật đồng thời: giữ dữ liệu đã lưu gần nhất, trả trạng thái hiện hành; mất phản hồi thì kiểm tra cùng mã. |
| Ràng buộc phi chức năng | NFR-SEC-01, NFR-INT-01, NFR-ACC-01, NFR-REL-01; QD-10/QD-12; TC-09/TC-17. |

#### 4.2.16. UC-A01 — Đăng nhập hệ thống

| Trường | Nội dung |
|---|---|
| Use case ID | UC-A01 |
| Tên Use Case | Đăng nhập hệ thống |
| Tóm tắt | Người dùng nội bộ xác thực bằng tài khoản được cấp để truy cập chức năng đúng vai trò. |
| Tác nhân | Chính: Quản lý, Nhân viên phục vụ, Nhân viên pha chế. Phụ: không có trong ranh giới hệ thống hiện tại; xác thực là thành phần nội bộ. |
| Điều kiện tiên quyết | Người dùng có tài khoản; hệ thống đang hoạt động và có thể kết nối dịch vụ xác thực. |
| Kết quả | Thành công: tạo phiên hợp lệ gắn với một tài khoản và vai trò. Thất bại: không tạo phiên, không cấp quyền. |
| Kịch bản chính | 1. Actor mở trang đăng nhập. 2. Hệ thống hiển thị form tên đăng nhập và mật khẩu. 3. Actor nhập thông tin và gửi. 4. Hệ thống kiểm tra thông tin, trạng thái tài khoản và vai trò. 5. Hệ thống tạo phiên xác thực. 6. Hệ thống chuyển Actor đến giao diện phù hợp vai trò. |
| Kịch bản phụ | 3a. Thiếu trường bắt buộc: hệ thống yêu cầu nhập đủ, quay lại bước 2. 4a. Sai tên đăng nhập/mật khẩu: thông báo không đăng nhập được, không tạo phiên; quay lại bước 2. 4b. Tài khoản bị khóa: từ chối đăng nhập; quay lại bước 2. |
| Ràng buộc phi chức năng | NFR-A01, NFR-A02, NFR-A03, NFR-A08. |

**Kích hoạt:** Actor cần sử dụng chức năng nội bộ của quán.<br>
**QD liên quan:** QD-02.<br>
**Hậu điều kiện:** Phiên chỉ chứa đúng một vai trò; mọi API tiếp theo vẫn phải kiểm tra quyền ở backend.<br>
**Ngoại lệ:** Dịch vụ xác thực không phản hồi: hiển thị lỗi hệ thống, không tạo phiên giả.<br>
**Truy vết:** CN-10; QD-02; TC-13; SCR-01.

#### 4.2.17. UC-A02 — Đăng xuất hệ thống

| Trường | Nội dung |
|---|---|
| Use case ID | UC-A02 |
| Tên Use Case | Đăng xuất hệ thống |
| Tóm tắt | Người dùng kết thúc phiên làm việc hiện tại để phiên đó không thể tiếp tục thao tác. |
| Tác nhân | Chính: Quản lý, Nhân viên phục vụ, Nhân viên pha chế. |
| Điều kiện tiên quyết | Actor đang có phiên đăng nhập hợp lệ. |
| Kết quả | Thành công: phiên hiện tại bị vô hiệu hóa và giao diện trở về đăng nhập. Thất bại: hệ thống thông báo lỗi; không khẳng định đã đăng xuất nếu chưa vô hiệu hóa phiên phía server. |
| Kịch bản chính | 1. Actor chọn chức năng Đăng xuất. 2. Hệ thống yêu cầu kết thúc phiên hiện tại. 3. Actor xác nhận nếu giao diện có bước xác nhận. 4. Hệ thống vô hiệu hóa phiên/token phía server. 5. Hệ thống xóa thông tin phiên ở client và chuyển về trang đăng nhập. |
| Kịch bản phụ | 1a. Actor hủy thao tác: hệ thống giữ nguyên phiên, quay lại màn hình trước. 4a. Phiên đã hết hạn: hệ thống xóa trạng thái client và chuyển về đăng nhập; thông báo phiên đã hết hạn. |
| Ràng buộc phi chức năng | NFR-A02, NFR-A03, NFR-A08. |

**Kích hoạt:** Actor kết thúc ca hoặc rời thiết bị.<br>
**QD liên quan:** QD-02.<br>
**Hậu điều kiện:** Yêu cầu dùng phiên cũ phải bị từ chối; lịch sử giao dịch đã lưu không bị xóa.<br>
**Ngoại lệ:** Không liên lạc được server: không thông báo đăng xuất thành công cho đến khi trạng thái phiên được xác nhận; hướng dẫn thử lại.<br>
**Truy vết:** CN-10; QD-02; TC-13; SCR-01.

#### 4.2.18. UC-A03 — Quản lý thực đơn và giá bán

| Trường | Nội dung |
|---|---|
| Use case ID | UC-A03 |
| Tên Use Case | Quản lý thực đơn và giá bán |
| Tóm tắt | Quản lý xem, tạo, cập nhật thông tin món, giá bán và tình trạng phục vụ. |
| Tác nhân | Chính: Quản lý. |
| Điều kiện tiên quyết | Quản lý đã đăng nhập; tài khoản còn hiệu lực và có quyền quản trị thực đơn. |
| Kết quả | Thành công: thông tin món được lưu và hiển thị đúng. Thất bại: dữ liệu cũ được giữ nguyên, hiển thị nguyên nhân. |
| Kịch bản chính | 1. Quản lý mở Quản lý thực đơn. 2. Hệ thống hiển thị danh sách món và trạng thái. 3. Quản lý chọn thêm món hoặc chọn một món để cập nhật. 4. Hệ thống hiển thị form gồm tên, nhóm, mô tả, giá VND và tình trạng. 5. Quản lý nhập/chỉnh sửa dữ liệu. 6. Hệ thống kiểm tra trường bắt buộc, giá nguyên dương và quyền. 7. Hệ thống lưu thay đổi. 8. Hệ thống thông báo thành công và tải lại danh sách. |
| Kịch bản phụ | 3a. Quản lý chọn ngừng bán/tạm hết: hệ thống xác nhận lựa chọn, lưu trạng thái và loại món khỏi khả năng đặt mới theo quy tắc. 6a. Giá bằng 0, âm hoặc không nguyên: báo lỗi tại trường giá, quay lại bước 5. 6b. Thiếu tên/nhóm: yêu cầu bổ sung, quay lại bước 5. |
| Ràng buộc phi chức năng | NFR-A02, NFR-A04, NFR-A05, NFR-A08, NFR-A10. |

**Kích hoạt:** Quán thêm món, đổi thông tin/giá hoặc cập nhật tình trạng còn/hết/ngừng bán.<br>
**QD liên quan:** QD-02, QD-03, QD-05, QD-12.<br>
**Hậu điều kiện:** Giá snapshot trong đơn cũ không đổi; món đã phát sinh giao dịch không bị xóa vật lý.<br>
**Ngoại lệ:** Hai quản lý cập nhật cùng món: hệ thống phát hiện dữ liệu đã thay đổi và yêu cầu tải lại trước khi ghi đè. Lỗi lưu: không thông báo thành công.<br>
**Truy vết:** CN-11; QD-03/QD-05/QD-12; TC-03/TC-04/TC-14/TC-17; SCR-02.

#### 4.2.19. UC-A04 — Quản lý tài khoản và phân quyền

| Trường | Nội dung |
|---|---|
| Use case ID | UC-A04 |
| Tên Use Case | Quản lý tài khoản và phân quyền |
| Tóm tắt | Quản lý cấp tài khoản, gán một vai trò, cập nhật vai trò hoặc khóa tài khoản nhân viên. |
| Tác nhân | Chính: Quản lý. |
| Điều kiện tiên quyết | Quản lý đã đăng nhập và có quyền quản lý tài khoản. |
| Kết quả | Thành công: tài khoản được tạo/cập nhật theo dữ liệu hợp lệ. Thất bại: không thay đổi dữ liệu. |
| Kịch bản chính | 1. Quản lý mở Quản lý tài khoản. 2. Hệ thống hiển thị danh sách tài khoản và vai trò. 3. Quản lý chọn Tạo mới hoặc một tài khoản hiện có. 4. Hệ thống hiển thị form thông tin và vai trò. 5. Quản lý nhập tên đăng nhập, thông tin cần thiết và chọn đúng một vai trò; hoặc chọn khóa tài khoản. 6. Hệ thống kiểm tra tên đăng nhập duy nhất, vai trò hợp lệ và quyền. 7. Hệ thống lưu thay đổi. 8. Nếu tài khoản bị khóa/đổi quyền, hệ thống thu hồi phiên cũ theo chính sách. 9. Hệ thống hiển thị kết quả. |
| Kịch bản phụ | 6a. Tên đăng nhập đã tồn tại: từ chối tạo và yêu cầu tên khác. 6b. Vai trò không hợp lệ: từ chối lưu. 5a. Quản lý hủy form: không thay đổi tài khoản. |
| Ràng buộc phi chức năng | NFR-A01, NFR-A02, NFR-A03, NFR-A04. |

**Kích hoạt:** Có nhân viên mới, thay đổi phân công hoặc nhân viên không còn được phép truy cập.<br>
**QD liên quan:** QD-02.<br>
**Hậu điều kiện:** Mỗi tài khoản có tên đăng nhập duy nhất và một vai trò; khóa tài khoản không xóa lịch sử giao dịch.<br>
**Ngoại lệ:** Nếu không thể thu hồi phiên cũ khi khóa tài khoản, thao tác phải được xử lý an toàn và không báo hoàn tất trước khi quyền cũ bị vô hiệu hóa.<br>
**Truy vết:** CN-13; QD-02; TC-13/TC-14; SCR-03.

#### 4.2.20. UC-A05 — Tra cứu đơn hàng

| Trường | Nội dung |
|---|---|
| Use case ID | UC-A05 |
| Tên Use Case | Tra cứu đơn hàng |
| Tóm tắt | Quản lý tìm đơn theo mã, bàn, trạng thái và khoảng ngày tạo để đối chiếu lịch sử. |
| Tác nhân | Chính: Quản lý. |
| Điều kiện tiên quyết | Quản lý đã đăng nhập và có quyền tra cứu. |
| Kết quả | Thành công: hiển thị danh sách/chi tiết đơn phù hợp. Không có kết quả: hiển thị trạng thái rỗng, không coi là lỗi. |
| Kịch bản chính | 1. Quản lý mở Tra cứu đơn. 2. Hệ thống hiển thị bộ lọc mã đơn, bàn, trạng thái, ngày bắt đầu và ngày kết thúc. 3. Quản lý nhập một hoặc nhiều điều kiện. 4. Hệ thống kiểm tra khoảng ngày và quyền truy cập. 5. Hệ thống truy vấn theo ngày tạo đơn và các điều kiện đã chọn. 6. Hệ thống hiển thị danh sách kết quả có phân trang. 7. Quản lý chọn một đơn. 8. Hệ thống hiển thị chi tiết dòng món, giá đã chốt, trạng thái và các khoản thanh toán liên quan. |
| Kịch bản phụ | 3a. Không nhập điều kiện: hệ thống dùng bộ lọc mặc định đã thống nhất; nếu chưa có mặc định, yêu cầu chọn khoảng ngày để tránh tải toàn bộ dữ liệu. 4a. Ngày bắt đầu sau ngày kết thúc: báo khoảng ngày không hợp lệ. 5a. Không có kết quả: hiển thị “Không tìm thấy đơn phù hợp”. |
| Ràng buộc phi chức năng | NFR-A02, NFR-A06, NFR-A07, NFR-A08, NFR-A09, NFR-A11. |

**Kích hoạt:** Quản lý cần đối chiếu đơn hoặc trả lời thắc mắc về món/số tiền.<br>
**QD liên quan:** QD-02, QD-05, QD-09, QD-10, QD-11.<br>
**Hậu điều kiện:** Dữ liệu lịch sử chỉ đọc; tra cứu theo **ngày tạo đơn**, không dùng thời điểm thu tiền làm bộ lọc ngày tạo.<br>
**Ngoại lệ:** Lỗi truy vấn/mất kết nối: thông báo không tải được dữ liệu, không hiển thị kết quả cũ như mới.<br>
**Truy vết:** CN-14; QD-11; TC-15; SCR-04.

#### 4.2.21. UC-A06 — Xem thống kê doanh thu

| Trường | Nội dung |
|---|---|
| Use case ID | UC-A06 |
| Tên Use Case | Xem thống kê doanh thu |
| Tóm tắt | Quản lý xem doanh thu đã thu và số đơn hoàn tất trong khoảng ngày lựa chọn. |
| Tác nhân | Chính: Quản lý. |
| Điều kiện tiên quyết | Quản lý đã đăng nhập và có quyền xem báo cáo. |
| Kết quả | Thành công: hiển thị số liệu tổng hợp theo giờ Việt Nam. Không có giao dịch: doanh thu và số đơn hoàn tất bằng 0. |
| Kịch bản chính | 1. Quản lý mở Thống kê doanh thu. 2. Hệ thống hiển thị bộ chọn ngày bắt đầu/kết thúc. 3. Quản lý chọn khoảng thời gian. 4. Hệ thống kiểm tra ngày hợp lệ. 5. Hệ thống lấy các khoản thanh toán đã xác nhận thu theo thời điểm thu trong khoảng đã chọn, áp dụng UTC+7 và bao gồm trọn hai ngày biên. 6. Hệ thống tính tổng tiền đã thu và số đơn được thanh toán hoàn tất theo thời điểm hoàn tất; mỗi đơn chỉ đếm một lần. 7. Hệ thống hiển thị tổng doanh thu VND, số đơn hoàn tất và khoảng ngày báo cáo. |
| Kịch bản phụ | 4a. Ngày bắt đầu sau ngày kết thúc: báo lỗi, không chạy báo cáo. 5a. Không có khoản thu: hiển thị doanh thu 0 VND và 0 đơn hoàn tất. 6a. Một đơn có nhiều lần thu riêng: cộng từng khoản thu vào ngày thực thu; chỉ đếm đơn hoàn tất vào ngày thu đủ lần cuối. |
| Ràng buộc phi chức năng | NFR-A02, NFR-A06, NFR-A07, NFR-A08, NFR-A09, NFR-A10. |

**Kích hoạt:** Quản lý cần xem kết quả kinh doanh theo một khoảng ngày.<br>
**QD liên quan:** QD-09, QD-11, QD-12.<br>
**Hậu điều kiện:** Báo cáo không làm thay đổi giao dịch; phần chưa thu, đơn hủy và số tiền tạm tính không được cộng vào doanh thu.<br>
**Ngoại lệ:** Nếu dữ liệu thanh toán không truy vấn được, hệ thống hiển thị lỗi và không đưa ra tổng doanh thu suy đoán.<br>
**Truy vết:** CN-15; QD-09/QD-11; TC-15/TC-16; SCR-05.

<a id="muc-5"></a>
## 5. Bản mẫu (Prototype)

Ảnh, bảng màn hình và wireframe dưới đây được lấy từ đầu ra có sẵn; không xem bản mẫu là bằng chứng đã triển khai backend hoặc đạt tiêu chí kiểm thử hệ thống.

### 5.1. Khách hàng / Đặt món — TV1

#### Danh mục màn hình và trạng thái

Mã SCR-Cxx là trạng thái màn hình để truy vết, không có nghĩa phải làm 19 trang độc lập. Các ảnh chính xuất ở viewport 390 × 844, chụp toàn trang nên chiều cao ảnh thay đổi theo nội dung.

| SCR | Màn hình / trạng thái | UC liên quan | Nội dung chính / ngoại lệ | Ảnh thực tế |
|---|---|---|---|---|
| SCR-C01 | Thực đơn qua QR | UC-C01 | Bàn 04, tên/nhóm/mô tả/giá, trạng thái; món hết khóa nút đặt. QR được giả lập bằng ngữ cảnh bàn, không quét camera thật. | [scr-c01-menu.png](assets/members/TV1-Cao-Xuan-Duong/prototypes/scr-c01-menu.png) |
| SCR-C02 | Giỏ món trước gửi | UC-C02, UC-C03 | Số lượng nguyên dương, ghi chú, bỏ khỏi giỏ, tiền dự kiến, xác nhận gửi; không cho giỏ rỗng. | [scr-c02-cart.png](assets/members/TV1-Cao-Xuan-Duong/prototypes/scr-c02-cart.png) |
| SCR-C03 | Yêu cầu đầu PENDING | UC-C02, UC-C04 | Mã yêu cầu, chờ duyệt, chưa phải đơn chính thức/chưa chuyển pha chế; kiểm tra lại và hủy PENDING. | [scr-c03-pending.png](assets/members/TV1-Cao-Xuan-Duong/prototypes/scr-c03-pending.png) |
| SCR-C04 | Theo dõi đơn / đã thu một phần | UC-C04 | Tiến độ từng dòng, đơn giá đã chốt, tổng 120.000 đ, đã thu 25.000 đ, còn phải trả 95.000 đ; món đã trả giữ trong lịch sử. | [scr-c04-order.png](assets/members/TV1-Cao-Xuan-Duong/prototypes/scr-c04-order.png) |
| SCR-C05 | Chọn món gọi thêm | UC-C03 | Chọn món vào cùng lượt có quyền giả lập; gửi hợp lệ không duyệt lại; giữ giá cũ và tạo dòng bổ sung riêng. | [scr-c05-addon.png](assets/members/TV1-Cao-Xuan-Duong/prototypes/scr-c05-addon.png) |
| SCR-C06 | Điều chỉnh dòng CONFIRMED | UC-C05 | Sửa số lượng/ghi chú, giữ giá đã chốt, thu lý do thay đổi theo phương án bản nháp; kiểm tra điều kiện trước lưu. | [scr-c06-edit.png](assets/members/TV1-Cao-Xuan-Duong/prototypes/scr-c06-edit.png) |
| SCR-C07 | Xác nhận hủy dòng món | UC-C06 | Xem món/trạng thái/tiền loại khỏi tổng; xác nhận hoặc quay lại không hủy. Hủy PENDING là biến thể cùng bố cục, mở từ SCR-C03. | [scr-c07-cancel.png](assets/members/TV1-Cao-Xuan-Duong/prototypes/scr-c07-cancel.png) |
| SCR-C08 | Món không thể phục vụ | UC-C04, UC-C06 | Hiển thị lý do, chờ khách xác nhận hủy; không tự đặt món thay thế. | [scr-c08-unavailable.png](assets/members/TV1-Cao-Xuan-Duong/prototypes/scr-c08-unavailable.png) |
| SCR-C09 | Giá đổi trước gửi | UC-C02, UC-C03 | Cà phê 30.000 → 35.000 đ; khóa gửi đến khi khách xác nhận giá mới. Chưa ghi đơn từ thông báo này. | [scr-c09-price.png](assets/members/TV1-Cao-Xuan-Duong/prototypes/scr-c09-price.png) |
| SCR-C10 | Món hết khi kiểm tra gửi | UC-C02, UC-C03 | Từ chối cả lượt, nêu trà đào đã hết; chỉ bỏ món hết khi khách chủ động chọn, không nhận một phần tự động. | [scr-c10-soldout.png](assets/members/TV1-Cao-Xuan-Duong/prototypes/scr-c10-soldout.png) |
| SCR-C11 | Yêu cầu tạm hết hạn | UC-C02, UC-C04 | Không chuyển pha chế, kiểm tra mã cũ trước khi gửi mới; TTL thực tế chưa chốt. | [scr-c11-expired.png](assets/members/TV1-Cao-Xuan-Duong/prototypes/scr-c11-expired.png) |
| SCR-C12 | QR/bàn không hợp lệ | UC-C01 | Không cho đặt, nhờ nhân viên kiểm tra; không tự chuyển sang bàn khác. | [scr-c12-invalid.png](assets/members/TV1-Cao-Xuan-Duong/prototypes/scr-c12-invalid.png) |
| SCR-C13 | Đơn chờ thanh toán | UC-C03…UC-C06 | Gọi thêm/sửa/hủy bị khóa; không đặt nút mở lại hoặc thu tiền cho khách. | [scr-c13-locked.png](assets/members/TV1-Cao-Xuan-Duong/prototypes/scr-c13-locked.png) |
| SCR-C14 | Sai quyền / trang lượt cũ | UC-C01, UC-C03…UC-C06 | Không hiển thị đơn lượt khác, không tự cấp quyền qua QR/ACTIVE. | [scr-c14-denied.png](assets/members/TV1-Cao-Xuan-Duong/prototypes/scr-c14-denied.png) |
| SCR-C15 | Mất phản hồi, chưa rõ kết quả | UC-C02, UC-C03, UC-C05, UC-C06 | Không báo thành công/chưa lưu chắc chắn; kiểm tra lại cùng mã, không gửi mới mù quáng. | [scr-c15-offline.png](assets/members/TV1-Cao-Xuan-Duong/prototypes/scr-c15-offline.png) |
| SCR-C16 | Xung đột với bắt đầu pha | UC-C05, UC-C06 | Bị từ chối vì trạng thái đã đổi, không sửa số tiền bởi yêu cầu này; xem lại dữ liệu mới. | [scr-c16-conflict.png](assets/members/TV1-Cao-Xuan-Duong/prototypes/scr-c16-conflict.png) |
| SCR-C17 | Lưu xác định thất bại | UC-C02, UC-C03, UC-C05, UC-C06 | Không báo thành công hoặc chuyển món chưa lưu sang KDS; khác với chưa rõ kết quả. | [scr-c17-failure.png](assets/members/TV1-Cao-Xuan-Duong/prototypes/scr-c17-failure.png) |
| SCR-C18 | Giỏ trống | UC-C02, UC-C03 | Không có nút gửi, hướng về thực đơn để chọn ít nhất một món. | [scr-c18-empty.png](assets/members/TV1-Cao-Xuan-Duong/prototypes/scr-c18-empty.png) |
| SCR-C19 | Hủy thành công | UC-C06, UC-C04 | Món hủy không tính tiền, giữ dấu vết; quay lại đơn không xóa lịch sử. | [scr-c19-canceled.png](assets/members/TV1-Cao-Xuan-Duong/prototypes/scr-c19-canceled.png) |

[Mở prototype tương tác](sources/members/TV1-Cao-Xuan-Duong/prototypes/tv1-prototype.html). Dữ liệu chỉ tồn tại trong bộ nhớ trang và được đặt lại khi tải lại; không có xác thực hoặc gửi đơn thật.

##### SCR-C01 — Thực đơn qua QR

![SCR-C01 — Thực đơn qua QR](assets/members/TV1-Cao-Xuan-Duong/prototypes/scr-c01-menu.png)

##### SCR-C02 — Giỏ món trước gửi

![SCR-C02 — Giỏ món trước gửi](assets/members/TV1-Cao-Xuan-Duong/prototypes/scr-c02-cart.png)

##### SCR-C03 — Yêu cầu đầu PENDING

![SCR-C03 — Yêu cầu đầu PENDING](assets/members/TV1-Cao-Xuan-Duong/prototypes/scr-c03-pending.png)

##### SCR-C04 — Theo dõi đơn / đã thu một phần

![SCR-C04 — Theo dõi đơn / đã thu một phần](assets/members/TV1-Cao-Xuan-Duong/prototypes/scr-c04-order.png)

##### SCR-C05 — Chọn món gọi thêm

![SCR-C05 — Chọn món gọi thêm](assets/members/TV1-Cao-Xuan-Duong/prototypes/scr-c05-addon.png)

##### SCR-C06 — Điều chỉnh dòng CONFIRMED

![SCR-C06 — Điều chỉnh dòng CONFIRMED](assets/members/TV1-Cao-Xuan-Duong/prototypes/scr-c06-edit.png)

##### SCR-C07 — Xác nhận hủy dòng món

![SCR-C07 — Xác nhận hủy dòng món](assets/members/TV1-Cao-Xuan-Duong/prototypes/scr-c07-cancel.png)

##### SCR-C08 — Món không thể phục vụ

![SCR-C08 — Món không thể phục vụ](assets/members/TV1-Cao-Xuan-Duong/prototypes/scr-c08-unavailable.png)

##### SCR-C09 — Giá đổi trước gửi

![SCR-C09 — Giá đổi trước gửi](assets/members/TV1-Cao-Xuan-Duong/prototypes/scr-c09-price.png)

##### SCR-C10 — Món hết khi kiểm tra gửi

![SCR-C10 — Món hết khi kiểm tra gửi](assets/members/TV1-Cao-Xuan-Duong/prototypes/scr-c10-soldout.png)

##### SCR-C11 — Yêu cầu tạm hết hạn

![SCR-C11 — Yêu cầu tạm hết hạn](assets/members/TV1-Cao-Xuan-Duong/prototypes/scr-c11-expired.png)

##### SCR-C12 — QR/bàn không hợp lệ

![SCR-C12 — QR/bàn không hợp lệ](assets/members/TV1-Cao-Xuan-Duong/prototypes/scr-c12-invalid.png)

##### SCR-C13 — Đơn chờ thanh toán

![SCR-C13 — Đơn chờ thanh toán](assets/members/TV1-Cao-Xuan-Duong/prototypes/scr-c13-locked.png)

##### SCR-C14 — Sai quyền / trang lượt cũ

![SCR-C14 — Sai quyền / trang lượt cũ](assets/members/TV1-Cao-Xuan-Duong/prototypes/scr-c14-denied.png)

##### SCR-C15 — Mất phản hồi, chưa rõ kết quả

![SCR-C15 — Mất phản hồi, chưa rõ kết quả](assets/members/TV1-Cao-Xuan-Duong/prototypes/scr-c15-offline.png)

##### SCR-C16 — Xung đột với bắt đầu pha

![SCR-C16 — Xung đột với bắt đầu pha](assets/members/TV1-Cao-Xuan-Duong/prototypes/scr-c16-conflict.png)

##### SCR-C17 — Lưu xác định thất bại

![SCR-C17 — Lưu xác định thất bại](assets/members/TV1-Cao-Xuan-Duong/prototypes/scr-c17-failure.png)

##### SCR-C18 — Giỏ trống

![SCR-C18 — Giỏ trống](assets/members/TV1-Cao-Xuan-Duong/prototypes/scr-c18-empty.png)

##### SCR-C19 — Hủy thành công

![SCR-C19 — Hủy thành công](assets/members/TV1-Cao-Xuan-Duong/prototypes/scr-c19-canceled.png)

#### Lựa chọn bản nháp và giới hạn


- **Q-C01:** Quyền tham gia lượt và quyền sửa/hủy từng dòng chỉ giả lập. Không coi logic JavaScript hay ẩn nút là bảo mật phía máy chủ; không thêm luồng nhập mã tham gia/token chưa có nguồn.
- **Q-C02:** Mã REQ-C001 và kết quả hết hạn/kiểm tra lại là dữ liệu mẫu, không có TTL thật hoặc API tra cứu kết quả.
- **Q-C03:** Không cho sửa trực tiếp PENDING; chỉ sửa giỏ trước gửi hoặc hủy yêu cầu tạm trước duyệt.
- **Q-C04:** Món tạm hết vẫn hiện và khóa nút. Không tự quy định giới hạn số lượng tối đa, độ dài ghi chú hoặc cách xử lý món ngừng bán.
- **Q-C05:** Không bổ sung lịch sử khách hàng sau kết thúc lượt; SCR-C14 chỉ minh họa không lộ lượt khác.
- **Q-C06:** Form lý do và định danh “Khách giả lập trong lượt SV-004” là lựa chọn bản nháp để minh họa dấu vết. Cách định danh và thu lý do thực tế chưa được nhóm xác nhận. WAITING/CANCELED trong mã là nhãn nội bộ của demo, không tự bổ sung mã trạng thái chính thức vào proposal.

### 5.2. Pha chế / Giao nước — TV2

[Mở prototype](sources/members/TV2-Nguyen-Ho-Quang-Tien/prototypes/tv2-prototype.html)

#### Danh mục màn hình

| Mã | Màn hình | Use Case | Nội dung |
|---|---|---|---|
| SCR-B01 | Chờ pha chế | UC-B01 | Bàn, món, số lượng, ghi chú; bắt đầu pha hoặc báo không thể phục vụ |
| SCR-B02 | Đang pha chế | UC-B01 | Hoàn tất pha chế hoặc báo không thể phục vụ |
| SCR-B03 | Báo không thể phục vụ | UC-B02 | Nhập lý do; thông báo lỗi khi bỏ trống |
| SCR-B04 | Hàng chờ giao | UC-B03 | Danh sách dòng món READY theo bàn |
| SCR-B05 | Xác nhận đã giao | UC-B03 | Đối chiếu bàn và toàn bộ số lượng trong dòng |
| SCR-B06 | Xung đột cập nhật | UC-B01–B03 | Từ chối thao tác trên dữ liệu cũ; tải trạng thái mới |
| SCR-B07 | Chờ khách xử lý | UC-B02 | Xác nhận đã báo khách; đơn chưa được chốt thanh toán |
| SCR-B08 | Đã giao | UC-B03 | Xác nhận SERVED; dòng món rời hàng chờ |
| SCR-B09 | Mất kết nối | UC-B01–B03 | Kết quả chưa xác định; kiểm tra lại bằng mã yêu cầu |
| SCR-B10 | Sai quyền | UC-B01–B03 | Từ chối thao tác không đúng vai trò |
| SCR-B11 | Lỗi lưu | UC-B01–B03 | Báo thất bại; giữ trạng thái đã lưu gần nhất |
| SCR-B12 | Hàng chờ trống | UC-B01, UC-B03 | Không có món cần xử lý |
| SCR-B13 | Đang tải | UC-B01, UC-B03 | Đang lấy trạng thái mới nhất |

#### Pha chế

##### SCR-B01 — Chờ pha chế
![Chờ pha chế](assets/members/TV2-Nguyen-Ho-Quang-Tien/prototypes/scr-b01-kds-queue.png)

##### SCR-B02 — Đang pha chế
![Đang pha chế](assets/members/TV2-Nguyen-Ho-Quang-Tien/prototypes/scr-b02-kds-preparing.png)

##### SCR-B03 — Báo không thể phục vụ
![Nhập lý do](assets/members/TV2-Nguyen-Ho-Quang-Tien/prototypes/scr-b03-unavailable.png)

##### SCR-B07 — Chờ khách xử lý
![Chờ khách xử lý](assets/members/TV2-Nguyen-Ho-Quang-Tien/prototypes/scr-b07-waiting.png)

#### Giao nước

##### SCR-B04 — Hàng chờ giao
![Hàng chờ giao](assets/members/TV2-Nguyen-Ho-Quang-Tien/prototypes/scr-b04-delivery-queue.png)

##### SCR-B05 — Xác nhận đã giao
![Xác nhận đã giao](assets/members/TV2-Nguyen-Ho-Quang-Tien/prototypes/scr-b05-served-confirm.png)

##### SCR-B08 — Đã giao
![Đã giao](assets/members/TV2-Nguyen-Ho-Quang-Tien/prototypes/scr-b08-served.png)

#### Ngoại lệ và trạng thái giao diện

##### SCR-B06 — Xung đột cập nhật
![Xung đột cập nhật](assets/members/TV2-Nguyen-Ho-Quang-Tien/prototypes/scr-b06-conflict.png)

##### SCR-B09 — Mất kết nối
![Mất kết nối](assets/members/TV2-Nguyen-Ho-Quang-Tien/prototypes/scr-b09-offline.png)

##### SCR-B10 — Sai quyền
![Sai quyền](assets/members/TV2-Nguyen-Ho-Quang-Tien/prototypes/scr-b10-denied.png)

##### SCR-B11 — Lỗi lưu
![Lỗi lưu](assets/members/TV2-Nguyen-Ho-Quang-Tien/prototypes/scr-b11-failure.png)

##### SCR-B12 — Hàng chờ trống
![Hàng chờ trống](assets/members/TV2-Nguyen-Ho-Quang-Tien/prototypes/scr-b12-empty.png)

##### SCR-B13 — Đang tải
![Đang tải](assets/members/TV2-Nguyen-Ho-Quang-Tien/prototypes/scr-b13-loading.png)

Prototype chạy cục bộ, đặt lại dữ liệu khi tải trang; không kết nối backend hoặc xác thực thật (nguồn: `10-open-questions.md`, mục 3 và 6).

### 5.3. Phục vụ / Bàn / Thanh toán — TV3

[Mở prototype tích hợp (SPA)](sources/members/TV3-Tu-Quoc-Nghia/prototypes/tv3-prototype.html) · [Mục lục các màn hình](sources/members/TV3-Tu-Quoc-Nghia/prototypes/index.html)

#### Danh mục màn hình Prototype

Bản mẫu giao diện POS phục vụ và thu ngân được xây dựng tương tác hoàn chỉnh qua HTML/CSS/JS, đặc biệt chú trọng thiết kế bảng dữ liệu phức tạp (DataGridView) phục vụ tách hóa đơn (Split Bill) và lưới sơ đồ bàn thời gian thực (POS Table Grid).

| Mã màn hình | Tên màn hình / Giao diện | Use Case liên quan | Trạng thái chính | Tình huống ngoại lệ / Cảnh báo | Ảnh thực tế |
|:---|:---|:---:|:---|:---|:---|
| **SCR-S01** | Sơ đồ bàn thời gian thực (POS Table Floor Map) | `UC-S01`, `UC-S02` | Hiển thị bàn Trống, Đang phục vụ, Chờ duyệt, Chờ thanh toán | Cảnh báo bàn bị ngưng hoạt động hoặc mất kết nối mạng | [scr-s01-table-map.png](assets/members/TV3-Tu-Quoc-Nghia/prototypes/scr-s01-table-map.png) |
| **SCR-S02** | Popup duyệt yêu cầu đặt món đầu tiên | `UC-S01` | Xem danh sách món khách đặt lần đầu, nút Duyệt mở bàn | Thông báo món bị hết trong thời gian chờ; nút Từ chối đơn | [scr-s02-approve-order.png](assets/members/TV3-Tu-Quoc-Nghia/prototypes/scr-s02-approve-order.png) |
| **SCR-S03** | Màn hình Chi tiết Đơn hàng & Chốt hóa đơn | `UC-S03`, `UC-S06` | Bảng món đã `SERVED`, tổng tiền, nút Chốt hóa đơn | Cảnh báo từ chối chốt khi còn món đang pha chế hoặc chưa giao | [scr-s03-order-detail.png](assets/members/TV3-Tu-Quoc-Nghia/prototypes/scr-s03-order-detail.png) |
| **SCR-S04** | **Giao diện Tách hóa đơn (DataGridView Split Bill)** | `UC-S04` | **Bảng dữ liệu phức tạp: chọn món, điều chỉnh số lượng tách, tính tiền bill con** | Báo lỗi khi số lượng tách = 0 hoặc vượt quá số lượng món khả dụng | [scr-s04-split-bill.png](assets/members/TV3-Tu-Quoc-Nghia/prototypes/scr-s04-split-bill.png) |
| **SCR-S05** | Màn hình Xác nhận Thu tiền & VietQR động | `UC-S05` | Hiển thị mã VietQR động, chọn Tiền mặt/Chuyển khoản, nút Xác nhận | Thông báo xử lý idempotent chống thanh toán trùng lặp | [scr-s05-payment-vietqr.png](assets/members/TV3-Tu-Quoc-Nghia/prototypes/scr-s05-payment-vietqr.png) |
| **SCR-S06** | Hộp thoại cảnh báo lỗi & Ngoại lệ thanh toán | `UC-S03`, `UC-S05` | Popup cảnh báo lỗi hệ thống, mất mạng, từ chối giao dịch | Hướng dẫn kiểm tra lại giao dịch khi đường truyền chập chờn | [scr-s06-error-dialog.png](assets/members/TV3-Tu-Quoc-Nghia/prototypes/scr-s06-error-dialog.png) |

---

#### Thiết kế chi tiết các Wireframe / Mockup

##### SCR-S01 — Sơ đồ bàn thời gian thực (POS Table Grid)
![SCR-S01 Sơ đồ bàn thời gian thực](assets/members/TV3-Tu-Quoc-Nghia/prototypes/scr-s01-table-map.png)

Màn hình hiển thị sơ đồ phân bổ bàn theo khu vực (Tất cả, Tầng 1, Tầng 2), trực quan hóa trạng thái thời gian thực của từng bàn: Trống (xanh lá), Chờ duyệt (cam nhấp nháy khi khách vừa gửi đơn qua QR), Đang phục vụ (tím), Chờ tính tiền (vàng) và Ngưng dùng (xám). Nhân viên có thể nhấn "Xem & Duyệt" để duyệt đơn hoặc "Xem đơn" để theo dõi tiến độ món.

##### SCR-S02 — Popup duyệt yêu cầu đặt món đầu tiên
![SCR-S02 Popup duyệt yêu cầu đặt món đầu tiên](assets/members/TV3-Tu-Quoc-Nghia/prototypes/scr-s02-approve-order.png)

Hộp thoại hiển thị khi nhân viên phục vụ mở bàn có yêu cầu đầu (`UC-S01`). Cho phép đối chiếu danh sách món khách chọn tạm tính (`PENDING`), tổng tiền dự kiến và thời gian gửi. Nhân viên bấm "Duyệt đơn & Mở bàn" để kích hoạt phiên phục vụ và chuyển đơn sang KDS pha chế sau khi commit dữ liệu thành công; hoặc nhấn "Từ chối" nếu khách không có mặt.

##### SCR-S03 — Màn hình Chi tiết Đơn hàng & Chốt hóa đơn
![SCR-S03 Chi tiết đơn hàng và chốt hóa đơn](assets/members/TV3-Tu-Quoc-Nghia/prototypes/scr-s03-order-detail.png)

Hiển thị toàn bộ các món trong lượt phục vụ kèm tiến độ chế biến và giao nước theo từng dòng (`UC-S03`). Khi tất cả món đã giao hoàn tất (`SERVED`), nhân viên nhấn "Chốt hóa đơn" để chuyển đơn sang trạng thái Chờ thanh toán và khóa thao tác gọi thêm/sửa/hủy của khách. Nút "Hủy chốt bill" (`UC-S06`) cho phép mở lại đơn nếu khách có nhu cầu gọi thêm trước khi thu tiền.

##### SCR-S04 — Giao diện Tách Hóa Đơn — DataGridView Tiêu Điểm
![SCR-S04 Giao diện tách hóa đơn](assets/members/TV3-Tu-Quoc-Nghia/prototypes/scr-s04-split-bill.png)

Giao diện tiêu điểm của TV3 đáp ứng yêu cầu hiển thị dữ liệu phức tạp dạng DataGridView (`UC-S04`). Bảng dữ liệu bao gồm các cột: Checkbox chọn món, Tên món, Đơn giá, Số lượng khả dụng, Bộ đếm số lượng tách `[- | SL | +]`, và Thành tiền hóa đơn tách. Hỗ trợ phím tắt Chọn tất cả / Bỏ chọn, tự động tính tổng tiền bill con theo thời gian thực và xác thực ngăn tách vượt quá số lượng món chưa thanh toán (minh họa đơn 180.000 đ, tách thu 85.000 đ, còn phải trả 95.000 đ).

##### SCR-S05 — Màn hình Xác nhận Thu tiền & VietQR động
![SCR-S05 Xác nhận thu tiền và VietQR động](assets/members/TV3-Tu-Quoc-Nghia/prototypes/scr-s05-payment-vietqr.png)

Giao diện thanh toán hỗ trợ 2 phương thức (`UC-S05`): Tiền mặt (nhập tiền khách đưa, tự tính tiền thừa) và Chuyển khoản (tự động tạo mã VietQR động chuẩn EMVCo chứa chính xác số tiền và nội dung chuyển khoản). Nhân viên nhấn "Xác nhận đã thanh toán" để lưu khoản thu vào cơ sở dữ liệu với cơ chế idempotent chống thanh toán trùng lặp; tự động giải phóng bàn về trạng thái Trống nếu hóa đơn cuối cùng đã hoàn tất.

##### SCR-S06 — Hộp thoại Cảnh báo Lỗi & Ngoại lệ
![SCR-S06 Hộp thoại cảnh báo lỗi](assets/members/TV3-Tu-Quoc-Nghia/prototypes/scr-s06-error-dialog.png)

Hộp thoại cảnh báo trực quan khi xảy ra ngoại lệ nghiệp vụ (chốt hóa đơn khi còn món đang pha chế hoặc chưa giao nước theo quy định `QD-10`, lỗi mất kết nối đường truyền mạng POS, hoặc xử lý kiểm tra trùng lặp). Đưa ra thông điệp nguyên nhân cụ thể và hướng dẫn nhân viên thao tác an toàn.

### 5.4. Quản trị / Báo cáo — TV4

Các màn hình wireframe được tổng hợp trong hình `prototypes/admin-wireframes.png`.

| SCR | Màn hình | UC liên quan | Trạng thái chính | Ngoại lệ / thông báo | File ảnh |
|---|---|---|---|---|---|
| SCR-01 | Đăng nhập / tài khoản hiện tại | UC-A01, UC-A02 | Form đăng nhập; menu tài khoản và đăng xuất | Sai thông tin, tài khoản bị khóa, phiên hết hạn, đăng xuất lỗi | `prototypes/admin-wireframes.png` — màn hình 1 |
| SCR-02 | Quản lý thực đơn | UC-A03 | Danh sách món, giá VND, tình trạng; form thêm/sửa | Giá phải là số nguyên dương; món đã phát sinh giao dịch không xóa vật lý; lỗi lưu | `prototypes/admin-wireframes.png` — màn hình 2 |
| SCR-03 | Quản lý tài khoản | UC-A04 | Danh sách nhân viên, vai trò, trạng thái; tạo/khóa tài khoản | Tên đăng nhập trùng; vai trò không hợp lệ; khóa tài khoản thu hồi phiên | `prototypes/admin-wireframes.png` — màn hình 3 |
| SCR-04 | Tra cứu đơn hàng | UC-A05 | Bộ lọc mã, bàn, trạng thái, ngày tạo; danh sách và chi tiết | Khoảng ngày không hợp lệ; không tìm thấy; lỗi tải | `prototypes/admin-wireframes.png` — màn hình 4 |
| SCR-05 | Thống kê doanh thu | UC-A06 | Chọn khoảng ngày; tổng đã thu; số đơn hoàn tất | Ngày đảo ngược; không có giao dịch thì hiển thị 0; lỗi dữ liệu | `prototypes/admin-wireframes.png` — màn hình 5 |
| SCR-06 | Trạng thái lỗi / không có quyền | UC-A01–A06 | Thông báo sai quyền, phiên hết hạn, lỗi kết nối | Không hiển thị dữ liệu nhạy cảm; không báo thành công khi chưa lưu | `prototypes/admin-wireframes.png` — màn hình 6 |

#### Đặc điểm giao diện
- Các chức năng quản trị được trình bày theo vai trò tài khoản; việc kiểm tra quyền được thực hiện ở phía máy chủ.
- Giao diện thông báo kết quả sau khi thay đổi giá hoặc tình trạng món được lưu thành công.
- Thao tác khóa tài khoản có bước xác nhận và thông báo việc thu hồi các phiên đang hoạt động.
- Báo cáo thể hiện rõ khoảng ngày và doanh thu đã xác nhận thu.
- Trường hợp không có giao dịch hiển thị doanh thu và số đơn bằng 0; trường hợp lỗi tải dữ liệu hiển thị thông báo lỗi riêng.

![Wireframe quản trị và báo cáo — sáu màn hình](assets/members/TV4-Le-Hung-Thang/prototypes/admin-wireframes.png)

<a id="references"></a>
## Tài liệu tham khảo

Các mục dưới đây là nguồn đã được dẫn trong tài liệu gốc, không bổ sung nguồn để tạo yêu cầu nghiệp vụ mới.

1. Bộ môn Công nghệ phần mềm, Khoa Công nghệ thông tin, Trường Đại học Khoa học tự nhiên TP.HCM. [Biểu mẫu Phân tích yêu cầu](sources/references/template.pdf), mục 1–5; mục 4.2 quy định chín trường đặc tả UC.
2. Nhóm 18. [Đề xuất dự án website quản lý quán cà phê](sources/references/proposal.md), mục 2, 3.1.1 (CN/QD/TC) và 3.1.2. Nguồn nghiệp vụ được các thành viên sử dụng.
3. [Học liệu mô hình hóa phần mềm](sources/references/software-modeling.html). Hướng dẫn Use Case, đặc tả, Activity và State Chart; ví dụ học thuật không được dùng bổ sung nghiệp vụ quán cà phê.
4. GeeksforGeeks. [Use Case Diagram — Unified Modeling Language](https://www.geeksforgeeks.org/system-design/use-case-diagram/). Tài liệu tham khảo về phương pháp mô hình hóa Use Case của TV1.
5. Visual Paradigm Online. [Use Case Diagram Tutorial](https://online.visual-paradigm.com/diagrams/tutorials/use-case-diagram-tutorial/). Tài liệu tham khảo về phương pháp mô hình hóa Use Case của TV1.
6. GeeksforGeeks. [Activity Diagrams — UML](https://www.geeksforgeeks.org/system-design/unified-modeling-language-uml-activity-diagrams/). Tài liệu tham khảo về phương pháp mô hình hóa Activity của TV1.
7. PlantUML. [Activity Diagram — cú pháp](https://plantuml.com/activity-diagram-beta). Tài liệu tham khảo về cú pháp sơ đồ Activity của TV1, không phải nguồn nghiệp vụ.
8. Object Management Group. [UML Specification](https://www.omg.org/spec/UML/). Tài liệu tham khảo về phương pháp mô hình hóa UML của TV1.

<a id="appendix-a"></a>
## Phụ lục A. Activity Diagram

Phụ lục mô tả workflow nghiệp vụ, không thay sơ đồ Use Case hoặc các mục bắt buộc của template.

### A.1. Activity tổng thể — một lượt phục vụ tại bàn

![Activity tổng thể một lượt phục vụ tại bàn](assets/integration/diagrams/system-activity.png)

[SVG để phóng to](assets/integration/diagrams/system-activity.svg) · [Nguồn PlantUML](sources/integration/diagrams/system-activity.puml)

AD-SYS bắt đầu bằng yêu cầu đầu tại bàn và kết thúc khi lượt đóng hợp lệ; gọi thêm, sửa/hủy và pha chế/giao được điều phối qua workflow con tương ứng, không bắt mọi workflow chạy ở mỗi vòng. Các thao tác quản trị/tra cứu/báo cáo không bị ghép thành bước bắt buộc của mỗi lượt; xem UC-A01–A06 và Activity A.5. Tách AD-PAY để phần thanh toán còn đọc được.

Mỗi nhánh lựa chọn có guard và điểm hội tụ, không dùng fork/join vì mô hình xét từng sự kiện nghiệp vụ, không khẳng định các yêu cầu thực tế được xử lý tuần tự. Kiểm soát đồng thời vẫn tuân QD-12. Các hoạt động con AD-C01–C05 và AD-B/AD-B-Lưu giữ chi tiết lỗi/kiểm tra; kết thúc workflow lỗi không có nghĩa tự đóng lượt. Bảng bước, nhánh và kiểm tra ở [hồ sơ mô hình tổng thể](sources/integration/system-model-catalog.md).

### A.2. Khách hàng / Đặt món

#### Danh mục và hình

| ID | Nội dung | Luồng UC đối chiếu | Nguồn / ảnh |
|---|---|---|---|
| AD-C01 | Gửi lần đầu hoặc gọi thêm: sửa giỏ/xác nhận lại giá bằng vòng lặp, chống trùng, lưu tạm hay commit chính thức | UC-C02/M1…M6, A1…A3, E1…E3; UC-C03/M1…M6, A1…A3, E1…E3 | [PlantUML](sources/members/TV1-Cao-Xuan-Duong/diagrams/activity/customer-order-activity.puml), [SVG](assets/members/TV1-Cao-Xuan-Duong/diagrams/activity/customer-order-activity.svg), [PNG](assets/members/TV1-Cao-Xuan-Duong/diagrams/activity/customer-order-activity.png) |
| AD-C02 | Xử lý PENDING: hủy, hết hạn/lỗi, duyệt; kiểm tra lại và phát món chỉ sau commit | Điểm phối hợp UC-C02 với UC-S01 (TV3); UC-C04/A1; UC-C06/A1 | [PlantUML](sources/members/TV1-Cao-Xuan-Duong/diagrams/activity/customer-pending-activity.puml), [SVG](assets/members/TV1-Cao-Xuan-Duong/diagrams/activity/customer-pending-activity.svg), [PNG](assets/members/TV1-Cao-Xuan-Duong/diagrams/activity/customer-pending-activity.png) |
| AD-C03 | Kiểm tra cùng mã khi mất phản hồi: kết quả đặt món/sửa/hủy, có lặp kiểm tra hoặc dừng khi chưa rõ | UC-C02/E3; UC-C03/E3; UC-C04/A1, E2; UC-C05/E3; UC-C06/E2; điểm nối sau duyệt | [PlantUML](sources/members/TV1-Cao-Xuan-Duong/diagrams/activity/customer-request-recovery-activity.puml), [SVG](assets/members/TV1-Cao-Xuan-Duong/diagrams/activity/customer-request-recovery-activity.svg), [PNG](assets/members/TV1-Cao-Xuan-Duong/diagrams/activity/customer-request-recovery-activity.png) |
| AD-C04 | Sửa số lượng/ghi chú dòng chính thức: kiểm tra quyền/trạng thái, thử lại dữ liệu sai, giữ giá và dấu vết | UC-C05/M1…M6, A1…A3, E1…E3 | [PlantUML](sources/members/TV1-Cao-Xuan-Duong/diagrams/activity/customer-edit-activity.puml), [SVG](assets/members/TV1-Cao-Xuan-Duong/diagrams/activity/customer-edit-activity.svg), [PNG](assets/members/TV1-Cao-Xuan-Duong/diagrams/activity/customer-edit-activity.png) |
| AD-C05 | Hủy dòng chính thức: thông thường hoặc ngoại lệ không thể phục vụ; liên kết nhánh hủy PENDING | UC-C06/M1…M6, A1…A4, E1/E2 | [PlantUML](sources/members/TV1-Cao-Xuan-Duong/diagrams/activity/customer-cancel-activity.puml), [SVG](assets/members/TV1-Cao-Xuan-Duong/diagrams/activity/customer-cancel-activity.svg), [PNG](assets/members/TV1-Cao-Xuan-Duong/diagrams/activity/customer-cancel-activity.png) |

##### AD-C01 — Gửi yêu cầu đầu / gọi thêm

![Activity gửi yêu cầu](assets/members/TV1-Cao-Xuan-Duong/diagrams/activity/customer-order-activity.png)

##### AD-C02 — Xử lý PENDING và phối hợp duyệt

![Activity xử lý yêu cầu PENDING](assets/members/TV1-Cao-Xuan-Duong/diagrams/activity/customer-pending-activity.png)

##### AD-C03 — Kiểm tra khi chưa rõ kết quả

![Activity kiểm tra cùng mã yêu cầu](assets/members/TV1-Cao-Xuan-Duong/diagrams/activity/customer-request-recovery-activity.png)

##### AD-C04 — Điều chỉnh món chính thức

![Activity sửa số lượng và ghi chú](assets/members/TV1-Cao-Xuan-Duong/diagrams/activity/customer-edit-activity.png)

##### AD-C05 — Hủy món hoặc yêu cầu hợp lệ

![Activity hủy món](assets/members/TV1-Cao-Xuan-Duong/diagrams/activity/customer-cancel-activity.png)

#### Cách đọc và giới hạn mô hình

- Swimlane **Khách hàng**, **Hệ thống**, và **Nhân viên phục vụ** phân định trách nhiệm. Pha chế chỉ là đích nhận món sau commit, không thêm thao tác pha/giao vào luồng đặt món.
- Mỗi hình có điểm bắt đầu/kết thúc và guard `[điều kiện]` trên cạnh decision. AD-C01 có vòng quay về kiểm tra giỏ sau sửa/xác nhận giá; AD-C04 có vòng sửa đầu vào sai; AD-C03 có vòng kiểm tra cùng mã nếu khách tiếp tục. Mỗi vòng đều có đường thoát, không đặt số lần thử hoặc timeout chưa có nguồn.
- Decision/Merge chỉ biểu diễn lựa chọn và hội tụ, không đồng bộ song song. Không có Fork/Join vì nguồn chưa bắt buộc các tác vụ trong phạm vi này chạy đồng thời; kiểm soát cập nhật từ nhiều người không đồng nghĩa phải vẽ fork trong luồng một yêu cầu. Activity Final chỉ kết thúc workflow đang xét, không hủy các lượt/khách khác ngoài scope.
- AD-C01 chỉ tiếp nhận yêu cầu đầu khi bàn chưa có lượt mở; gọi thêm cần quyền đúng lượt và đơn mở, không chỉ QR/ACTIVE. Nếu trạng thái đổi giữa lúc chọn và gửi, hệ thống từ chối hoặc kiểm tra lại, không tự gắn vào lượt mới.
- AD-C02 xét **sự kiện đang được xử lý**, không có nghĩa khách phải đợi hết hạn rồi phục vụ mới được duyệt, cũng không biểu diễn hủy/duyệt là tuần tự cố định. Cạnh tranh được kiểm tra theo quyền, trạng thái và yêu cầu tại thời điểm ghi nhận; không cho hủy PENDING đã duyệt hoặc duyệt PENDING đã hết hạn.
- Khi đã có lượt do xử lý yêu cầu khác cùng bàn, không tự tạo lượt thứ hai; cách gắn/duyệt các yêu cầu còn lại và cấp quyền vẫn cần phối hợp TV3 theo QD-01/QD-04, Q-C01.
- Giá PENDING đã được khách xác nhận không tự đổi lúc duyệt. Món hết khi duyệt làm từ chối cả lượt; không phát riêng các món còn lại xuống KDS.
- Nếu lưu chính thức thất bại, không xóa dữ liệu tạm trước commit, không báo duyệt thành công hay phát món xuống KDS. Tính nhất quán giữa phát sự kiện và dữ liệu phải được kiểm chứng khi triển khai; sơ đồ không tự quyết định kỹ thuật transaction/outbox.
- AD-C03 là kiểm tra kết quả cùng mã, không tự chọn API, kho tra cứu hoặc thời gian giữ dữ liệu. Không tìm thấy Redis không chứng minh PostgreSQL chưa commit. Nếu vẫn chưa rõ, không khuyên gửi mã mới; Q-C02 còn mở.
- Các thao tác gửi lại không làm mới một yêu cầu đã hết hạn để tự được duyệt; yêu cầu mới sau kết quả thất bại/hủy/hết hạn xác định phải theo điều kiện nghiệp vụ và cơ chế mã nhóm thống nhất.
- AD-C04 chỉ sửa dòng CONFIRMED khi đơn mở, phần chưa trả; tăng số lượng phải kiểm tra món còn phục vụ, giảm/đổi ghi chú không tự bị cấm chỉ vì thực đơn hiện hết. Số lượng 0 không được xem là sửa hợp lệ; muốn bỏ toàn bộ thì khách chuyển mục tiêu sang UC-C06.
- AD-C05 cho phép hủy thông thường khi CONFIRMED hoặc theo ngoại lệ món chờ xử lý QD-08, không tự cấp quyền hủy sau pha chế nói chung. Hủy PENDING được tham chiếu AD-C02; đóng lượt toàn món hủy vẫn thuộc TV3, không tự hoàn tiền/đổi món.

#### Truy vết nghiệp vụ / prototype

| Activity | FR / QD liên quan | TC nguồn đối chiếu | SCR liên quan |
|---|---|---|---|
| AD-C01 | FR-C02.1…FR-C02.6, FR-C02.8; FR-C03.1…FR-C03.6; QD-01, QD-03…QD-05, QD-10, QD-12 | TC-02…TC-05, TC-09, TC-11, TC-17; các phần phía khách | SCR-C02, SCR-C03, SCR-C05, SCR-C09, SCR-C10, SCR-C13…SCR-C15, SCR-C17, SCR-C18 |
| AD-C02 | FR-C02.2, FR-C02.3, FR-C02.5…FR-C02.7; FR-C04.2; FR-C05.1; QD-01, QD-04, QD-05, QD-07, QD-12 | TC-02, TC-03, TC-05, TC-17, TC-19; hủy PENDING theo QD-07 chưa có TC riêng bao phủ toàn bộ | SCR-C03, SCR-C07 (biến thể hủy PENDING), SCR-C11, SCR-C15, SCR-C17, SCR-C19 |
| AD-C03 | FR-C02.7, FR-C02.8; FR-C03.5; FR-C04.1, FR-C04.2; FR-C05.9; QD-01, QD-12 | TC-11, TC-17, TC-19; cần phối hợp TV3 về kết quả duyệt | SCR-C03, SCR-C04, SCR-C11, SCR-C14, SCR-C15, SCR-C17, SCR-C19 |
| AD-C04 | FR-C05.2…FR-C05.4, FR-C05.7…FR-C05.9; QD-01, QD-05…QD-07, QD-09, QD-10, QD-12 | TC-07, TC-09, TC-10 (phần đã trả), TC-17 | SCR-C06, SCR-C13…SCR-C17 |
| AD-C05 | FR-C05.1, FR-C05.2, FR-C05.4…FR-C05.9; QD-01, QD-05…QD-10, QD-12 | TC-07…TC-10, TC-17; TC-12 chỉ phối hợp đóng lượt | SCR-C03, SCR-C07, SCR-C08, SCR-C13…SCR-C17, SCR-C19 |

Prototype chỉ mô phỏng kết quả; ảnh AD-C02 không có nghĩa prototype khách đã thực hiện duyệt, transaction hoặc kết nối KDS thật. Cập nhật tổng hợp trong `09-traceability.md`.

### A.3. Pha chế / Giao nước

#### AD-B — Pha chế và giao nước

![Sơ đồ hoạt động pha chế và giao nước](assets/members/TV2-Nguyen-Ho-Quang-Tien/diagrams/activity-tv2.png)

#### AD-B-Lưu — Kiểm tra và lưu cập nhật

![Sơ đồ kiểm tra và lưu cập nhật](assets/members/TV2-Nguyen-Ho-Quang-Tien/diagrams/activity-save-tv2.png)

AD-B gọi AD-B-Lưu khi cập nhật tiến độ dòng món. Chỉ kết quả lưu thành công cho phép công bố trạng thái mới và tiếp tục luồng nghiệp vụ. Nếu thao tác bị từ chối, lưu thất bại hoặc kết quả chưa xác định, hệ thống trả phản hồi tương ứng để người dùng kiểm tra lại.

### A.4. Phục vụ / Bàn / Thanh toán

![Chốt hóa đơn, thu tiền và kết thúc lượt](assets/integration/diagrams/payment-activity.png)

[SVG](assets/integration/diagrams/payment-activity.svg) · [PlantUML](sources/integration/diagrams/payment-activity.puml)

AD-PAY áp dụng cho hóa đơn toàn bộ hoặc riêng, luôn có bước chốt trước thu. Không khóa theo tiến độ món bằng PAID; không suy luận mất phản hồi là chưa lưu. Mỗi lần thực hiện workflow kết thúc bằng kết quả thu, mở lại, từ chối hoặc chờ xác minh; chỉ nhánh đủ điều kiện mới kết thúc lượt.

### A.5. Quản trị / Báo cáo

#### Mục đích
Mô tả trình tự từ lúc quản lý chọn khoảng ngày đến khi hệ thống tổng hợp doanh thu. Sơ đồ nhấn mạnh hai mốc thời gian khác nhau:
- Tra cứu đơn (UC-A05): lọc theo ngày tạo đơn.
- Báo cáo doanh thu (UC-A06): cộng khoản thu theo thời điểm xác nhận thu tiền.

#### Sơ đồ
```mermaid
flowchart TD
    S([Bắt đầu]) --> A[Quản lý mở Thống kê doanh thu]
    A --> B[Hệ thống hiển thị bộ chọn khoảng ngày]
    B --> C[Quản lý nhập ngày bắt đầu và ngày kết thúc]
    C --> D{Khoảng ngày hợp lệ?}
    D -- Không --> E[Thông báo ngày bắt đầu phải <= ngày kết thúc]
    E --> B
    D -- Có --> F[Kiểm tra phiên và quyền quản lý]
    F --> G{Có quyền?}
    G -- Không --> H[Thông báo không có quyền]
    H --> Z([Kết thúc])
    G -- Có --> I[Lấy khoản thu đã xác nhận theo thời điểm thu, UTC+7]
    I --> J[Tính tổng doanh thu đã thu]
    J --> K[Đếm đơn hoàn tất theo thời điểm hoàn tất, mỗi đơn một lần]
    K --> L{Có dữ liệu?}
    L -- Không --> M[Hiển thị 0 VND và 0 đơn]
    L -- Có --> N[Hiển thị doanh thu và số đơn hoàn tất]
    M --> O[Quản lý xem kết quả]
    N --> O
    O --> Z
```

#### Swimlane / trách nhiệm
- **Quản lý:** chọn khoảng thời gian và xem kết quả.
- **Website:** xác thực phiên, kiểm tra dữ liệu đầu vào, gọi dịch vụ báo cáo, trình bày số liệu.
- **Backend / Reporting Service:** truy vấn payment records, áp dụng UTC+7, tính doanh thu và số đơn hoàn tất.

#### Đối chiếu với UC-A06
Các bước chọn ngày, kiểm tra khoảng, truy vấn khoản thu, tính doanh thu và hiển thị kết quả khớp với kịch bản chính và các nhánh 4a/5a/6a của UC-A06. Sơ đồ thể hiện trình tự xử lý của UC-A06, bổ sung góc nhìn quy trình cho đặc tả Use Case.

<a id="appendix-b"></a>
## Phụ lục B. State Chart

### B.1. Khách hàng / Đặt món — TV1

Đối tượng: một yêu cầu đặt món đầu tiên đã lưu tạm; không phải vòng đời đơn, lượt phục vụ hay dòng món. Trạng thái tài liệu: PENDING VALIDATION.

![Vòng đời yêu cầu đặt món đầu tiên](assets/members/TV1-Cao-Xuan-Duong/diagrams/state/customer-request-state.png)

#### Danh mục trạng thái/kết quả

| Nhãn trong hình | Ý nghĩa với đối tượng yêu cầu | Có phải mã trạng thái nguồn? | Bất biến / giới hạn |
|---|---|---|---|
| Chờ duyệt — PENDING | Yêu cầu đã lưu tạm nhưng chưa chính thức | **PENDING** được nguồn nêu trực tiếp | Chưa chuyển KDS; chưa báo tiếp nhận chính thức; giữ giá khách xác nhận lúc gửi. |
| Đã tiếp nhận chính thức | Yêu cầu được duyệt hợp lệ và dữ liệu chính thức đã commit | Nhãn nghiệp vụ có căn cứ QD-04/QD-12; không tự đặt enum mới | Chỉ thông báo chính thức/chuyển pha chế sau commit. Kết thúc vòng đời xử lý yêu cầu đầu, đơn/món tiếp tục ở mô hình khác. |
| Đã hủy yêu cầu tạm | Khách hủy hợp lệ khi yêu cầu còn PENDING | Nhãn kết quả theo QD-07/QD-12; chưa quy định enum lưu trữ | Không tự hủy món chính thức đã được duyệt; không chuyển yêu cầu tạm đã hủy sang pha chế. |
| Đã hết hạn | Yêu cầu tạm được xác định đã hết hạn | Nhãn kết quả theo QD-12/TC-19; chưa quy định enum/TTL cụ thể | Không được duyệt hoặc chuyển pha chế; thiếu dữ liệu bộ đệm không tự chứng minh trạng thái này. |
| Bị từ chối tiếp nhận | Món không hợp lệ khi kiểm tra lại trước duyệt nên cả lượt gửi không được tiếp nhận | Nhãn kết quả theo QD-04/TC-03; không tự đặt enum từ chối | Không tự nhận riêng món còn hợp lệ, không tạo yêu cầu pha chế từ lượt bị từ chối. |

Các alias `Pending`, `Accepted`, `Canceled`, `Expired`, `Rejected` chỉ là tên tham chiếu trong PlantUML. Nhãn kết quả giúp mô hình hóa vòng đời khái niệm, **không phải đề xuất thêm trường hoặc giá trị enum vào schema/API**. Chưa quyết định nơi/thời gian lưu kết quả mã yêu cầu, xem Q-C02.

#### Bảng chuyển tiếp và truy vết

| ID | Từ → Đến | Sự kiện | Guard | Kết quả / hành động | Nguồn |
|---|---|---|---|---|---|
| ST-C01 | Initial → PENDING | Lưu tạm thành công | Yêu cầu đầu hợp lệ đúng bàn; dữ liệu/số lượng/món/giá đã được kiểm tra trước lưu | Lưu lựa chọn và giá khách xác nhận; hiển thị chờ duyệt | UC-C02/M4…M6; FR-C02.1…FR-C02.4; QD-01, QD-04, QD-05, QD-12; TC-02…TC-04 |
| ST-C02 | PENDING → Đã tiếp nhận chính thức | Phục vụ duyệt yêu cầu | Có quyền, đã xác minh khách thực; yêu cầu chưa hủy/hết hạn; bàn/lượt/món hợp lệ và commit PostgreSQL thành công | Ghi đúng lượt/đơn, giữ giá PENDING; sau commit mới thông báo chính thức/chuyển pha chế | UC-C02 điểm phối hợp; UC-C04/A1; FR-C02.5; QD-01, QD-04, QD-05, QD-12; TC-02, TC-05, TC-19 |
| ST-C03 | PENDING → Đã hủy yêu cầu tạm | Khách xác nhận hủy | Có quyền với yêu cầu và yêu cầu còn PENDING tại thời điểm xử lý | Ghi nhận hủy tạm; không KDS | UC-C06/A1; FR-C05.1; QD-07, QD-12; TC-17 phần cạnh tranh, chưa có TC nguồn riêng bao phủ toàn bộ hủy PENDING |
| ST-C04 | PENDING → Đã hết hạn | Phát sinh hết hạn theo chính sách | Xác định hết hạn khi yêu cầu chưa chính thức | Báo hết hạn; không duyệt/chuyển KDS | UC-C02 điểm phối hợp, UC-C04/A1; FR-C02.7; QD-12; TC-19 |
| ST-C05 | PENDING → Bị từ chối tiếp nhận | Kiểm tra món lại trước duyệt | Yêu cầu còn PENDING và có món không hợp lệ | Từ chối cả lượt, nêu món/lý do, không KDS | UC-C02 điểm phối hợp; FR-C02.2; QD-04; TC-03 |
| ST-C06 | PENDING giữ nguyên (xử lý sự kiện nội bộ) | Duyệt nhưng lưu chính thức thất bại đã xác định | Chưa commit; yêu cầu tạm vẫn tồn tại, còn hiệu lực, chưa hủy | Không báo thành công, không xóa tạm trước lưu thành công, không phát món xuống KDS | FR-C02.5; QD-12; TC-19 |
| ST-C07 | Mỗi kết quả cuối → Final | Hoàn tất xử lý yêu cầu đầu | Có kết quả nghiệp vụ tương ứng đã xác định | Kết thúc **phạm vi yêu cầu đầu**, không đóng lượt/đơn hoặc xóa lịch sử | Ranh giới mô hình; QD-01, QD-04, QD-07, QD-12 |

Không phải cứ bấm duyệt là có ST-C02. Món/giá/quyền/lượt phải được kiểm tra theo nguồn và commit thành công; hai người duyệt cùng mã không tạo kết quả nghiệp vụ thứ hai. Khi hủy/hết hạn/duyệt cạnh tranh, chỉ kết quả còn hợp lệ tại thời điểm ghi nhận được chấp nhận theo QD-12; không coi các mũi tên là các nhánh chạy đồng thời.

#### Trường hợp không tự tạo trạng thái mới

- **Chưa gửi / giỏ đang chọn:** nằm trước đối tượng đã lưu tạm, không thêm trạng thái DRAFT vào proposal. Lưu tạm thất bại trước ST-C01 thì chưa vào vòng đời này.
- **Đang duyệt:** không tạo trạng thái APPROVING/PROCESSING vì nguồn chưa định nghĩa. Sơ đồ mô tả thay đổi có kết quả đã ghi nhận, không mô tả transaction trung gian.
- **Commit thất bại xác định:** ST-C06 chỉ giữ PENDING nếu yêu cầu vẫn hiệu lực; không tự đặt FAILED. Nếu đã hết hạn, áp dụng ST-C04; nếu dữ liệu bộ đệm mất/chưa rõ, cần kiểm tra lại, không tự khẳng định còn PENDING.
- **Mất kết nối/chưa rõ kết quả:** là mức hiểu biết của giao diện, không phải trạng thái của yêu cầu. Yêu cầu thực tế có thể đã chính thức/hủy/hết hạn; dùng AD-C03 và cùng mã để kiểm tra. Không có trạng thái UNKNOWN trong hình.
- **Kiểm tra mã/gửi lại cùng yêu cầu:** không tạo yêu cầu hoặc chuyển trạng thái lần nữa chỉ vì truy vấn/retry; trả kết quả đã ghi nhận sau kiểm tra quyền. Không tự vẽ self-loop cho mất phản hồi vì không thể bảo đảm trạng thái thực không đổi.
- **Lỗi bộ đệm:** phải thông báo theo QD-12, không mặc nhiên là hết hạn hoặc chưa commit. Cách xác định/tra cứu kết quả còn Q-C02; không tự thêm trạng thái CACHE_ERROR.
- **Giá thực đơn đổi sau lưu PENDING:** giá đã xác nhận được giữ; không chuyển trạng thái chỉ do giá đổi. Món hết khi kiểm tra lại có thể dẫn ST-C05.
- **Quyền phục vụ sai/không có khách thực:** không chuyển sang đã tiếp nhận; chưa tự tạo “bị từ chối” chỉ vì thao tác duyệt của người không có quyền. Kết quả từ chối tiếp nhận trong hình chỉ dành cho điều kiện nguồn đã nêu ở ST-C05.

ST-C06 được ghi **bên trong PENDING như xử lý sự kiện nội bộ**, không vẽ một vòng thoát/nhập lại trạng thái. Vì vậy không chạy lại entry để kéo dài TTL, chốt giá lại hoặc tạo yêu cầu mới. Hình không có entry/exit action; chính sách hết hạn thực tế vẫn TBD.

#### Chuyển tiếp bị cấm và điểm ranh giới

| Không cho phép | Lý do |
|---|---|
| PENDING → chính thức chỉ vì có QR/bàn ACTIVE hoặc nhân viên bấm duyệt | Phải có quyền, khách thực, dữ liệu hợp lệ và commit; QD-01/QD-04/QD-12. |
| Đã hủy / Đã hết hạn / Bị từ chối → Đã tiếp nhận qua duyệt mã cũ | Không tự khôi phục yêu cầu đã kết thúc; kiểm tra lại kết quả mã và điều kiện gửi mới theo nguồn, không tạo KDS từ yêu cầu hết hạn. |
| Đã tiếp nhận → Đã hủy yêu cầu tạm | Sau tiếp nhận, muốn hủy phải xét dòng món và trạng thái đơn qua UC-C06/AD-C05, không hủy PENDING nữa. |
| Kết quả cuối → PENDING qua retry | Cùng mã không tạo vòng đời mới, không làm mất kết quả đã ghi nhận; QD-12. |
| PENDING → PREPARING/READY/SERVED/PAID | Đây là trạng thái dòng món/thanh toán ở đối tượng khác, không phải yêu cầu tạm. |
| Final → đóng bàn / hoàn tiền | Final chỉ hết phạm vi sơ đồ; không tự cấp hành vi thanh toán hay đóng lượt. |

### B.2. Pha chế / Giao nước — TV2

Đối tượng được mô hình hóa là **một dòng món đã được tiếp nhận chính thức**.

![State Chart vòng đời dòng món](assets/members/TV2-Nguyen-Ho-Quang-Tien/diagrams/state-chart-tv2.png)

#### Bảng chuyển trạng thái

| Từ trạng thái | Sự kiện | Điều kiện [guard] | Hành động / action | Đến trạng thái |
|---|---|---|---|---|
| Chưa có dòng món chính thức | Duyệt/lưu yêu cầu | `[commit thành công]` | Phát dòng món xuống KDS | Chờ pha chế (`CONFIRMED`) |
| Chờ pha chế | Pha chế chọn bắt đầu | `[đúng quyền; trạng thái còn hợp lệ]` | Ghi người và thời điểm bắt đầu | Đang pha chế (`PREPARING`) |
| Đang pha chế | Pha chế chọn hoàn tất | `[đúng quyền; trạng thái còn hợp lệ]` | Đưa vào hàng chờ giao, cập nhật tiến độ | Đã pha xong (`READY`) |
| Đã pha xong | Phục vụ xác nhận đã giao | `[đúng quyền; đã giao thực tế; trạng thái còn hợp lệ]` | Ghi người/thời điểm giao, cập nhật tiến độ | Đã giao (`SERVED`) |
| Chờ pha chế | Pha chế báo không thể phục vụ | `[có lý do; đúng quyền]` | Lưu lý do, thông báo khách, ngăn chốt thanh toán | Chờ xử lý |
| Đang pha chế | Pha chế báo không thể phục vụ | `[có lý do; đúng quyền]` | Lưu lý do, thông báo khách, ngăn chốt thanh toán | Chờ xử lý |
| Chờ pha chế | Khách hủy món | `[đơn mở; còn được phép hủy]` | Loại khỏi tiền, giữ dấu vết | Đã hủy |
| Chờ xử lý | Khách xác nhận hủy | `[yêu cầu hợp lệ]` | Loại khỏi tiền, giữ lý do và dấu vết | Đã hủy |

#### Trạng thái cuối và sự kiện bị cấm

- `SERVED` và Đã hủy dẫn đến điểm kết thúc vòng đời dòng món.
- Không có chuyển ngược `PREPARING → CONFIRMED`, `READY → PREPARING` hoặc `SERVED → READY`.
- Không có chuyển trực tiếp `CONFIRMED → READY` hay `READY → PAID`.
- Pha chế không tạo chuyển `READY → SERVED`; phục vụ không tạo các chuyển pha chế.
- Khi guard sai hoặc không có transition tương ứng, hệ thống từ chối và giữ trạng thái hiện tại.
- Món thay thế tạo **dòng món mới** theo giá hiện hành; không chuyển dòng Chờ xử lý trở lại `CONFIRMED`.

### B.3. Đơn hàng và hóa đơn thanh toán

![Vòng đời đơn hàng và hóa đơn — hai đối tượng riêng](assets/integration/diagrams/order-payment-state.png)

[SVG](assets/integration/diagrams/order-payment-state.svg) · [PlantUML](sources/integration/diagrams/order-payment-state.puml)

| Đối tượng | Nhãn nghiệp vụ dùng trong báo cáo | Giới hạn |
|---|---|---|
| Bàn | Trống; Đang phục vụ; Ngừng sử dụng | Một bàn tối đa một lượt mở; không ngừng sử dụng khi còn lượt. |
| Lượt phục vụ | Đang mở; Đã kết thúc | Nhận diện khách/đơn đúng lượt, không trao quyền theo QR đơn thuần. |
| Đơn hàng | Đang mở; Chờ thanh toán; Đã thanh toán; Đã hủy | Thu riêng chưa hết thì trở lại Đang mở; chỉ đóng khi đủ QD-10. |
| Hóa đơn toàn bộ/riêng | Chờ thu; Đã thu; Đã hủy trước thu | Mỗi đơn vị món chỉ thuộc tối đa một hóa đơn chờ/đã thu; không hoàn tiền tự động. |
| Dòng món | CONFIRMED; PREPARING; READY; SERVED; Chờ xử lý; Đã hủy | Tiến độ riêng, không dùng trạng thái hóa đơn thay tiến độ. |

PENDING là yêu cầu chưa duyệt, không phải trạng thái của dòng món chính thức. Chưa rõ kết quả là trạng thái nhận biết của giao diện, không tự tạo enum cho đơn/hóa đơn. Nhãn tiếng Việt không quyết định mã kỹ thuật ở API/CSDL.

### B.4. Quản trị / Báo cáo — TV4

#### Kết luận

Miền Quản trị / Báo cáo không có State Chart riêng. Các chức năng thuộc miền này chủ yếu là thao tác quản trị dữ liệu và truy vấn thông tin; vòng đời trạng thái của đơn hàng, dòng món và thanh toán được mô hình hóa trong các miền nghiệp vụ tương ứng.

#### Cơ sở phân tích

- **Phiên đăng nhập:** có các trạng thái hợp lệ, đã đăng xuất hoặc bị thu hồi. Các điều kiện hiệu lực và thu hồi phiên được quy định tại QD-02 và được thể hiện trong UC-A01, UC-A02.
- **Tài khoản nhân viên:** tài khoản được sử dụng hoặc bị khóa. Khi tài khoản bị khóa, phiên đang hoạt động phải mất hiệu lực theo QD-02.
- **Món trong thực đơn:** món có thể đang phục vụ, tạm hết hoặc ngừng bán theo QD-03. Các trạng thái này ảnh hưởng đến khả năng đặt món và được quản lý trong UC-A03.
- **Đơn hàng, dòng món và thanh toán:** vòng đời của các đối tượng này thuộc các miền nghiệp vụ đặt món, pha chế và thanh toán; miền TV4 chỉ thực hiện tra cứu và tổng hợp dữ liệu.

Vì các trạng thái liên quan đến miền TV4 đã được thể hiện bằng điều kiện và luồng xử lý trong các Use Case, việc xây dựng thêm State Chart riêng không làm rõ thêm một vòng đời nghiệp vụ độc lập.

<a id="appendix-c"></a>
## Phụ lục C. Truy vết yêu cầu

Các bảng được giữ theo tác giả. TC là tiêu chí đối chiếu từ proposal, không phải tuyên bố đã kiểm thử đạt trên hệ thống triển khai.

### C.1. Khách hàng / Đặt món — TV1

| CN | FR chi tiết | QD | TC đối chiếu (phần liên quan) | UC | NFR | Activity/State | SCR | Trạng thái |
|---|---|---|---|---|---|---|---|---|
| CN-01 | FR-C01.1…FR-C01.4 | QD-01, QD-03 | TC-01, TC-11 | UC-C01 | NFR-C01, NFR-C02, NFR-C09, NFR-C10 | Chưa có | SCR-C01, SCR-C12, SCR-C14 | PENDING VALIDATION |
| CN-02 | FR-C02.1…FR-C02.8 | QD-01, QD-03…QD-05, QD-12 | TC-02…TC-05, TC-17, TC-19 | UC-C02 | NFR-C01…NFR-C06, NFR-C08…NFR-C10 | AD-C01, AD-C02, AD-C03; SC-C01 | SCR-C02, SCR-C03, SCR-C09…SCR-C11, SCR-C15, SCR-C17, SCR-C18 | PENDING VALIDATION |
| CN-03 | FR-C03.1…FR-C03.6 | QD-01, QD-03…QD-05, QD-10, QD-12 | TC-02…TC-05, TC-09, TC-11, TC-17 | UC-C03 | NFR-C01…NFR-C06, NFR-C08…NFR-C10 | AD-C01, AD-C03; State chưa có | SCR-C02, SCR-C05, SCR-C09, SCR-C10, SCR-C13…SCR-C15, SCR-C17, SCR-C18 | PENDING VALIDATION |
| CN-04 | FR-C04.1…FR-C04.7 | QD-01, QD-06, QD-08…QD-10, QD-12 | TC-06, TC-08, TC-09, TC-11, TC-18 | UC-C04 | NFR-C01…NFR-C03, NFR-C07…NFR-C10; NFR-C11 còn TBD | AD-C02, AD-C03; SC-C01 (kết quả yêu cầu đầu, không phải tiến độ món) | SCR-C03, SCR-C04, SCR-C08, SCR-C11, SCR-C13, SCR-C14, SCR-C19 | PENDING VALIDATION |
| CN-05 | FR-C05.2…FR-C05.4, FR-C05.7…FR-C05.9 | QD-01, QD-05…QD-07, QD-09, QD-10, QD-12 | TC-07, TC-09, TC-10, TC-17 | UC-C05 | NFR-C01…NFR-C05, NFR-C07…NFR-C10 | AD-C04; AD-C03 phục hồi; State chưa có | SCR-C06, SCR-C13…SCR-C17 | PENDING VALIDATION |
| CN-05 | FR-C05.1, FR-C05.2, FR-C05.4…FR-C05.9 | QD-01, QD-05…QD-10, QD-12 | TC-07…TC-10, TC-17; TC-12 chỉ phối hợp kết thúc lượt | UC-C06 | NFR-C01…NFR-C05, NFR-C07…NFR-C10 | AD-C05; AD-C02 hủy PENDING; AD-C03 phục hồi; SC-C01 chỉ hủy yêu cầu tạm | SCR-C07, SCR-C08, SCR-C13…SCR-C17, SCR-C19; hủy PENDING mở từ SCR-C03 | PENDING VALIDATION |


| Nguồn yêu cầu | UC / kịch bản | Actor | TC nguồn / căn cứ bổ sung | Trạng thái |
|---|---|---|---|---|
| FR-C01.1…FR-C01.3 | UC-C01 main, A1, E1 | ACT-C01 | TC-01; món không được đặt mới theo QD-03 | Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý. |
| FR-C01.4, FR-C04.1 | UC-C01 giới hạn quyền; UC-C04/E1 | ACT-C01 | TC-11; QD-01 | Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý. |
| FR-C02.1, FR-C02.4 | UC-C02 main, A1 | ACT-C01 | TC-02 | Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý. |
| FR-C02.2, FR-C03.2 | UC-C02/E1; UC-C03/E2 | ACT-C01 | TC-02, TC-03 | Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý. |
| FR-C02.3, FR-C03.4 | UC-C02/A2 và điểm phối hợp; UC-C03/A2, main | ACT-C01 | TC-04; QD-05 | Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý. |
| FR-C02.6, FR-C03.5 | UC-C02/A3; UC-C03/A3 | ACT-C01 | TC-05, TC-17; QD-12 | Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý. |
| FR-C02.5, FR-C02.7 | UC-C02 điểm phối hợp sau gửi; UC-C04/A1 | ACT-C01 | TC-03, TC-19 (review TV3/TV2) | Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý. |
| FR-C02.8, FR-C03.5, FR-C05.9 | UC-C02/E3; UC-C03/E3; UC-C05/E3; UC-C06/E2 | ACT-C01 | TC-17; QD-12 | Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý. |
| FR-C03.1, FR-C03.6 | UC-C03/E1 | ACT-C01 | TC-09, TC-11; QD-01, QD-10 | Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý. |
| FR-C04.2, FR-C04.3, FR-C04.7 | UC-C04 main, A1 | ACT-C01 | TC-06; QD-06 | Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý. |
| FR-C04.4, FR-C05.5, FR-C05.6 | UC-C04/A2; UC-C06/A2 | ACT-C01 | TC-08; QD-08 | Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý. |
| FR-C04.5, FR-C04.6 | UC-C04 main, A3 | ACT-C01 | TC-09, TC-18 (không thực hiện thu tiền trong UC khách) | Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý. |
| FR-C05.2, FR-C05.3 | UC-C05 main, A1, A2, E2; UC-C06 main | ACT-C01 | TC-07; giá khi tăng theo QD-05 | Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý. |
| FR-C05.4, FR-C05.7 | UC-C05/E1; UC-C06/E1 | ACT-C01 | TC-07, TC-09, TC-10, TC-17 | Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý. |
| FR-C05.1 | UC-C06/A1 | ACT-C01 | QD-07, QD-12; chưa có TC nguồn riêng bao phủ toàn bộ hủy PENDING | Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý. |
| FR-C05.8 | UC-C05/M5; UC-C06/M5 | ACT-C01 | TC-07 phần giữ dấu vết; người/thời điểm/lý do theo QD-07 | Đối chiếu điều kiện quyền, lượt và trạng thái tương ứng trong đặc tả UC; kiểm tra lại tại thời điểm xử lý. |

### C.2. Pha chế / Giao nước — TV2

| CN | QD | TC | UC | Sơ đồ | Màn hình |
|---|---|---|---|---|---|
| CN-06 | QD-02, QD-06, QD-07, QD-12 | TC-06, TC-07, TC-17 | UC-B01; UC-B02 khi không thể phục vụ | D-UC-B, AD-B, AD-B-Lưu, ST-B | SCR-B01, B02, B06, B09–B13 |
| CN-07 | QD-02, QD-06, QD-08, QD-12 | TC-08, TC-17 | UC-B02 | D-UC-B, AD-B, AD-B-Lưu, ST-B | SCR-B03, B06, B07, B09–B11 |
| CN-08 | QD-02, QD-06, QD-12 | TC-06, TC-17 | UC-B03 | D-UC-B, AD-B, AD-B-Lưu, ST-B | SCR-B04–B06, B08–B13 |


| Mã | Sơ đồ |
|---|---|
| D-UC-B | [Use Case pha chế và giao nước](assets/members/TV2-Nguyen-Ho-Quang-Tien/diagrams/use-case-tv2.svg) |
| AD-B | [Hoạt động pha chế và giao nước](assets/members/TV2-Nguyen-Ho-Quang-Tien/diagrams/activity-tv2.svg) |
| AD-B-Lưu | [Kiểm tra và lưu cập nhật](assets/members/TV2-Nguyen-Ho-Quang-Tien/diagrams/activity-save-tv2.svg) |
| ST-B | [Vòng đời dòng món](assets/members/TV2-Nguyen-Ho-Quang-Tien/diagrams/state-chart-tv2.svg) |


| TC | Đặc tả và kết quả cần đạt |
|---|---|
| TC-06 | UC-B01 bước 3–9, UC-B03 bước 1–9: pha chế cập nhật PREPARING/READY; phục vụ xác nhận SERVED; dòng món đã giao rời hàng chờ. SCR-B01/B02/B04/B05/B08. |
| TC-07 | UC-B01 bước 4–5, NFR-B04: nếu hủy được lưu trước thì không cho bắt đầu pha; nếu bắt đầu pha được lưu trước thì từ chối sửa/hủy thông thường. Kiểm tra cả hai thứ tự cập nhật cạnh tranh. |
| TC-08 | UC-B02 nhánh 4a bắt buộc lý do; thành công chuyển Chờ xử lý; không tự thay món và không chốt thanh toán khi chưa xử lý xong. SCR-B03/B07, ST-B. |
| TC-17 | Ngoại lệ của ba UC, NFR-B03–B06, AD-B-Lưu: không cập nhật trùng, không công bố thành công khi chưa xác định kết quả. SCR-B06/B09/B10/B11. |

### C.3. Phục vụ / Bàn / Thanh toán — TV3

| Chức năng gốc (CN) | Quy định nghiệp vụ (QD) | Tiêu chí chấp nhận (TC) | Yêu cầu chức năng (FR) | Use Case tương ứng | Sơ đồ bổ trợ liên quan | Màn hình giao diện (SCR) |
|:---:|:---|:---|:---:|:---:|:---:|:---:|
| **CN-12** | `QD-01`, `QD-04`, `QD-12` | `TC-02`, `TC-19` | **FR-S01** | `UC-S01` (Duyệt đơn & mở lượt) | Activity: AD-SYS tiếp nhận;<br>State: Bàn Trống → Yêu cầu PENDING → Bàn Đang phục vụ | `SCR-S01` (Sơ đồ bàn),<br>`SCR-S02` (Popup duyệt đơn) |
| **CN-12** | `QD-01`, `QD-02` | `TC-01`, `TC-14` | **FR-S02** | `UC-S02` (Quản lý bàn & QR) | State: Quản lý trạng thái bàn (Trống, Ngừng sử dụng) | `SCR-S01` (Sơ đồ & Cấu hình bàn) |
| **CN-09** | `QD-08`, `QD-09`, `QD-10` | `TC-09` | **FR-S03** | `UC-S03` (Kiểm tra & chốt hóa đơn) | Activity: AD-PAY chốt;<br>State: Đơn Đang mở → Chờ thanh toán | `SCR-S03` (Chi tiết đơn & chốt bill),<br>`SCR-S06` (Cảnh báo còn món) |
| **CN-09** | `QD-09`, `QD-10` | `TC-18` | **FR-S04** | `UC-S04` (Tách hóa đơn theo món/SL) | Activity: AD-PAY chọn phần trả riêng;<br>State: Hóa đơn riêng Chờ thu | `SCR-S04` (**DataGridView tách bill**) |
| **CN-09**, **CN-12** | `QD-10`, `QD-11`, `QD-12` | `TC-10`, `TC-11`, `TC-12`, `TC-17`, `TC-18` | **FR-S05** | `UC-S05` (Thu tiền & kết thúc lượt) | Activity: AD-PAY ghi nhận thu/đóng;<br>State: Hóa đơn Chờ thu → Đã thu; chỉ đủ điều kiện mới kết thúc lượt/bàn Trống | `SCR-S05` (Thu tiền & VietQR),<br>`SCR-S01` (Cập nhật bàn về Trống) |
| **CN-09** | `QD-10` | `TC-09` | **FR-S06** | `UC-S06` (Hủy chốt & mở lại đơn) | Activity: AD-PAY mở lại;<br>State: Đơn Chờ thanh toán → Đang mở | `SCR-S03` (Nút Mở lại đơn) |

### C.4. Quản trị / Báo cáo — TV4

| CN | QD | TC | UC | Activity Diagram | State Chart | SCR |
|---|---|---|---|---|---|
| CN-10 | QD-02 | TC-13 | UC-A01, UC-A02 | — | — | SCR-01, SCR-06 |
| CN-11 | QD-02, QD-03, QD-05, QD-12 | TC-03, TC-04, TC-14, TC-17 | UC-A03 | — | — | SCR-02, SCR-06 |
| CN-13 | QD-02, QD-12 | TC-13, TC-14, TC-17 | UC-A04 | — | — | SCR-03, SCR-06 |
| CN-14 | QD-02, QD-05, QD-09, QD-10, QD-11 | TC-15, TC-17 | UC-A05 | — | — | SCR-04, SCR-06 |
| CN-15 | QD-02, QD-09, QD-11, QD-12 | TC-15, TC-16, TC-17 | UC-A06 | `revenue-report-activity.mmd` | — | SCR-05, SCR-06 |


| UC | FR | NFR | Quy tắc / tiêu chí |
|---|---|---|---|
| UC-A01 | FR-A01–FR-A03, FR-A19 | NFR-A01–A03, A08 | QD-02; TC-13 |
| UC-A02 | FR-A04, FR-A19 | NFR-A02, A03, A08 | QD-02; TC-13 |
| UC-A03 | FR-A05–FR-A09, FR-A19 | NFR-A02, A04, A05, A08, A10 | QD-02, QD-03, QD-05, QD-12; TC-03, 04, 14, 17 |
| UC-A04 | FR-A10–FR-A12, FR-A19 | NFR-A01–A04 | QD-02; TC-13, 14 |
| UC-A05 | FR-A13–FR-A14, FR-A19 | NFR-A02, A06–A09, A11 | QD-05, QD-09–QD-11; TC-15, 17 |
| UC-A06 | FR-A15–FR-A18, FR-A19 | NFR-A02, A06–A10 | QD-09, QD-11, QD-12; TC-15, 16, 17 |
