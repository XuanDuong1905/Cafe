# PROJECT PROPOSAL

> Lưu ý triển khai 12/12/2026: quy tắc thanh toán từng phần và món báo hết trong tài liệu tham chiếu này là yêu cầu cũ. Đợt handoff mới dùng một hóa đơn thu đủ và loại `UNAVAILABLE` khỏi tiền phải thu; xem [Backend handoff](../../BACKEND-HANDOFF.md).

**Hệ thống quản lý quán cà phê – Nhóm 18**

# 1. Bảng đánh giá thành viên

Thông tin và tỷ lệ đóng góp dưới đây do nhóm cung cấp; các thành viên xác nhận và ký trước khi nộp. 

| MSSV | Họ tên | % đóng góp | Chữ ký | 
| --- | --- | ---: | --- | 
| 24120292 | TV1 – Cao Xuân Dương | 100% |  |
| 24120463 | TV2 – Nguyễn Hồ Quang Tiến | 100% |  |
| 24120389 | TV3 – Từ Quốc Nghĩa | 100% |  |
| 24120137 | TV4 – Lê Hùng Thắng | 100% |  |
---

# 2. Phát biểu bài toán sơ lược — Hệ thống quản lý quán cà phê

## 2.1. Bối cảnh, vấn đề và mục tiêu
### Bối cảnh và vấn đề hiện tại
Một quán cà phê có một địa điểm kinh doanh, phục vụ khách tại bàn và mua mang đi. Hiện nay, nhân viên ghi nhận yêu cầu gọi món trên giấy hoặc order trực tiếp tại quầy, chuyển thông tin cho nhân viên pha chế và tính tiền khi khách yêu cầu thanh toán. Quản lý tổng hợp doanh thu từ các phiếu bán hàng vào cuối ngày.

Trong giờ cao điểm, cách làm này có thể dẫn đến thất lạc phiếu, ghi nhận thiếu món hoặc chậm cập nhật khi khách thay đổi yêu cầu. Việc kiểm tra trạng thái đơn và tổng hợp doanh thu cũng mất thời gian do thông tin được lưu rời rạc. Vì vậy, quán có nhu cầu xây dựng website để tập trung thông tin và hỗ trợ quá trình bán hàng.

> Đây là bối cảnh giả định sử dụng để đưa ra bài toán cho phát triển dự án.

### Mục tiêu

Website được xây dựng nhằm hỗ trợ khách hàng tự đặt món tại bàn, chuyển yêu cầu đến nhân viên pha chế và hỗ trợ nhân viên phục vụ giao nước, thanh toán. Hệ thống giúp hạn chế việc truyền đạt yêu cầu qua nhiều người và tập trung thông tin đơn hàng để quán theo dõi hoạt động bán hàng.

Các đối tượng trực tiếp sử dụng website gồm khách hàng, nhân viên pha chế, nhân viên phục vụ và quản lý. Khách hàng truy cập trang đặt món bằng mã QR tại bàn. Nhân viên pha chế tiếp nhận và cập nhật tiến độ chuẩn bị món; nhân viên phục vụ giao nước và thực hiện thanh toán; quản lý cập nhật danh mục món, giá bán, tài khoản nhân viên và theo dõi doanh thu.

## 2.2. Mô tả nghiệp vụ và nhu cầu sử dụng

### Quản lý thông tin món và giá bán

Quản lý cập nhật danh mục món được kinh doanh tại quán. Mỗi món có tên, nhóm món, thông tin mô tả, giá bán và tình trạng phục vụ. Khi một món tạm hết, quản lý cập nhật tình trạng để khách hàng không tiếp tục đặt món đó. Việc thay đổi giá bán không làm thay đổi đơn giá của các món đã được ghi nhận trong đơn.

### Đặt món thông qua mã QR

Mỗi bàn được bố trí một mã QR dẫn đến trang đặt món của quán và xác định bàn tương ứng. Khách hàng quét mã bằng điện thoại để xem thực đơn, lựa chọn món, số lượng và nhập ghi chú nếu có. Trước khi gửi yêu cầu, khách có thể kiểm tra và điều chỉnh nội dung đã chọn.

Khi khách xác nhận đặt món, hệ thống kiểm tra thông tin và tình trạng phục vụ của các món. Nếu yêu cầu hợp lệ và bàn chưa có lượt phục vụ đang mở, hệ thống lưu tạm yêu cầu chờ duyệt, thông báo trạng thái chờ xác nhận và gửi thông báo đến nhân viên phục vụ. Nhân viên kiểm tra có khách thực tại bàn rồi duyệt đơn, mở lượt và lưu đơn chính thức trước khi chuyển pha chế. Yêu cầu tạm chưa duyệt có thể hết hạn và chưa được xem là đơn đã tiếp nhận chính thức. Nếu món không còn được phục vụ, website thông báo để khách điều chỉnh lựa chọn.

Trong cùng một lượt phục vụ tại bàn, khách có thể gọi thêm món bằng cách tiếp tục truy cập trang đặt món. Các lượt đặt bổ sung hợp lệ của khách có quyền tham gia lượt đang mở được lưu trực tiếp vào đơn của bàn và chuyển pha chế, không cần duyệt lại.

### Pha chế và giao nước

Nhân viên pha chế xem các yêu cầu đặt món, gồm thông tin bàn, món, số lượng và ghi chú của khách. Khi bắt đầu hoặc hoàn thành việc pha chế, nhân viên cập nhật trạng thái để các bên liên quan theo dõi.

Nhân viên phục vụ xem danh sách món đã hoàn thành, giao nước đến đúng bàn và xác nhận đã giao trên hệ thống. Khách hàng có thể xem tiến độ xử lý những món đã đặt trên website.

### Điều chỉnh yêu cầu và xử lý trường hợp phát sinh

Khách hàng có nhu cầu điều chỉnh hoặc hủy món đã đặt. Quyền thực hiện phụ thuộc vào trạng thái xử lý của món và quy định của quán. Hệ thống cần kiểm tra điều kiện trước khi chấp nhận thay đổi, đồng thời cập nhật thông tin cho nhân viên pha chế và số tiền của đơn.

Nếu một món đã được tiếp nhận nhưng không thể phục vụ, nhân viên pha chế ghi nhận lý do trên hệ thống. Khách hàng được thông báo để lựa chọn đổi hoặc hủy món theo quy định của quán. Điều kiện sửa, hủy và cách xác nhận món thay thế cần được thống nhất khi phân tích yêu cầu.

### Thanh toán và kết thúc đơn

Khi khách yêu cầu thanh toán, nhân viên phục vụ kiểm tra đơn của bàn và thông báo tổng tiền. Số tiền được xác định từ số lượng và đơn giá đã ghi nhận của các món, không bao gồm những món đã hủy hợp lệ. Bản đầu không áp dụng giảm giá hoặc phụ phí.

Đối với trường hợp nhiều khách ngồi chung bàn muốn thanh toán riêng (ngồi ghép hoặc nhóm chia tiền), nhân viên phục vụ kiểm tra danh sách món của bàn trên hệ thống, ghi nhận những món khách đã sử dụng để tách hóa đơn cha thành hóa đơn con tương ứng và tiến hành thanh toán riêng phần món đó. Mỗi hóa đơn con sau khi thanh toán thành công đều được lưu trữ độc lập vào cơ sở dữ liệu với đầy đủ thông tin giao dịch (chi tiết món, số tiền, hình thức thanh toán, thời gian). Các món còn lại chưa thanh toán vẫn được lưu giữ trong đơn của bàn để phục vụ các lần thanh toán tiếp theo.

Sau khi toàn bộ các món trong đơn của bàn đã được thanh toán hoàn tất (thanh toán một lần toàn bộ bàn hoặc đã thanh toán hết qua các hóa đơn con), nhân viên phục vụ xác nhận đóng bàn. Hệ thống kết thúc lượt phục vụ của bàn, lưu toàn bộ thông tin giao dịch, chuyển trạng thái bàn về bàn trống và tách các yêu cầu đặt món của lượt khách tiếp theo khỏi đơn đã thanh toán.

### Theo dõi hoạt động và quyền sử dụng

Quản lý có nhu cầu xem các đơn hàng và doanh thu theo khoảng thời gian lựa chọn. Doanh thu được tổng hợp từ các hóa đơn đã xác nhận thu tiền, kể cả hóa đơn riêng của bàn còn mở, theo thời điểm thu tiền. Phần tiền chưa thu không tính vào doanh thu; số đơn hoàn tất chỉ tăng khi toàn bộ đơn đã thanh toán.

Khách hàng sử dụng trang đặt món và theo dõi đơn của lượt phục vụ tại bàn. Nhân viên pha chế, nhân viên phục vụ và quản lý đăng nhập bằng tài khoản được cấp, chỉ được thực hiện các thao tác phù hợp với vai trò. Nhân viên phục vụ phụ trách giao nước và thanh toán; việc đặt món do khách hàng trực tiếp thực hiện trên website.

## 2.3. Phạm vi và giới hạn của hệ thống

### Trong phạm vi

Website phục vụ một quán cà phê, hỗ trợ khách tại bàn quét mã QR để đặt món, gọi thêm, theo dõi và điều chỉnh đơn theo quy định. Nhân viên pha chế cập nhật tiến độ; nhân viên phục vụ duyệt yêu cầu đầu tiên và mở lượt, giao nước và ghi nhận thanh toán (bao gồm thanh toán toàn bộ bàn hoặc tách hóa đơn theo món). Quản lý cập nhật món, giá bán, bàn, tài khoản, phân quyền và xem doanh thu.

### Ngoài phạm vi

Không hỗ trợ đặt món từ xa, mua mang đi, giao hàng, nhiều chi nhánh, quản lý kho, nhân sự hoặc khách hàng thân thiết. Không tích hợp cổng thanh toán, xác thực giao dịch ngân hàng, hóa đơn điện tử và hoàn tiền sau thanh toán.

### Giới hạn và trách nhiệm

Nhân viên trực tiếp pha chế, giao nước và xác nhận đã nhận tiền. Hệ thống phân biệt đơn theo từng lượt phục vụ tại bàn và chưa hỗ trợ hoạt động khi mất kết nối.

## 2.4. Môi trường hoạt động và ràng buộc

### Môi trường hoạt động

Website được truy cập qua trình duyệt trên điện thoại, máy tính bảng hoặc máy tính có kết nối Internet. Khách quét QR để đặt món mà không cần cài ứng dụng. Dữ liệu được lưu tập trung trên máy chủ; công nghệ cụ thể được trình bày trong phần giải pháp đề xuất.

### Ràng buộc

Mã QR phải xác định đúng bàn và đơn phải gắn với đúng lượt phục vụ. Nhân viên đăng nhập, được phân quyền theo vai trò; kết nối sử dụng HTTPS.

Hệ thống giữ nguyên đơn giá đã ghi nhận, kiểm soát cập nhật đồng thời và tránh trùng đơn hoặc thanh toán nhiều lần. Chỉ thông báo thao tác thành công khi dữ liệu đã được lưu. Công nghệ và triển khai phải phù hợp với nguồn lực nhóm và yêu cầu học phần.

Giao diện website sử dụng React và TypeScript, kết hợp HTML và CSS, với thiết kế responsive phù hợp với các kích thước màn hình. Dữ liệu được lưu trữ trong PostgreSQL; giao diện trao đổi dữ liệu thông qua API của backend, không truy cập trực tiếp cơ sở dữ liệu. Công nghệ backend sẽ được xác định trong phần giải pháp đề xuất.

Mã QR dẫn đến trang đặt món và xác định bàn tương ứng. Hệ thống sử dụng HTTPS, xác thực tài khoản và phân quyền cho nhân viên, quản lý. Mã nguồn được quản lý bằng Git và lưu trên GitHub.

---

# 3. Giải pháp đề xuất

## 3.1. Phần mềm

### 3.1.1. Danh sách các chức năng phần mềm

**Phụ trách:** Nguyễn Hồ Quang Tiến.

#### User story và chức năng

**Lượt phục vụ** là một lần đón và phục vụ khách tại một bàn. **Đơn hàng** tập hợp các món đã đặt trong lượt đó, kể cả món gọi thêm. Mỗi lượt đặt có thể có tiến độ riêng để món gọi thêm không làm thay đổi trạng thái của món đã giao.

Mức ưu tiên dùng để sắp xếp công việc dự kiến:

- **Cao:** cần cho luồng đặt món, pha chế, giao nước và thanh toán, hoặc để kiểm soát quyền và dữ liệu của luồng này.
- **Trung bình:** vẫn thuộc phạm vi dự án, có thể thực hiện sau khi luồng bán hàng chính đã hoạt động.

| Mã | Chức năng | Vai trò | User story | Quy định liên quan | Ưu tiên |
| --- | --- | --- | --- | --- | --- |
| CN-01 | Truy cập bàn và xem thực đơn qua QR | Khách hàng | Là khách hàng, tôi muốn quét mã QR tại bàn để xem món, giá bán và tình trạng phục vụ, để chọn món mà không phải chờ nhân viên mang thực đơn. | QD-01, QD-03 | Cao |
| CN-02 | Chọn món và gửi yêu cầu đặt món | Khách hàng | Là khách hàng, tôi muốn chọn món, số lượng, ghi chú và kiểm tra trước khi gửi, để quán nhận đúng yêu cầu; lần đặt đầu tiên hiển thị chờ nhân viên xác nhận. | QD-01, QD-03, QD-04, QD-05, QD-12 | Cao |
| CN-03 | Gọi thêm món | Khách hàng | Là khách hàng, tôi muốn gọi thêm món vào đơn đang dùng tại bàn, để cả lượt phục vụ được tính tiền chung. | QD-01, QD-03, QD-04, QD-05, QD-10, QD-12 | Cao |
| CN-04 | Xem đơn và tiến độ món | Khách hàng | Là khách hàng, tôi muốn xem lại món đã đặt, số tiền tạm tính và tiến độ từng món, để biết quán đã nhận yêu cầu và món nào còn đang chuẩn bị. | QD-01, QD-06, QD-08, QD-09 | Cao |
| CN-05 | Điều chỉnh hoặc hủy món đã đặt | Khách hàng | Là khách hàng, tôi muốn sửa số lượng, ghi chú hoặc hủy món khi còn được phép, để xử lý việc đặt nhầm trước khi quán pha chế. | QD-05, QD-06, QD-07, QD-08, QD-10, QD-12 | Cao |
| CN-06 | Tiếp nhận và cập nhật tiến độ pha chế | Nhân viên pha chế | Là nhân viên pha chế, tôi muốn xem yêu cầu theo bàn, món, số lượng và ghi chú, rồi đánh dấu lúc bắt đầu và pha xong, để tránh bỏ sót món và báo cho phục vụ đến nhận. | QD-02, QD-06, QD-07, QD-12 | Cao |
| CN-07 | Báo món không thể phục vụ | Nhân viên pha chế | Là nhân viên pha chế, tôi muốn ghi nhận món không thể làm cùng lý do, để khách biết và quyết định đổi hoặc hủy món. | QD-02, QD-06, QD-08, QD-12 | Cao |
| CN-08 | Theo dõi và xác nhận giao nước | Nhân viên phục vụ | Là nhân viên phục vụ, tôi muốn xem món đã pha xong kèm số bàn và xác nhận sau khi giao, để giao đúng bàn và không giao trùng. | QD-02, QD-06, QD-12 | Cao |
| CN-09 | Kiểm tra đơn, tách hóa đơn và ghi nhận thanh toán | Nhân viên phục vụ | Là nhân viên phục vụ, tôi muốn kiểm tra món và tổng tiền, thu toàn bộ hoặc tách hóa đơn theo món/số lượng khách chọn, để lưu đúng khoản đã thu và phần còn phải trả. | QD-02, QD-08, QD-09, QD-10, QD-12 | Cao |
| CN-10 | Đăng nhập và đăng xuất | Nhân viên pha chế, nhân viên phục vụ, quản lý | Là người làm việc tại quán, tôi muốn đăng nhập bằng tài khoản được cấp và đăng xuất khi dùng xong, để các thao tác được ghi nhận đúng người và đúng quyền. | QD-02 | Cao |
| CN-11 | Quản lý thực đơn và giá bán | Quản lý | Là quản lý, tôi muốn thêm, cập nhật món, nhóm món, mô tả, giá và tình trạng phục vụ, để khách xem đúng thực đơn đang bán. | QD-02, QD-03, QD-05 | Cao |
| CN-12 | Quản lý bàn, mã QR và lượt phục vụ | Quản lý, nhân viên phục vụ | Là quản lý, tôi muốn quản lý bàn và QR để khách truy cập đúng bàn. Là nhân viên phục vụ, tôi muốn kiểm tra khách thực, duyệt yêu cầu đầu để mở lượt và kết thúc khi trả hết, để đơn của các lượt khách không bị lẫn nhau. | QD-01, QD-02, QD-10, QD-12 | Cao |
| CN-13 | Quản lý tài khoản và quyền nhân viên | Quản lý | Là quản lý, tôi muốn cấp tài khoản, gán vai trò và khóa tài khoản không còn sử dụng, để chỉ người đang phụ trách mới có thể thao tác trên hệ thống. | QD-02 | Cao |
| CN-14 | Tra cứu đơn hàng | Quản lý | Là quản lý, tôi muốn tìm đơn theo mã, bàn, trạng thái và khoảng thời gian, để đối chiếu khi có thắc mắc về món hoặc số tiền đã thu. | QD-02, QD-05, QD-10, QD-11 | Trung bình |
| CN-15 | Thống kê doanh thu | Quản lý | Là quản lý, tôi muốn xem doanh thu và số đơn đã thanh toán theo khoảng thời gian, để biết kết quả bán hàng mà không phải cộng lại từng phiếu. | QD-02, QD-09, QD-11 | Trung bình |

#### Quy định nghiệp vụ

Các quy định dưới đây là phương án đề xuất chung cho dự án, dựa trên bối cảnh giả định của quán. Những điểm còn mở sẽ được thống nhất khi phân tích yêu cầu.

| Mã | Nội dung |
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

#### Tiêu chí chấp nhận cho chức năng chính

Các tiêu chí sau mô tả kết quả cần đạt để lập kế hoạch kiểm thử, chưa phải kết quả đã kiểm thử. Nếu quy định nghiệp vụ thay đổi, tiêu chí tương ứng cũng cần được cập nhật.

| Mã | Chức năng | Tình huống và kết quả cần đạt |
| --- | --- | --- |
| TC-01 | CN-01, CN-12 | Quét QR của bàn đang hoạt động phải hiển thị đúng số bàn và thực đơn. QR không hợp lệ hoặc bàn đã ngừng dùng phải báo không thể đặt, không tự chuyển khách sang bàn khác. |
| TC-02 | CN-02, CN-12 | Bàn chưa có lượt mở: gửi 2 cà phê kèm ghi chú phải hiện chờ xác nhận, chưa chuyển KDS. Phục vụ duyệt sau kiểm tra khách thực: lưu đúng bàn, số lượng, ghi chú, mở một lượt và chuyển pha chế. Gọi thêm trong lượt hợp lệ không cần duyệt lại. Không cho gửi danh sách rỗng, số lượng 0, âm hoặc không nguyên. |
| TC-03 | CN-02, CN-03, CN-11 | Món hết trước gửi hoặc hết trong thời gian chờ duyệt: từ chối cả lượt gửi khi kiểm tra lại, nêu món đã hết và không tạo yêu cầu pha chế cho lượt đó. |
| TC-04 | CN-02, CN-03, CN-11 | Khách đang chọn món giá 30.000 đồng nhưng giá đổi thành 35.000 đồng trước khi gửi: phải yêu cầu xác nhận lại. Nếu đơn đã lưu 2 món giá 30.000 đồng rồi mới đổi giá, hai món cũ vẫn có thành tiền 60.000 đồng; gọi thêm 1 món giá 35.000 đồng làm tổng thành 95.000 đồng. |
| TC-05 | CN-02, CN-03 | Gửi lại cùng yêu cầu chỉ ghi nhận một lần. Hai khách cùng bàn gửi hai yêu cầu riêng thì cả hai được lưu vào cùng đơn, không mất món hoặc tạo hai đơn đang mở. |
| TC-06 | CN-04, CN-06, CN-08 | Khi pha chế đánh dấu bắt đầu rồi pha xong, khách xem được đúng tiến độ và phục vụ thấy món trong danh sách chờ giao. Sau khi phục vụ xác nhận, món chuyển sang đã giao và không còn trong danh sách chờ giao. Pha chế không được xác nhận giao thay phục vụ. |
| TC-07 | CN-05, CN-06 | Dòng 2 món đang chờ pha chế được giảm còn 1, tổng tiền giảm đúng một đơn giá. Hủy dòng còn lại thì giữ dấu vết và loại tiền món đó khỏi tổng. Nếu pha chế đã bắt đầu trước khi yêu cầu sửa/hủy được xử lý, yêu cầu phải bị từ chối và không đổi số tiền. |
| TC-08 | CN-05, CN-07 | Báo không thể phục vụ mà thiếu lý do phải bị từ chối. Với lý do hợp lệ, khách thấy món chờ xử lý và đơn chưa được chốt thanh toán. Khách xác nhận hủy thì món cũ hết tính tiền; chỉ khi khách gửi món thay thế hợp lệ mới có yêu cầu pha chế mới. |
| TC-09 | CN-09 | Đơn có 2 món giá 30.000 đồng và 1 món giá 25.000 đồng đã hủy phải có tổng 60.000 đồng. Chỉ cho chốt khi hai món còn lại đã giao; khi chờ thanh toán, yêu cầu gọi thêm hoặc sửa/hủy bị từ chối. Nếu phục vụ mở lại đơn trước khi thu tiền, khách được gọi thêm và tổng tiền được tính lại. |
| TC-10 | CN-09, CN-12 | Thu toàn bộ hoặc phần cuối: lưu đúng số tiền, phương thức, người thu, thời điểm; khi mọi món tính tiền đã giao và trả hết, chuyển đơn đã thanh toán, kết thúc lượt. Thu riêng chưa hết thì lượt vẫn mở. Gửi lại cùng xác nhận không tạo giao dịch thứ hai; không sửa hoặc thu lại phần đã trả. |
| TC-11 | CN-01, CN-04, CN-12 | Sau khi lượt A kết thúc và lượt B được mở tại cùng bàn, trang của khách lượt A không được đặt vào hoặc xem đơn lượt B. Khách tham gia lượt B chỉ thấy đơn của lượt B; mã bàn không cho phép tra cứu đơn của lượt A. |
| TC-12 | CN-09, CN-12 | Lượt có toàn bộ món đã hủy được kết thúc không thu tiền; đơn được lưu là đã hủy, không tạo giao dịch và không cộng vào doanh thu hoặc số đơn đã thanh toán. |
| TC-13 | CN-10, CN-13 | Tài khoản hợp lệ đăng nhập được vào chức năng đúng vai trò; sai mật khẩu hoặc tài khoản bị khóa bị từ chối. Phục vụ không thể cập nhật giá hoặc xem báo cáo doanh thu bằng cách truy cập trực tiếp chức năng. Sau đăng xuất hoặc khi bị khóa, phiên cũ không được tiếp tục thao tác. |
| TC-14 | CN-11, CN-12, CN-13 | Quản lý thêm món với đủ thông tin, giá hợp lệ và tình trạng đang phục vụ thì khách chọn đặt được; giá âm hoặc bằng 0 bị từ chối. Bàn mới có QR nhận diện đúng bàn; không cho ngừng dùng bàn còn lượt mở. Quản lý cấp tài khoản với vai trò hợp lệ được, tên đăng nhập trùng bị từ chối. |
| TC-15 | CN-14, CN-15 | Dữ liệu có đơn A thanh toán 60.000 đồng, đơn B đang mở 40.000 đồng và đơn C đã hủy: nếu chỉ A được thanh toán trong khoảng chọn, doanh thu là 60.000 đồng, số đơn đã thanh toán là 1. Tra cứu vẫn tìm được B và C theo bộ lọc tương ứng. |
| TC-16 | CN-15 | Đơn tạo 01/10; thu riêng 30.000 đồng ngày 02/10, thu nốt 35.000 đồng ngày 03/10: doanh thu hai ngày lần lượt 30.000 và 35.000 đồng; số đơn hoàn tất ngày 02/10 là 0, ngày 03/10 là 1. Khoảng không có thanh toán trả 0; khoảng ngày đảo ngược báo không hợp lệ. |
| TC-17 | CN-02, CN-05, CN-06, CN-08, CN-09 | Khi hai người cập nhật cùng dữ liệu, không được mất món, đưa món đã hủy sang pha chế hoặc ghi nhận giao/thu tiền hai lần. Khi mất kết nối trước khi nhận được kết quả, không hiển thị thành công; kiểm tra hoặc gửi lại cùng yêu cầu không làm phát sinh bản ghi trùng. |
| TC-18 | CN-09, CN-12 | Đơn gồm cà phê 30.000 đồng và trà 35.000 đồng đã giao: thu riêng cà phê lưu hóa đơn 30.000 đồng, còn nợ 35.000 đồng, bàn vẫn mở. Thu trà thì tổng đã thu 65.000 đồng và bàn đóng; không xóa lịch sử món đã trả. Dòng 2 ly cho phép trả riêng 1 ly; hai thao tác không được phân bổ/thu cùng ly hai lần. |
| TC-19 | CN-02, CN-12 | Hai nhân viên duyệt cùng yêu cầu chỉ tạo một lượt và một đơn; yêu cầu tạm hết hạn không chuyển pha chế. Nếu lưu PostgreSQL thất bại, không báo duyệt thành công hoặc phát sự kiện xuống KDS; khi kiểm tra/gửi lại không tạo trùng. |

---

### 3.1.2. Kiến trúc phần mềm đề xuất

**Phụ trách:** TV3  
**Tài liệu tham chiếu:** Mục 2 – Bài toán và phạm vi | Mục 3.1.1 – Danh sách chức năng  
**Sơ đồ và mã nguồn Mermaid:** nhúng trực tiếp tại Mục 3.1.2, phần 2 – Sơ đồ kiến trúc tổng thể và minh họa luồng xử lý chính.

---

#### 1. Đề xuất Kiến trúc Phù hợp & Phân chia Trách nhiệm Thành phần

Hệ thống Quản lý Quán Cà phê theo định hướng O2O (Online-to-Offline) được thiết kế theo **Mô hình Kiến trúc Phân tầng 3 lớp (3-Tier Layered Architecture)** kết hợp **Cơ chế Hướng sự kiện thời gian thực (Event-Driven / WebSockets)**.

Kiến trúc này giải quyết bài toán cốt lõi: **Hỗ trợ khách hàng tự đặt món tại bàn qua mã QR mà không cần nhân viên ghi nhận thủ công**, đồng thời đảm bảo tách biệt độc lập giữa giao diện hiển thị, xử lý nghiệp vụ và lưu trữ dữ liệu tập trung.

##### A. Trách nhiệm của các thành phần trong kiến trúc

1. **Tầng Giao diện Người dùng (Presentation Tier / Client Applications):**
   Hoạt động hoàn toàn trên nền tảng trình duyệt Web (Web-based Applications), có thiết kế tương thích đa thiết bị (Responsive Design) và phân tách theo vai trò người dùng:
   - **Customer Mobile Web-App:** Dành cho khách hàng quét mã QR tại bàn bằng điện thoại thông minh (không cần cài đặt ứng dụng native). Chịu trách nhiệm hiển thị thực đơn trực quan, hỗ trợ chọn món, số lượng và ghi chú; Size/Đường/Đá/Topping có cấu trúc và giá riêng là đề xuất mở rộng, chưa thuộc bản đầu, quản lý giỏ hàng theo bàn, gửi đơn đặt món và theo dõi tiến độ pha chế/giao món.
   - **Cashier / Service POS Web-App:** Giao diện dành cho nhân viên phục vụ và thu ngân (chạy trên máy tính/laptop hoặc máy tính bảng). Chịu trách nhiệm theo dõi sơ đồ bàn theo thời gian thực (bàn trống, đang phục vụ, chờ thanh toán), xem món đã pha xong để bưng giao nước, hiển thị phiếu tạm tính (in nếu triển khai tùy chọn), hỗ trợ thanh toán toàn bộ bàn hoặc tách hóa đơn cha thành các hóa đơn con theo món khách đã dùng, và ghi nhận thanh toán (tiền mặt/chuyển khoản VietQR) để kết thúc lượt bàn.
   - **Barista KDS Web-App (Kitchen Display System):** Màn hình hiển thị tại quầy pha chế (chạy trên tablet hoặc màn hình phụ). Chịu trách nhiệm tiếp nhận thẻ order theo thời gian thực (theo thứ tự FIFO), hiển thị chi tiết định lượng/ghi chú từng ly nước, đếm thời gian chờ và cho phép nhân viên bấm chuyển trạng thái pha chế (*Đang làm* $\rightarrow$ *Đã xong* kèm chuông thông báo).
   - **Admin Dashboard Web-App:** Giao diện quản trị dành cho Quản lý / Chủ quán (chạy trên PC/laptop). Chịu trách nhiệm cấu hình danh mục món, giá bán, trạng thái phục vụ của món (còn món / tạm hết món), quản lý tài khoản/phân quyền nhân viên và theo dõi biểu đồ thống kê doanh thu.

2. **Tầng Nghiệp vụ & Dịch vụ (Application / Business Logic Tier):**
   Đóng vai trò máy chủ trung tâm (Backend Server), xử lý toàn bộ logic nghiệp vụ của quán:
   - **API Gateway & Middleware:** Tiếp nhận các yêu cầu HTTP/HTTPS, cấu hình CORS, giới hạn tần suất gọi API (Rate Limiting per IP kết hợp bộ đếm Redis) để hạn chế spam; CORS không thay cho phân quyền và rate limit không bảo đảm chống mọi DDoS. Middleware xác thực định danh JWT Bearer Token và phân quyền truy cập theo vai trò (Admin, Cashier, Barista). Kiểm tra phiên/tài khoản và thu hồi quyền khi đăng xuất/khóa tài khoản theo QD-02; Cashier tương ứng vai trò phục vụ, không là vai trò có quyền quản trị.
   - **Table & QR Session Service:** Quản lý vòng đời và trạng thái bàn (Trống / Có khách / Chờ thanh toán), ánh xạ mã QR tĩnh gắn tại từng bàn để định danh chính xác vị trí khách đang ngồi.
   - **Menu & Product Service:** Quản lý danh mục đồ uống, bảng giá và tình trạng phục vụ của món; nhóm tùy chọn có cấu trúc là hướng mở rộng (ngăn chặn khách đặt món khi quán tạm hết nguyên liệu), đồng thời đồng bộ trạng thái vào Redis Cache để giảm tải truy vấn lặp lại.
   - **Order & Service Tracking Service:** Tiếp nhận đơn gọi món ban đầu và các lần gọi thêm món tại bàn; gom các yêu cầu đầu vào cùng lượt/bàn nhưng giữ riêng dòng món và mã yêu cầu; yêu cầu gọi thêm hợp lệ đi trực tiếp vào đơn đã mở; lưu tạm đơn vào bộ nhớ đệm phân tán Redis (Pending Orders Buffer với cơ chế TTL tự động hủy đơn sau timeout) và chỉ ghi chính thức vào PostgreSQL khi nhân viên bấm duyệt; kiểm tra tính hợp lệ của món; phân biệt yêu cầu PENDING chưa duyệt, tiến độ dòng món CONFIRMED → PREPARING → READY → SERVED và tình trạng thanh toán theo QD-06/QD-10.
   - **Billing & Payment Service:** Tổng hợp số tiền cần thanh toán dựa trên các món đã phục vụ thực tế (loại trừ món hủy hợp lệ); hỗ trợ tách hóa đơn cha thành các hóa đơn con (Split Bill / Sub-Invoices) khi khách có nhu cầu trả riêng theo từng món; tạo mã VietQR động; ghi nhận phương thức thanh toán và kích hoạt giải phóng bàn khi toàn bộ các món đã được thanh toán xong.
   - **Real-time Gateway (WebSocket Server):** Duy trì các phòng kết nối (Rooms: `barista_kds`, `cashier_pos`, `table_session`). Khi có đơn mới hoặc món hoàn tất, Gateway phát tín hiệu tức thời (Event Broadcast) đến đúng màn hình đích mà không cần liên tục tải lại dữ liệu; polling chỉ là cơ chế dự phòng khi kênh sự kiện gián đoạn.

3. **Tầng Dữ liệu & Lưu trữ (Data Tier - Persistence & In-Memory Cache):**
   - **Hệ quản trị CSDL Quan hệ (Relational Database - PostgreSQL):** Lưu trữ toàn bộ dữ liệu có cấu trúc với tính toàn vẹn cao (tuân thủ nguyên tắc ACID): tài khoản nhân viên, phân quyền, danh mục bàn, thực đơn gốc, chi tiết đơn đặt món đã duyệt, lịch sử hóa đơn tổng và các hóa đơn con (Invoices, Sub-Invoices), và nhật ký thanh toán.
   - **Hệ thống Bộ nhớ đệm Phân tán (Distributed In-Memory Store - Redis):** Đóng vai trò lớp đệm dữ liệu trong bộ nhớ, chịu trách nhiệm: (1) Lưu tạm đơn đặt món mới (Pending Orders Buffer) trước khi được duyệt, tránh rác CSDL; (2) Lưu trữ bộ đếm Rate Limiting chống spam request; (3) Cache danh mục thực đơn và trạng thái khả dụng của món nhằm giảm truy vấn đọc lặp lại vào CSDL; mức giảm cần đo kiểm; (4) Tự động dọn dẹp các đơn ảo/hết hạn nhờ cơ chế TTL (Time-To-Live).

##### B. Cơ chế Trao đổi Dữ liệu giữa các Thành phần

Hệ thống kết hợp song song hai giao thức truyền thông chuẩn:
- **Giao thức HTTP/HTTPS (RESTful API):**
  - Sử dụng định dạng chuẩn JSON cho toàn bộ dữ liệu trao đổi Request - Response.
  - Phục vụ các tác vụ đồng bộ: Khách quét QR tải thực đơn; Khách gửi đơn đặt món; Nhân viên đăng nhập; Quản lý cấu hình món hoặc xem báo cáo doanh thu; Thu ngân bấm xác nhận hoàn tất thanh toán.
  - Các yêu cầu từ giao diện nội bộ (POS, KDS, Admin) bắt buộc đính kèm JWT Token trong phần HTTP Header để xác thực và phân quyền.
- **Giao thức WebSocket (WSS):**
  - Thiết lập và duy trì kết nối TCP song công (Full-duplex) liên tục giữa Backend Server với POS, KDS và giao diện khách đúng lượt phục vụ. KDS gửi cập nhật qua REST; khách nhận tiến độ qua kênh sự kiện. Khi vào phòng phải kiểm tra quyền, không chỉ mã bàn.
  - Khi khách gửi đơn qua REST API, Nếu là yêu cầu đầu chưa duyệt, Backend phát sự kiện `ORDER_PENDING` qua WebSocket đến máy POS của Thu ngân/Phục vụ (kèm chuông báo) để nhân viên kiểm tra và bấm duyệt.
  - Khi Phục vụ bấm xác nhận đơn trên POS, Backend chuyển trạng thái đơn sang `CONFIRMED` và phát sự kiện `ORDER_CONFIRMED` đến màn hình Barista KDS để quầy bar bắt đầu pha chế.
  - Khi Barista bấm hoàn tất pha chế, sự kiện `ORDER_READY` được bắn tức thời đến POS để nhân viên phục vụ bưng nước đến đúng bàn cho khách.

---

#### 2. Sơ đồ Kiến trúc Tổng thể & Minh họa Luồng Xử lý Chính

*(Hai sơ đồ và mã nguồn Mermaid được nhúng ngay dưới đây: phần A – Sơ đồ kiến trúc tổng thể và phần B – Luồng xử lý chính. Bản nộp không phụ thuộc thư mục sơ đồ riêng.)*

##### A. Sơ đồ Kiến trúc Tổng thể (Overall System Architecture)

```mermaid
graph TB
    subgraph TẦNG_GIAO_DIỆN["TẦNG GIAO DIỆN (Presentation Tier - Web Applications)"]
        direction TB
        C1["Customer Mobile Web<br/><i>(Quét QR tại bàn trên smartphone)</i>"]
        C2["Cashier / Service POS Web<br/><i>(PC / Tablet thu ngân & phục vụ)</i>"]
        C3["Barista KDS Web<br/><i>(Tablet / Màn hình quầy pha chế)</i>"]
        C4["Admin Dashboard<br/><i>(PC / Laptop chủ quán)</i>"]
    end

    subgraph KẾT_NỐI_MẠNG["GIAO THỨC TRUYỀN THÔNG (Network Protocols)"]
        direction LR
        P1["HTTPS / REST API<br/><i>(JSON Data Exchange)</i>"]
        P2["WSS / WebSocket<br/><i>(Full-duplex Event Stream)</i>"]
    end

    subgraph TẦNG_NGHIỆP_VỤ["TẦNG NGHIỆP VỤ (Application Tier - Backend Server)"]
        direction TB
        GW["API Gateway & Auth Middleware<br/><i>(JWT Bearer Token / CORS / Rate Limiting)</i>"]

        subgraph Core_Services["Core Business Services"]
            S1["Table & QR Session Service<br/><i>(Quản lý bàn & phiên phục vụ)</i>"]
            S2["Menu & Product Service<br/><i>(Món, tùy chọn món & trạng thái còn/hết)</i>"]
            S3["Order & Billing Service<br/><i>(Đơn đặt món, tính tiền & VietQR)</i>"]
            S4["Reporting & Analytics Service<br/><i>(Thống kê doanh thu theo thời gian)</i>"]
        end

        WS["Real-time WebSocket Gateway<br/><i>(Phân phối sự kiện theo Rooms: barista_kds, cashier_pos)</i>"]
    end

    subgraph TẦNG_DỮ_LIỆU["TẦNG DỮ LIỆU (Data Tier - Storage & In-Memory Cache)"]
        direction LR
        REDIS[("Redis In-Memory Store<br/>- Pending Orders Buffer<br/>- Menu Availability Cache<br/>- Rate Limit Counters & TTL")]
        DB[("PostgreSQL Database<br/>- Users & Roles<br/>- Tables & Sessions<br/>- Dishes & Modifiers<br/>- Confirmed Orders<br/>- Invoices & Payments")]
    end

    %% Tầng Giao diện sang Giao thức
    C1 -->|HTTP POST/GET| P1
    C2 -->|HTTP REST| P1
    C2 <-->|WSS Event| P2
    C3 <-->|WSS Event| P2
    C4 -->|HTTP REST| P1

    %% Giao thức sang Tầng Nghiệp vụ
    P1 --> GW
    P2 <--> WS

    %% Gateway phân phối đến Services
    GW --> S1
    GW --> S2
    GW --> S3
    GW --> S4
    GW -.->|Đếm request & chặn spam| REDIS

    %% Phối hợp nội bộ giữa Services & Real-time WS
    S3 -.->|Kích hoạt sự kiện đơn mới / đổi trạng thái| WS

    %% Nghiệp vụ tương tác với Cache & CSDL
    S2 -->|Cache menu & trạng thái món| REDIS
    S3 -->|Đệm đơn chờ duyệt PENDING| REDIS
    S1 --> DB
    S2 --> DB
    S3 -->|Ghi đơn chính thức & hóa đơn| DB
    S4 --> DB
```

##### B. Minh họa Luồng Xử lý Chính: Đặt món qua QR tại bàn, Pha chế, Giao nước và Thanh toán

Sơ đồ tuần tự thể hiện chu trình khép kín thay thế hoàn toàn việc nhân viên ghi chép order thủ công trên giấy, đồng thời tích hợp **Cơ chế Chống Spam & Duyệt Đơn Thông minh (Smart Session Verification)**:
- **Chống spam đơn ảo qua Bộ nhớ đệm phân tán (Redis In-Memory Buffer):** Khi khách gửi đơn lần đầu (bàn chưa kích hoạt), hệ thống kiểm tra Rate Limit và lưu tạm đơn vào Redis Buffer (kèm TTL tự hủy, hoàn toàn **không ghi Database** để tránh tình trạng spam đơn ảo từ xa làm phình to CSDL). Nhân viên phục vụ quan sát thực tế thấy khách thật tại bàn sẽ bấm "Duyệt đơn & Mở bàn", lúc này Server mới lấy dữ liệu từ Redis ghi chính thức vào PostgreSQL, giải phóng key tạm và kích hoạt bàn `ACTIVE`.
- **Các lần gọi thêm sau đó (Add-on Orders):** Sau khi kiểm tra quyền khách tham gia đúng lượt đang `ACTIVE`, tình trạng món và mã yêu cầu, hệ thống tự động ghi DB và **bắn thẳng xuống quầy Barista KDS** để khách không phải chờ đợi và nhân viên không phải duyệt nhiều lần.
- **Tách hóa đơn con (Split Bill) & Đóng phiên bàn:** Hỗ trợ trường hợp nhiều khách ngồi chung bàn muốn thanh toán riêng. Nhân viên tích chọn món khách yêu cầu để tách thành Hóa đơn con (`Sub-Invoice 01`). Khi Hóa đơn con #1 được thanh toán, hệ thống ghi nhận món đã trả tiền nhưng bàn vẫn giữ trạng thái `ACTIVE` vì vẫn còn món của khách khác chưa thanh toán. Chỉ khi mọi món chưa hủy của bàn đã giao và thanh toán xong (Hóa đơn con #2), hệ thống mới chuyển bàn về `EMPTY` (kết thúc phiên bàn).

```mermaid
sequenceDiagram
    autonumber
    actor Khach as Khách hàng (Mobile Web)
    actor PhucVu as Phục vụ / Thu ngân (POS Web)
    actor Barista as Pha chế (Barista KDS)
    participant Server as Backend Server (API & WS)
    participant Redis as Bộ nhớ đệm (Redis Cache)
    participant DB as Cơ sở dữ liệu (PostgreSQL)

    %% GIAI ĐOẠN 1: ĐẶT MÓN LẦN ĐẦU & DUYỆT ĐƠN MỞ BÀN
    Note over Khach,PhucVu: GIAI ĐOẠN 1: ĐẶT MÓN LẦN ĐẦU & DUYỆT ĐƠN MỞ BÀN
    Khach->>Server: [REST GET] Quét QR Bàn 04 để tải Menu đồ uống
    Server->>Redis: Kiểm tra Menu trong Redis Cache (giảm tải DB)
    Redis-->>Server: Trả về danh sách món khả dụng từ Cache
    Server-->>Khach: Hiển thị thực đơn trên điện thoại
    Khach->>Khach: Khách A chọn 1 Cà phê muối, Khách B chọn 1 Trà đào
    Khach->>Server: [REST POST] Gửi đơn đặt món Bàn 04 (Trạng thái chờ)
    Note over Server,Redis: Chống spam: Lưu tạm đơn vào Redis (kèm TTL tự hủy), chưa ghi Database
    Server->>Redis: Lưu đơn tạm Bàn 04 vào Redis (Pending Order)
    Server->>PhucVu: [WebSocket] Báo Bàn 04 có đơn mới từ Redis kèm chuông
    PhucVu->>PhucVu: Quan sát thực tế: Xác nhận có khách thật tại Bàn 04
    PhucVu->>Server: [REST PATCH] Bấm duyệt đơn và mở Bàn 04
    Server->>Redis: Lấy dữ liệu đơn Bàn 04 từ Redis và xóa key tạm
    Server->>DB: Ghi chính thức: Bàn 04 status = ACTIVE & Lưu Đơn cha (CONFIRMED)
    DB-->>Server: Ghi CSDL thành công
    Server->>Barista: [WebSocket] Chuyển chi tiết món xuống quầy Bar
    Server-->>Khach: [WebSocket] Thông báo: Đơn đã duyệt, quầy Bar đang pha chế

    %% GIAI ĐOẠN 2: PHA CHẾ & PHỤC VỤ NƯỚC ĐỢT 1
    Note over PhucVu,Barista: GIAI ĐOẠN 2: PHA CHẾ & PHỤC VỤ NƯỚC ĐỢT 1
    Barista->>Barista: Xem thẻ order KDS (FIFO), tiến hành pha chế
    Barista->>Server: [REST PATCH] Bấm hoàn tất pha Bàn 04 (status = READY)
    Server->>DB: Cập nhật trạng thái món = READY
    Server->>PhucVu: [WebSocket] Báo Bàn 04 đã có nước xong để bưng
    Server-->>Khach: [WebSocket] Thông báo: Món đã pha xong, nhân viên đang mang tới
    PhucVu->>PhucVu: Bưng nước đến Bàn 04 và kiểm tra thông tin món trên POS
    PhucVu->>Server: [REST PATCH] Bấm xác nhận đã phục vụ (status = SERVED)
    Server->>DB: Cập nhật trạng thái món = SERVED

    %% GIAI ĐOẠN 3: GỌI THÊM MÓN TRONG PHIÊN & HOÀN TẤT PHỤC VỤ
    Note over Khach,PhucVu: GIAI ĐOẠN 3: GỌI THÊM MÓN & HOÀN TẤT PHỤC VỤ
    Khach->>Server: [REST POST] Khách B quét QR gọi thêm 1 Bánh ngọt (Bàn ACTIVE)
    Server->>DB: Kiểm tra Bàn 04 đang ACTIVE (Đã xác minh khách thật)
    DB-->>Server: Phiên hợp lệ, cho phép thêm thẳng vào Đơn cha
    Server->>DB: Lưu món gọi thêm vào DB (status = CONFIRMED)
    Server->>Barista: [WebSocket] Bắn thẳng xuống quầy Bar không cần duyệt lại
    Server->>PhucVu: [WebSocket] Cập nhật số món và tổng tiền Bàn 04 trên POS
    Server-->>Khach: [WebSocket] Xác nhận: Đã thêm món vào đơn, quầy Bar đang làm
    Barista->>Barista: Chuẩn bị bánh ngọt theo thẻ order KDS
    Barista->>Server: [REST PATCH] Bấm hoàn tất chuẩn bị bánh (status = READY)
    Server->>DB: Cập nhật Bánh ngọt status = READY
    Server->>PhucVu: [WebSocket] Báo Bàn 04 có món đã xong
    PhucVu->>PhucVu: Bưng bánh ra Bàn 04 và đối soát
    PhucVu->>Server: [REST PATCH] Bấm xác nhận đã phục vụ (status = SERVED)
    Server->>DB: Cập nhật Bánh ngọt status = SERVED
    Note over Khach,PhucVu: Khách dùng xong nước và bánh, Khách A chuẩn bị về trước

    %% GIAI ĐOẠN 4: THANH TOÁN TÁCH HÓA ĐƠN CON (SPLIT BILL) & ĐÓNG BÀN
    Note over Khach,PhucVu: GIAI ĐOẠN 4: TÁCH HÓA ĐƠN CON THEO MÓN & ĐÓNG PHIÊN BÀN
    
    %% Đợt thanh toán 1
    Note over Khach,PhucVu: ĐỢT 1: KHÁCH A VỀ TRƯỚC - TÁCH HÓA ĐƠN CON RIÊNG
    Khach->>PhucVu: Khách A ra quầy yêu cầu tính riêng ly Cà phê muối Bàn 04
    PhucVu->>PhucVu: Mở đơn Bàn 04 trên POS, chọn Cà phê muối và bấm Tách hóa đơn
    PhucVu->>Server: [REST POST] Yêu cầu tách hóa đơn con (Món: Cà phê muối)
    Server->>DB: Tách đơn: Tạo Hóa đơn con 01 và trừ khỏi đơn tổng
    DB-->>Server: Lưu Hóa đơn con 01 thành công
    Server-->>PhucVu: Trả về Hóa đơn con 01 và Mã VietQR động cho ly Cà phê muối
    PhucVu->>Khach: Khách A quét VietQR chuyển khoản (hoặc trả tiền mặt)
    PhucVu->>Server: [REST POST] Xác nhận đã thu tiền Hóa đơn con 01
    Server->>DB: Cập nhật Hóa đơn con 01 và Cà phê muối status = PAID
    DB-->>Server: Ghi nhận thanh toán thành công
    Server->>DB: Kiểm tra trạng thái Bàn 04 (còn Trà đào, Bánh ngọt chưa trả)
    Server->>PhucVu: [WebSocket] Báo Bàn 04 vẫn còn món chưa trả, giữ bàn ACTIVE
    Server-->>Khach: [WebSocket] Cập nhật đơn bàn: Cà phê muối đã PAID, còn lại 2 món
    Note over Khach,PhucVu: Khách A rời quán, Khách B tiếp tục ngồi tại Bàn 04

    %% Đợt thanh toán 2
    Note over Khach,PhucVu: ĐỢT 2: KHÁCH B TÍNH NỐT CÁC MÓN CÒN LẠI & ĐÓNG BÀN
    Khach->>PhucVu: Khách B ra quầy tính tiền các món còn lại của Bàn 04
    PhucVu->>Server: [REST GET] Lấy các món còn lại của Bàn 04 (Trà đào + Bánh ngọt)
    Server->>DB: Truy vấn các món chưa thanh toán còn lại
    DB-->>Server: Trả về chi tiết các món còn lại
    Server-->>PhucVu: Hiển thị tổng tiền phần còn lại và tạo mã VietQR động
    PhucVu->>Khach: Khách B thanh toán tiền mặt / quét VietQR
    PhucVu->>Server: [REST POST] Xác nhận thu tiền Hóa đơn con 02
    Server->>DB: Lưu Hóa đơn con 02, cập nhật tất cả món còn lại = PAID
    Server->>DB: Kiểm tra: 100% món Bàn 04 đã PAID, cập nhật status = EMPTY
    DB-->>Server: Đóng phiên bàn thành công
    Server->>PhucVu: [WebSocket] Bàn 04 chuyển màu xanh (Bàn trống, sẵn sàng đón khách)
```

**Chú thích đọc sơ đồ:** Sơ đồ là minh họa tổng thể; bước bắt đầu pha chế được thực hiện theo QD-06 dù không vẽ thành thông điệp riêng. KDS vẫn gọi REST để cập nhật và khách vẫn nhận sự kiện dù sơ đồ kiến trúc chưa vẽ đủ các đường này. PAID trong sơ đồ là tình trạng thanh toán, độc lập với tiến độ món. “Trừ khỏi đơn tổng” nghĩa là giảm số tiền còn phải trả, không xóa món khỏi lịch sử. Khi triển khai, chỉ xóa key tạm sau commit PostgreSQL thành công; thứ tự lấy/xóa trong sơ đồ được diễn giải theo nguyên tắc này. Mỗi hóa đơn, kể cả hóa đơn cuối, được tạo ở trạng thái chờ trước khi xác nhận thu. Ví dụ đóng bàn giả định không còn món/yêu cầu chờ và khách kết thúc lượt; điều kiện đóng theo QD-10.

##### C. Thiết kế Xử lý Tình huống Ngoại lệ & Khả năng Phục hồi (Edge Cases & System Resilience)

Trong môi trường vận hành thực tế tại quán cà phê, hệ thống không chỉ vận hành theo chu trình chuẩn (Happy Path) mà được thiết kế cơ chế kiểm soát chặt chẽ đối với 4 tình huống ngoại lệ và bất đối xứng thông tin thường gặp:

1. **Tình huống 1: Khách lỡ bấm đặt nhầm và muốn Hủy món (Item Cancellation & Void Policy):**
   - **Giai đoạn PENDING (Đơn đầu tiên đang trong Redis Buffer chờ duyệt):** Khách có thể bấm *"Hủy yêu cầu"* trực tiếp trên Mobile Web. Server lập tức xóa bản ghi khỏi Redis Buffer và phát tín hiệu WebSocket cập nhật danh sách chờ trên máy POS Phục vụ. Đơn chưa hề tốn công Barista và không để lại rác trong CSDL. Ngoài ra, Redis thiết lập cơ chế TTL (Time-To-Live, ví dụ 15 phút), nếu quá hạn không có thao tác duyệt hoặc khách hủy thì key tự động bốc hơi và giải phóng bộ nhớ.
   - **Giai đoạn CONFIRMED (Đã duyệt nhưng Barista CHƯA pha chế):** Khách có thể hủy trên Mobile Web hoặc nhờ nhân viên phục vụ hỗ trợ; nhân viên mở đơn bàn trên POS $\rightarrow$ Bấm **[Hủy món]** (ghi nhận lý do: *Khách đặt nhầm*). CSDL cập nhật trạng thái món thành `CANCELLED` và tự động trừ số tiền tương ứng khỏi tổng đơn. Đồng thời, Server bắn WebSocket tức thời xuống Barista KDS để **thu hồi / xóa thẻ order** khỏi hàng đợi, ngăn quầy Bar tiêu tốn nguyên vật liệu.
   - **Giai đoạn PREPARING / READY (Barista đang pha hoặc đã pha xong):** Giao diện của khách **khóa nút hủy** để tránh phá hoại hoặc gây thất thoát cho quán. Không cho hủy thông thường sau khi đã bắt đầu pha chế. Nếu món không thể phục vụ, xử lý theo QD-08 với lý do và xác nhận của khách; không bổ sung quyền hủy sau pha chế hoặc nhật ký hao hụt nguyên liệu trong bản đầu.

2. **Tình huống 2: Hết món giữa chừng & Đặt trùng đồng thời (Out of Stock & Race Condition):**
   - **Xử lý cập nhật đồng thời tại tầng dữ liệu:** Server kiểm tra `is_available` trước khi lưu/duyệt, kết hợp PostgreSQL Transaction, khóa/ràng buộc hoặc kiểm tra phiên bản phù hợp. Bản đầu không quản lý số lượng tồn kho; cờ còn/hết không đủ để xác định ai mua được “món cuối cùng”. Khi quản lý đã đánh dấu hết, yêu cầu không hợp lệ bị từ chối và thông báo để khách chọn lại.
   - **Barista báo hết nguyên liệu đột xuất:** Khi phát hiện hết nguyên liệu thực tế, Barista ghi nhận món không thể phục vụ kèm lý do theo CN-07; quản lý cập nhật cờ hết món theo CN-11. Quyền KDS đổi cờ thực đơn trực tiếp là đề xuất mở rộng. Khi thực đơn được quản lý cập nhật, hệ thống:
     - Cập nhật trạng thái món trong PostgreSQL thành `is_available = false`, đồng thời làm mới (invalidate / update) ngay lập tức bản ghi trong Redis Cache $\rightarrow$ Menu của khách được thông báo cập nhật tình trạng; khi nhận yêu cầu, backend vẫn kiểm tra dữ liệu gốc trong CSDL để tránh dùng cache đã cũ.
     - Món đã tiếp nhận nhưng không thể làm được ghi lý do và chuyển chờ xử lý theo QD-08; không tự động hủy mọi món chỉ vì cờ thực đơn đổi thành hết; WebSocket gửi thông báo tức thời đến POS Phục vụ và điện thoại khách. Phục vụ đến bàn hỗ trợ khách chọn món đổi ngang giá/khác giá hoặc hủy món để trừ tiền hóa đơn.

3. **Tình huống 3: Khách yêu cầu Đổi bàn (Table Transfer Workflow) – đề xuất mở rộng:**
   - **Phạm vi:** chưa là chức năng bắt buộc của bản đầu. Mô tả dưới đây giữ để định hướng; nếu triển khai phải bổ sung chức năng, quyền, tiêu chí kiểm thử và cập nhật kế hoạch trước.
   - **Điều kiện ràng buộc:** Bàn đích bắt buộc phải là bàn đang trống (`status = 'EMPTY'`).
   - **Thao tác & Xử lý Transaction nguyên tử:**
     - Nhân viên phục vụ chọn bàn cũ trên máy POS $\rightarrow$ Bấm **[Chuyển bàn]** $\rightarrow$ Chọn bàn mới đích đến.
     - Backend khởi tạo một Transaction trong PostgreSQL: Chuyển toàn bộ liên kết khóa ngoại `table_id` của `Order` và `Table_Session` hiện tại sang bàn mới; cập nhật trạng thái bàn cũ về `EMPTY` và bàn mới thành `ACTIVE`.
     - **Đồng bộ thời gian thực:** WebSocket gửi tín hiệu cập nhật sơ đồ bàn trên POS (bàn cũ xanh, bàn mới vàng). Màn hình Barista KDS tự động cập nhật số bàn trên các thẻ order đang pha (chuyển số bàn từ bàn cũ sang bàn mới), đảm bảo phục vụ bưng nước đến đúng vị trí ngồi mới của khách.

4. **Tình huống 4: Mất kết nối mạng tạm thời (Đứt Wi-Fi / Rớt WebSocket / Tự phục hồi):**
   - **Cơ chế Socket.io Auto-Reconnect:** Client sử dụng cơ chế Heartbeat (Ping/Pong) và Exponential Backoff để tự động kết nối lại máy chủ ngay khi sóng Wi-Fi ổn định, đồng thời tự động phát tín hiệu `rejoin_room` để tái đăng ký lắng nghe sự kiện của bàn.
   - **Nguyên tắc State Reconciliation (Đồng bộ từ CSDL trung tâm):** WebSocket chỉ đóng vai trò kênh bắn sự kiện tức thời; dữ liệu nghiệp vụ đã tiếp nhận chính thức lưu tại PostgreSQL; yêu cầu PENDING chưa duyệt còn nằm tạm trong Redis và có thể hết hạn. Khi Client kết nối lại (hoặc người dùng vuốt làm mới trang / F5), ứng dụng tự động gửi request HTTP REST để kéo trạng thái mới nhất (`GET /api/tables/:id/current-order`), tải lại trạng thái món và hóa đơn mới nhất; giỏ hàng chưa gửi được lưu riêng ở client. Backend phải kiểm tra quyền lượt trước khi trả dữ liệu.
   - **Lưu trữ giỏ hàng phía Client:** Danh sách món khách đang chọn được lưu trữ tạm thời trong `localStorage` / `sessionStorage` của trình duyệt. Nếu mạng chập chờn khi bấm gửi đơn, hệ thống thông báo lỗi kết nối nhưng bảo toàn nguyên vẹn giỏ hàng, khách không phải thao tác chọn lại từ đầu.
   - **Polling bảo hiểm cho POS & KDS:** Riêng giao diện Thu ngân POS và Quầy bar KDS được trang bị cơ chế Background Polling chu kỳ 30 - 45 giây như một lớp bảo hiểm dự phòng trong trường hợp WebSocket bị gián đoạn cục bộ, giảm nguy cơ bỏ sót thông báo; dữ liệu vẫn phải đối chiếu với máy chủ.

---

#### 3. Đề xuất Công nghệ & Lý do Lựa chọn

Công nghệ được lựa chọn dựa trên 3 tiêu chí: **Đáp ứng yêu cầu thời gian thực của bài toán O2O**, **Tính khả thi và tốc độ phát triển**, và **Phù hợp năng lực nhóm sinh viên (tận dụng tối đa hệ sinh thái JavaScript/TypeScript đồng nhất)**.

| Thành phần kiến trúc | Công nghệ đề xuất | Thư viện & Công cụ bổ trợ |
| :--- | :--- | :--- |
| **Giao diện (Presentation Tier)** | React.js (Single Page Application) | Tailwind CSS, shadcn/ui, `qrcode.react`, `socket.io-client`, Axios |
| **Nghiệp vụ (Application Tier)** | Node.js (Runtime) & Express.js | TypeScript, Socket.io (WebSocket), Prisma ORM, JWT, `express-rate-limit`, `rate-limit-redis`, `ioredis` |
| **Lưu trữ & Bộ nhớ đệm (Data Tier)** | PostgreSQL (Hệ quản trị CSDL quan hệ) & Redis (Bộ nhớ đệm In-Memory) | Prisma Client (Type-safe Query), `ioredis`, Hosting: Supabase / Neon & Upstash / Redis Cloud / Docker |

##### Lý do Lựa chọn Cụ thể:

1. **Công nghệ Giao diện (Presentation Tier - React.js + Tailwind CSS + shadcn/ui):**
   - **Tính phù hợp bài toán:** Hệ thống bao gồm 4 giao diện nghiệp vụ khác nhau (Khách hàng mobile, Thu ngân POS, Quầy bar KDS, Quản trị Admin). Cơ chế Component-based của React cho phép tái sử dụng tối đa các khối giao diện dùng chung (thẻ thông tin món, danh sách topping, modal xác nhận, huy hiệu trạng thái đơn).
   - **Hỗ trợ thời gian thực & QR:** Thư viện `qrcode.react` cho phép sinh mã QR bàn động cực nhanh; `socket.io-client` tích hợp mượt mà với React Hooks (`useEffect`) để lắng nghe sự kiện đẩy đơn từ máy chủ.
   - **Năng lực nhóm:** React là thư viện phổ biến nhất, cả nhóm đều dễ tiếp cận. Bộ công cụ Tailwind CSS và shadcn/ui cung cấp sẵn các mẫu nút bấm, bảng biểu và thanh điều hướng đẹp mắt, giảm lượng CSS cần viết thủ công; vẫn phải kiểm tra giao diện trên các kích thước màn hình.

2. **Công nghệ Xử lý Nghiệp vụ (Application Tier - Node.js + Express.js + Socket.io + TypeScript):**
   - **Xử lý thời gian thực vượt trội:** Mô hình Non-blocking I/O và Event Loop của Node.js kết hợp Socket.io hỗ trợ nhiều kết nối thời gian thực; số kết nối đáp ứng được cần đo trên cấu hình triển khai. Cơ chế phân phòng (Rooms) của Socket.io cho phép gửi tín hiệu chuẩn xác đến từng đối tượng (`barista_kds`, `cashier_pos`).
   - **Đồng nhất mã nguồn Full-stack TypeScript:** Frontend và Backend dùng chung một ngôn ngữ TypeScript. Cả nhóm có thể chia sẻ các định nghĩa kiểu dữ liệu (Data Interfaces: `Order`, `TableSession`, `Dish`, `PaymentMethod`), giúp hạn chế lỗi không tương thích định dạng dữ liệu khi gọi API.
   - **Tốc độ hoàn thiện dự án:** Express.js có cấu trúc tinh gọn, tài liệu phong phú, giúp các thành viên Backend dựng nhanh khung RESTful API và tập trung giải quyết logic luồng nghiệp vụ.

3. **Công nghệ Lưu trữ Dữ liệu (Data Tier - PostgreSQL + Prisma ORM):**
   - **Đảm bảo tính toàn vẹn giao dịch (ACID):** Nghiệp vụ bán hàng có quan hệ dữ liệu đa tầng chặt chẽ (Bàn $\rightarrow$ Phiên phục vụ $\rightarrow$ Đơn hàng $\rightarrow$ Chi tiết món $\rightarrow$ Tùy chọn $\rightarrow$ Hóa đơn). PostgreSQL bảo vệ toàn vẹn giao dịch (Database Transaction), giúp hạn chế nguy cơ sai lệch số tiền hóa đơn hoặc xung đột bàn khi nhiều người đặt cùng lúc.
   - **Tối ưu năng suất với Prisma ORM:** Prisma hỗ trợ định nghĩa cấu trúc bảng dưới dạng khai báo rõ ràng (`schema.prisma`), tự động tạo migration và sinh các câu lệnh truy vấn có kiểm tra kiểu dữ liệu tĩnh (Type-safe query). Nhóm không phải viết các câu lệnh SQL ghép chuỗi phức tạp, giảm công việc lặp lại khi thao tác cơ sở dữ liệu; chưa có số đo mức tiết kiệm thời gian.
   - **Chi phí phần mềm và triển khai:** PostgreSQL có thể chạy trực tiếp bằng Docker trên máy phát triển cục bộ và có thể dùng dịch vụ quản lý sẵn (Supabase, Neon, Render); giá, giới hạn và thời gian sử dụng phải xác nhận khi lựa chọn.

4. **Công nghệ Bộ nhớ đệm & Đệm dữ liệu (Data Tier - Redis In-Memory Store + ioredis):**
   - **Xử lý dữ liệu trong bộ nhớ:** Redis dùng cấu trúc Key-Value để hỗ trợ truy cập nhanh; độ trễ và khả năng chịu tải phụ thuộc cấu hình, mạng và cần đo trên môi trường dự án. Đây là phương án làm bộ đệm tiếp nhận các đơn đặt món mới (`PENDING`) từ điện thoại của khách nhằm giảm các lần ghi yêu cầu chưa duyệt vào PostgreSQL; hiệu quả thực tế cần kiểm thử.
   - **Chống spam & Cơ chế tự giải phóng bộ nhớ (TTL - Time-To-Live):** Đơn tạm trong Redis được gán thời gian sống hữu hạn (TTL, ví dụ 15 phút). Nếu khách đặt thử rồi rời đi hoặc đơn ảo không được nhân viên bấm duyệt, Redis tự động giải phóng bản ghi mà hệ thống không cần chạy background cron-job quét dọn rác trong CSDL. Đồng thời, Redis đóng vai trò backend lưu trữ bộ đếm cho `express-rate-limit` chống spam request theo IP.
   - **Tối ưu truy vấn đọc thực đơn (Menu Caching):** Vào khung giờ cao điểm khi hàng chục khách cùng lúc quét mã QR tải menu, việc cache danh mục món và trạng thái khả dụng (`is_available`) trong Redis giúp giảm truy vấn đọc lặp lại vào PostgreSQL; mức giảm cần đo kiểm. Khi quản lý cập nhật hết món, hệ thống cập nhật CSDL đồng thời làm mới ngay cache trong Redis, kết hợp kiểm tra CSDL gốc khi nhận đơn để hạn chế dữ liệu cache lỗi thời.
   - **Triển khai linh hoạt:** Hỗ trợ chạy container Docker cực nhẹ tại môi trường phát triển cục bộ và có thể triển khai trên dịch vụ đám mây (Upstash Redis, Redis Cloud); gói miễn phí nếu có cần được kiểm tra tại thời điểm chọn, phù hợp định hướng tận dụng tài nguyên sẵn có; phí dịch vụ thực tế được tính theo dự toán 0–700.000 đồng tại Mục 5 và kiểm tra trước triển khai.

---

#### 4. Bảng Đối chiếu Nhóm Chức năng với Thành phần Kiến trúc (Traceability Matrix)

Bảng đối chiếu chứng minh mọi yêu cầu chức năng nghiệp vụ trong phạm vi đã công bố đều được tiếp nhận và xử lý đầy đủ bởi các thành phần kiến trúc tương ứng:

| Mã nhóm | Nhóm Chức năng | Thành phần Giao diện (Presentation) | Thành phần Nghiệp vụ (Application) | Thành phần Dữ liệu (Data) | Cơ chế Phối hợp & Ghi chú |
| :---: | :--- | :--- | :--- | :--- | :--- |
| **FN-01** | **Quản lý Bàn, Mã QR; Chuyển bàn là mở rộng** | Cashier POS, Admin Dashboard | Table & QR Session Service | Tables, Table_Sessions (PostgreSQL) | Cấu hình số bàn; tạo mã QR tĩnh gắn tại từng bàn; theo dõi sơ đồ trạng thái bàn (Trống / Đang phục vụ / Chờ thanh toán); chuyển bàn (Table Transfer) là đề xuất mở rộng, chưa thuộc bản đầu. |
| **FN-02** | **Đặt món tại bàn qua QR** | Customer Mobile Web | Order & Service Tracking, Menu Service | PostgreSQL (Dishes, Modifiers), Redis (Menu Cache) | Khách quét QR xem menu từ Redis Cache, chọn món, số lượng, ghi chú và gửi yêu cầu; Size/Đường/Đá/Topping có cấu trúc là mở rộng; Backend kiểm tra trạng thái món còn hay hết trước khi nhận. |
| **FN-03** | **Tiếp nhận & Duyệt đơn (Confirmation Gate)** | Cashier/Service POS Web | Real-time WebSocket Gateway, Order Service | Redis (Pending Orders Buffer), PostgreSQL (Orders, Order_Items) | Lắng nghe sự kiện `ORDER_PENDING` qua WebSocket kèm chuông báo; Phục vụ bấm xác nhận duyệt đơn `CONFIRMED`, hệ thống chuyển đơn từ Redis Buffer sang PostgreSQL chính thức trước khi chuyển xuống bar. |
| **FN-04** | **Gọi thêm món, Điều chỉnh & Hủy món** | Customer Mobile Web, Cashier POS | Order & Service Tracking | PostgreSQL (Orders, Order_Items), Redis (Pending Buffer) | Khách gọi thêm món trong cùng lượt ngồi; tự động gom món vào đơn bàn; hỗ trợ hủy món theo trạng thái (xóa khỏi Redis Buffer nếu chưa duyệt; thu hồi thẻ KDS nếu Barista chưa pha). |
| **FN-05** | **Điều phối Pha chế quầy Bar** | Barista KDS Web | Real-time WebSocket Gateway, Order Service | Orders, Order_Items (PostgreSQL) | Nhận đơn đã duyệt tức thời qua WebSocket (`ORDER_CONFIRMED`); hiển thị hàng đợi FIFO; Barista bấm cập nhật: *Đang làm* $\rightarrow$ *Đã xong*. |
| **FN-06** | **Quản lý Thực đơn & Trạng thái món (Báo hết món)** | Admin Dashboard, Barista KDS | Menu & Product Service | PostgreSQL (Categories, Dishes), Redis (Menu Availability Cache) | Quản lý thêm/sửa món, giá bán; Quản lý cập nhật món tạm hết; Barista báo không thể phục vụ theo CN-07, quyền đổi cờ trực tiếp là mở rộng. Khi cập nhật (`is_available = false`, kể cả hết món đột xuất giữa chừng) để đồng bộ ngay vào Redis Cache, tự động khóa món trên menu khách. |
| **FN-07** | **Theo dõi tiến độ & Giao nước** | Cashier/Service POS, Customer Web | Real-time WebSocket Gateway, Order Service | Orders, Order_Items (PostgreSQL) | Nhận tín hiệu món đã pha xong (`ORDER_READY`); phục vụ bưng nước đến bàn và bấm xác nhận "Đã phục vụ"; khách theo dõi tiến độ món. |
| **FN-08** | **Thanh toán, Tách hóa đơn con & Đóng bàn** | Cashier POS Web | Billing & Payment Service | Invoices, Sub_Invoices, Orders, Payments, Tables (PostgreSQL) | Tính tổng tiền các món; hỗ trợ tách hóa đơn con theo món khách yêu cầu; tạo mã VietQR động / thu tiền mặt; lưu từng giao dịch vào CSDL và đóng bàn khi mọi món chưa hủy đã giao, trả hết và không còn yêu cầu chờ xử lý. |
| **FN-09** | **Xác thực & Phân quyền nội bộ** | POS, KDS, Admin Dashboard | API Gateway, Auth Middleware (JWT) | Users, Roles (PostgreSQL), Redis (Rate Limit Counters) | Kiểm soát quyền truy cập theo vai trò (`ADMIN`, `CASHIER`, `BARISTA`); khách đặt món sử dụng mã bàn không cần tài khoản; tích hợp Redis Rate Limiter chặn request bất thường theo IP. |
| **FN-10** | **Thống kê & Báo cáo doanh thu** | Admin Dashboard | Reporting & Analytics Service | Invoices, Orders (PostgreSQL) | Thống kê doanh thu theo mốc thời gian (ngày, tuần, tháng), tổng hợp số đơn hoàn tất; doanh thu theo hóa đơn đã thu; số đơn hoàn tất theo đơn trả hết, không đếm lại khi tách hóa đơn. |

---

Các mã FN-01–FN-10 là nhóm thành phần, đối chiếu với chức năng ở Mục 3.1.1: FN-01 → CN-01/CN-12; FN-02 → CN-01/CN-02; FN-03 → CN-02/CN-12; FN-04 → CN-03/CN-05; FN-05 → CN-06; FN-06 → CN-07/CN-11; FN-07 → CN-04/CN-08; FN-08 → CN-09/CN-12; FN-09 → CN-10/CN-13; FN-10 → CN-14/CN-15. Các mục ghi mở rộng không được xem là chức năng đã cam kết.

VietQR chỉ hỗ trợ thông tin chuyển khoản, không tự xác nhận giao dịch ngân hàng. Thu ngân kiểm tra đã nhận tiền trước khi xác nhận thu. Tùy chọn đồ uống có cấu trúc, chuyển bàn và tích hợp máy in chỉ thực hiện sau khi bổ sung yêu cầu và cập nhật kế hoạch; ghi chú tự do vẫn thuộc bản đầu.

## 3.2. Yêu cầu Thiết bị và Hạ tầng Phần cứng

Hệ thống được xây dựng hoàn toàn trên nền tảng **Web-based Applications**, vận hành qua trình duyệt tiêu chuẩn, do đó **không đòi hỏi thiết bị chuyên dụng đắt tiền hay máy chủ vật lý riêng biệt tại quán**. Điều này giúp tối ưu hóa ngân sách đầu tư ban đầu của quán và bảo đảm tính khả thi cao khi nhóm phát triển, chạy thử nghiệm và demo đồ án.

### 3.2.1. Phân loại Thiết bị theo Vai trò Vận hành

| Đối tượng / Phân loại | Thiết bị sử dụng | Cấu hình tối thiểu đề xuất | Vai trò & Cách thức sử dụng | Mức độ cần thiết |
| :--- | :--- | :--- | :--- | :---: |
| **Khách hàng (Customer)** | Điện thoại thông minh cá nhân (Smartphone) | iOS (Safari) hoặc Android (Chrome); camera sau quét mã tốt | Khách tự sử dụng điện thoại cá nhân quét mã QR tại bàn để xem menu và đặt món. Quán **không** phải trang bị máy móc cho khách. | **Bắt buộc** — *(Phía người dùng)* |
| **Quầy Thu ngân / Phục vụ (POS)** | Máy tính để bàn (PC), Laptop hoặc Tablet | CPU 2 nhân, RAM $\ge 4$GB, màn hình $\ge 10$ inch, kết nối Wi-Fi/LAN | Chạy giao diện Web POS: theo dõi sơ đồ bàn, nhận thông báo món hoàn tất để giao nước, in phiếu tạm tính và xác nhận thanh toán. | **Bắt buộc** — *(Phía quán)* |
| **Quầy Pha chế (Barista KDS)** | Máy tính bảng (iPad / Android Tablet) hoặc Màn hình phụ | Màn hình cảm ứng $\ge 10$ inch, có loa ngoài phát âm thanh rõ ràng | Đặt cố định tại quầy bar để chạy giao diện KDS: hiển thị hàng đợi món cần làm (FIFO), phát chuông báo khi có đơn mới và bấm hoàn tất. | **Bắt buộc** — *(Phía quán)* |
| **Quản trị viên (Admin)** | Laptop hoặc Máy tính cá nhân | Cấu hình văn phòng cơ bản, có trình duyệt web và kết nối mạng | Chủ quán truy cập trang Dashboard để cấu hình thực đơn, cập nhật giá bán, tạo tài khoản nhân viên và theo dõi doanh thu. | **Bắt buộc** — *(Dùng chung POS hoặc máy riêng)* |
| **Vật phẩm hỗ trợ tại bàn** | Bảng mica để bàn / Tem decal dán mã QR | Nhựa mica hoặc decal chống nước in mã QR tĩnh kèm số hiệu bàn | Đặt cố định tại từng bàn ăn trong quán để khách hàng quét mã đặt món. | **Bắt buộc** — *(Chi phí in ấn thấp)* |
| **Thiết bị Ngoại vi 1** | Máy in nhiệt hóa đơn (Thermal Printer) | Khổ giấy K80 hoặc K58, hỗ trợ kết nối qua USB hoặc Wi-Fi/LAN | In phiếu tạm tính hoặc phiếu thanh toán đưa cho khách đối soát khi có nhu cầu. | **Tùy chọn (Optional)** — *(Phiếu tính tiền thông thường; không phải hóa đơn điện tử)* |
| **Thiết bị Ngoại vi 2** | Loa Bluetooth / Loa phụ trợ quầy bar | Kết nối Bluetooth hoặc jack 3.5mm với thiết bị KDS quầy bar | Khuếch đại âm thanh chuông báo có đơn mới trong giờ cao điểm khi quầy bar có tiếng ồn từ máy xay sinh tố/máy pha cà phê. | **Tùy chọn (Optional)** — *(Có thể dùng loa tích hợp của máy tính bảng/laptop)* |

### 3.2.2. Hạ tầng Máy chủ & Cơ sở Dữ liệu (Server & Hosting)

- **Môi trường Triển khai Đám mây (Cloud Deployment - Khuyên dùng cho Đồ án):**
  - **Backend Server & WebSocket:** Triển khai trên nền tảng đám mây dạng PaaS (như Render, Railway hoặc Fly.io) với gói tài nguyên tiêu chuẩn (512MB – 1GB RAM), cần kiểm tra khả năng duy trì kết nối WebSocket và giới hạn gói triển khai.
  - **Frontend Client Web-Apps:** Triển khai tĩnh trên Vercel hoặc Netlify, tận dụng mạng lưới phân phối nội dung toàn cầu (CDN) hỗ trợ phân phối giao diện; thời gian tải trang thực tế cần kiểm thử.
  - **Cơ sở dữ liệu & Bộ nhớ đệm (PostgreSQL & Redis):** Sử dụng dịch vụ Database quản lý sẵn (Managed PostgreSQL trên Supabase hoặc Neon kết hợp Redis Managed trên Upstash hoặc Redis Cloud) cần xác nhận khả năng sao lưu, độ trễ, lưu trữ và chi phí của gói lựa chọn.
- **Môi trường Cục bộ (Local Development & Demo trên lớp):**
  - Toàn bộ Backend (Node.js), WebSocket (Socket.io), Redis và PostgreSQL được đóng gói chạy qua Docker (Docker Compose) hoặc khởi chạy trực tiếp trên 01 laptop của thành viên nhóm.
  - Các thiết bị thực tế (điện thoại của khách, tablet thu ngân, tablet pha chế) kết nối trực tiếp vào máy chủ demo thông qua mạng Wi-Fi nội bộ (Local Area Network).

### 3.2.3. Hạ tầng Mạng & Kết nối (Network Infrastructure)

- **Mạng Wi-Fi nội bộ của quán:**
  - Router Wi-Fi chuẩn 802.11ac/ax băng tần kép (2.4GHz & 5GHz), cần kiểm tra độ ổn định kết nối WSS cho POS và KDS theo số thiết bị thực tế; không bảo đảm không gián đoạn.
- **Mạng Internet của Khách hàng (4G/5G / Wi-Fi công cộng):**
  - Do ứng dụng khách hàng hoạt động trên nền tảng Web công khai qua giao thức HTTPS bảo mật, khách hàng có thể sử dụng linh hoạt mạng 4G/5G cá nhân hoặc Wi-Fi miễn phí của quán để quét QR gọi món khi máy chủ đã được triển khai công khai và có kết nối. Với demo LAN, thiết bị phải truy cập địa chỉ LAN của máy chủ và có cấu hình cổng/firewall phù hợp.

---

# 4. Kế hoạch phát triển

Dự án đề xuất áp dụng **mô hình Waterfall (thác nước)**. Các giai đoạn được thực hiện theo thứ tự, đầu ra của giai đoạn trước là đầu vào chính của giai đoạn sau. Kế hoạch dưới đây là **ước lượng ban đầu**, tính theo tuần tương đối kể từ thời điểm dự án được khởi động; cần điều chỉnh khi nhóm biết hạn nộp, lịch học và khối lượng thực tế.

Nhóm chọn Waterfall vì phạm vi một quán và các luồng chính có thể thống nhất trước khi cài đặt; các thành phẩm theo giai đoạn giúp theo dõi công việc và đối chiếu yêu cầu học phần. Khi yêu cầu thay đổi, nhóm đánh giá tác động và cập nhật các đầu ra liên quan theo phần Quản lý thay đổi; không xem yêu cầu là bất biến.

Phạm vi lập kế hoạch là website quản lý một quán cà phê, gồm khách hàng đặt món tại bàn bằng QR; nhân viên pha chế cập nhật tiến độ; nhân viên phục vụ giao món và ghi nhận thanh toán; quản lý quản lý thực đơn, bàn, tài khoản và doanh thu. Kế hoạch dựa trên các chức năng CN-01 đến CN-15 và các quy định nghiệp vụ QD-01 đến QD-12 trong mục 3.1.1.

## Lịch tổng thể

| Giai đoạn | Thời gian dự kiến | Đầu vào | Người phụ trách | Thành phẩm | Tiêu chí chuyển giai đoạn |
| --- | --- | --- | --- | --- | --- |
| 4.1. Phân tích yêu cầu | Tuần 1–2 (2 tuần) | Bài toán, phạm vi, giả định nghiệp vụ, user story và chức năng sơ bộ | TV1 chủ trì; TV2 làm rõ chức năng; TV3 và TV4 tham gia xác nhận các yêu cầu liên quan | Tài liệu yêu cầu được thống nhất; danh sách chức năng, quy định nghiệp vụ, tiêu chí chấp nhận và yêu cầu phi chức năng | Các bên thống nhất phạm vi; yêu cầu chính có thể kiểm chứng; các điểm chưa rõ được ghi thành câu hỏi hoặc giả định có người xác nhận |
| 4.2. Thiết kế phần mềm | Tuần 3 (1 tuần) | Tài liệu yêu cầu đã thống nhất | TV3 chủ trì; TV2 xác nhận ánh xạ chức năng; TV4 cập nhật kế hoạch nếu có thay đổi được duyệt | Thiết kế kiến trúc, mô hình dữ liệu, thiết kế API và giao diện ở mức đủ để triển khai; sơ đồ và quyết định công nghệ | Các chức năng chính được ánh xạ tới thành phần; luồng đặt món–pha chế–giao món–thanh toán và phân quyền đã được mô tả; thiết kế không mâu thuẫn yêu cầu |
| 4.3. Cài đặt phần mềm | Tuần 4–6 (3 tuần) | Thiết kế được chấp thuận, môi trường phát triển, repository và danh sách công việc | Cả nhóm; TV3 phụ trách nền tảng/kiến trúc, TV2 phụ trách chức năng theo phân công nhóm, TV1 hỗ trợ kiểm tra nghiệp vụ, TV4 theo dõi tiến độ và tích hợp tài liệu | Mã nguồn, cấu hình chạy, cơ sở dữ liệu và bản tích hợp; kiểm thử đơn vị cho các phần quan trọng | Các chức năng trong phạm vi đã được cài đặt theo thứ tự ưu tiên; mã được tích hợp; các kiểm thử đơn vị quan trọng đạt và không còn lỗi chặn tích hợp |
| 4.4. Kiểm thử phần mềm | Tuần 7–8 (2 tuần) | Bản tích hợp, yêu cầu, thiết kế, tiêu chí chấp nhận và test case | TV2 phối hợp chuẩn bị/đối chiếu test case; cả nhóm thực hiện kiểm thử theo phân công; TV4 ghi nhận kết quả và lỗi | Kế hoạch kiểm thử, test case, kết quả kiểm thử chức năng/tích hợp/hệ thống, danh sách lỗi và biên bản nghiệm thu nội bộ | Các tiêu chí chấp nhận quan trọng đạt; lỗi nghiêm trọng được sửa và kiểm thử lại; lỗi còn lại được ghi rõ mức độ và phương án xử lý |
| 4.5. Triển khai, bảo trì | Tuần 9 (1 tuần triển khai ban đầu; bảo trì tiếp diễn khi cần) | Bản đạt kiểm thử, hướng dẫn cài đặt, cấu hình và danh sách lỗi còn lại đã được chấp thuận | TV3 chủ trì triển khai kỹ thuật; TV4 tổng hợp tài liệu/bàn giao; cả nhóm hỗ trợ hướng dẫn sử dụng và sửa lỗi | Bản chạy thử hoặc triển khai, hướng dẫn sử dụng/cài đặt, bản bàn giao mã nguồn và kế hoạch tiếp nhận lỗi | Bản triển khai chạy được trong môi trường mục tiêu; chức năng chính được kiểm tra sau triển khai; tài liệu và trách nhiệm xử lý lỗi được bàn giao |

**Tổng thời lượng dự kiến:** 9 tuần. Đây là lịch sơ bộ, không phải hạn cam kết. Nếu lịch học hoặc hạn nộp không cho phép 9 tuần, nhóm cần điều chỉnh thời lượng và phạm vi cùng nhau thay vì âm thầm bỏ tiêu chí nghiệm thu.

## 4.1. Phân tích yêu cầu

- **Đầu vào:** Mục 2 về bối cảnh, nghiệp vụ, phạm vi và ràng buộc; danh sách user story/chức năng, quy định nghiệp vụ và tiêu chí chấp nhận do TV2 lập.
- **Công việc:** Xác nhận vai trò người dùng; làm rõ luồng QR và lượt phục vụ, gọi món/gọi thêm, trạng thái pha chế, giao món, sửa/hủy, tính tiền, phân quyền và báo cáo doanh thu. Xác định yêu cầu phi chức năng có thể kiểm chứng như bảo mật, tính toàn vẹn dữ liệu, khả năng sử dụng và hiệu năng. Ghi lại câu hỏi còn mở, giả định, mức ưu tiên và quan hệ phụ thuộc giữa các yêu cầu. Chuẩn bị tiêu chí kiểm thử ngay từ giai đoạn này.
- **Người phụ trách:** TV1 chủ trì bài toán và phạm vi; TV2 chịu trách nhiệm nội dung chức năng; TV3 xác nhận các ràng buộc ảnh hưởng kiến trúc; TV4 cập nhật kế hoạch và truy vết đầu ra.
- **Thời lượng:** 2 tuần dự kiến.
- **Đầu ra:** Tài liệu yêu cầu được nhóm thống nhất, danh sách chức năng có mã ổn định, quy định nghiệp vụ, tiêu chí chấp nhận, yêu cầu phi chức năng và danh sách vấn đề cần xác nhận.
- **Tiêu chí hoàn thành:** Các chức năng trong phạm vi đều có mô tả và vai trò; quy định nghiệp vụ không mâu thuẫn; yêu cầu quan trọng có cách kiểm tra; các nội dung chưa xác nhận được đánh dấu rõ.

## 4.2. Thiết kế phần mềm

- **Đầu vào:** Tài liệu yêu cầu đã thống nhất ở giai đoạn 4.1.
- **Công việc:** Thiết kế kiến trúc tổng thể; phân chia giao diện, backend/API và cơ sở dữ liệu; mô hình hóa bàn, lượt phục vụ, đơn hàng, dòng món, tài khoản và giao dịch thanh toán; mô tả luồng dữ liệu; xác định cơ chế xác thực/phân quyền, kiểm tra trạng thái và chống ghi nhận trùng; phác thảo giao diện chính và hợp đồng API. Lựa chọn công nghệ dựa trên kiến trúc TV3 đề xuất và năng lực nhóm.
- **Người phụ trách:** TV3 chủ trì kiến trúc và phần cứng; TV2 đối chiếu thiết kế với chức năng và quy định; TV1 xác nhận luồng nghiệp vụ; TV4 cập nhật lịch, nhân sự và chi phí nếu thiết kế được thống nhất làm thay đổi ước lượng.
- **Thời lượng:** 1 tuần dự kiến; cần tăng nếu mô hình dữ liệu hoặc công nghệ chưa được thống nhất.
- **Đầu ra:** Sơ đồ kiến trúc, thiết kế dữ liệu, mô tả API, thiết kế giao diện/luồng chính, lựa chọn công nghệ có lý do và hướng dẫn thiết lập môi trường phát triển.
- **Tiêu chí hoàn thành:** Mỗi chức năng chính được ánh xạ tới thành phần chịu trách nhiệm; thiết kế hỗ trợ các quy tắc về lượt phục vụ, đơn giá đã chốt, trạng thái món, phân quyền và thanh toán; nhóm thống nhất đủ chi tiết để bắt đầu cài đặt.

## 4.3. Cài đặt phần mềm

- **Đầu vào:** Thiết kế đã được chấp thuận, yêu cầu, repository Git và môi trường phát triển.
- **Công việc:** Thiết lập cấu trúc dự án; xây dựng cơ sở dữ liệu và API; phát triển giao diện responsive; triển khai đăng nhập/phân quyền, quản lý thực đơn/bàn/QR, đặt món, gọi thêm, theo dõi pha chế, giao món, sửa/hủy theo trạng thái, thanh toán và báo cáo. Tích hợp từng phần theo thứ tự ưu tiên; viết kiểm thử đơn vị cho logic tính tiền, chuyển trạng thái và kiểm tra quyền. Quản lý mã nguồn bằng Git, ghi nhận thay đổi và không đưa thông tin bí mật vào repository.
- **Người phụ trách:** Cả nhóm theo phân công chức năng sau khi thống nhất thiết kế. TV3 phụ trách nền tảng/kiến trúc; TV2 phụ trách đối chiếu yêu cầu chức năng; TV1 hỗ trợ kiểm tra tính đúng nghiệp vụ; TV4 theo dõi tiến độ, quản lý tài liệu và chuẩn bị kế hoạch nghiệm thu.
- **Thời lượng:** 3 tuần dự kiến.
- **Đầu ra:** Mã nguồn, schema/migration cơ sở dữ liệu nếu sử dụng, cấu hình môi trường mẫu không chứa bí mật, bản tích hợp chạy được và kết quả kiểm thử đơn vị.
- **Tiêu chí hoàn thành:** Các chức năng thuộc phạm vi đã được cài đặt hoặc có ngoại lệ được nhóm chấp thuận; luồng chính chạy xuyên suốt; lỗi chặn tích hợp đã được xử lý; có hướng dẫn chạy bản tích hợp.

## 4.4. Kiểm thử phần mềm

- **Đầu vào:** Bản tích hợp, tài liệu yêu cầu/thiết kế, tiêu chí chấp nhận và test case được chuẩn bị từ giai đoạn phân tích.
- **Công việc:** Kiểm thử chức năng, tích hợp, phân quyền, dữ liệu và các trường hợp biên. Ưu tiên kiểm tra QR xác định đúng bàn; không tạo đơn/món/giao dịch trùng khi gửi lại; giữ nguyên đơn giá đã chốt; chặn sửa/hủy khi món đã bắt đầu pha chế hoặc đơn đang chờ thanh toán; không cho thu phần món chưa giao hoặc chốt khi còn món chờ xử lý; kiểm tra duyệt đơn đầu, tách hóa đơn theo món/số lượng, thu trùng và đóng bàn; doanh thu tính hóa đơn đã thu, số đơn hoàn tất tính khi trả hết. Ghi lỗi kèm bước tái hiện, mức độ, người xử lý; sửa lỗi và kiểm thử hồi quy.
- **Người phụ trách:** Cả nhóm kiểm thử theo vai trò; TV2 đối chiếu test case với chức năng; TV1 xác nhận kết quả nghiệp vụ; TV3 xử lý lỗi kỹ thuật/kiến trúc; TV4 tổng hợp tiến độ, kết quả và điều kiện nghiệm thu.
- **Thời lượng:** 2 tuần dự kiến.
- **Đầu ra:** Bộ test case, bảng kết quả đạt/không đạt, danh sách lỗi, kết quả kiểm thử lại và biên bản nghiệm thu nội bộ.
- **Tiêu chí hoàn thành:** Các tiêu chí chấp nhận chính đạt; không còn lỗi nghiêm trọng làm sai đơn hàng, tính tiền, quyền truy cập hoặc dữ liệu; lỗi chưa xử lý được ghi rõ và được nhóm chấp thuận trước khi triển khai.

## 4.5. Triển khai, bảo trì

- **Đầu vào:** Bản đã đạt điều kiện kiểm thử, cấu hình môi trường, hướng dẫn cài đặt và danh sách lỗi còn lại.
- **Công việc:** Cài đặt bản demo lên môi trường được nhóm lựa chọn; cấu hình biến môi trường và kết nối cơ sở dữ liệu; tạo dữ liệu mẫu không chứa dữ liệu cá nhân thật; kiểm tra nhanh các luồng chính sau triển khai; bàn giao hướng dẫn cho người dùng thử. Ghi nhận phản hồi và lỗi phát sinh; phân loại lỗi, đánh giá ảnh hưởng, sửa và kiểm thử hồi quy trước khi cập nhật.
- **Người phụ trách:** TV3 chủ trì triển khai kỹ thuật; TV4 tổng hợp tài liệu và bàn giao; TV1 và TV2 kiểm tra tính đúng nghiệp vụ/chức năng; cả nhóm hỗ trợ tiếp nhận phản hồi.
- **Thời lượng:** 1 tuần cho triển khai ban đầu. Bảo trì là hoạt động tiếp diễn sau bàn giao, thời lượng phụ thuộc lỗi và yêu cầu được duyệt.
- **Đầu ra:** Bản demo/triển khai, hướng dẫn cài đặt và sử dụng, mã nguồn bàn giao, ghi chú phiên bản, danh sách vấn đề còn tồn tại và quy trình tiếp nhận lỗi.
- **Tiêu chí hoàn thành:** Ứng dụng khởi chạy trong môi trường mục tiêu; luồng đặt món đến thanh toán được kiểm tra sau triển khai; tài liệu và trách nhiệm tiếp nhận lỗi rõ ràng.

## Quản lý thay đổi giữa các giai đoạn

Khi phát hiện yêu cầu hoặc giả định đã thống nhất cần thay đổi, nhóm ghi nhận nội dung, lý do, người đề xuất và các mục bị ảnh hưởng. TV1/TV2 xác nhận tác động nghiệp vụ/chức năng; TV3 xác nhận tác động kiến trúc/kỹ thuật; TV4 cập nhật lịch, công sức và chi phí. Chỉ cập nhật tài liệu và chuyển sang thực hiện sau khi nhóm thống nhất. Những đầu ra bị ảnh hưởng phải được sửa và xem xét lại; không coi thay đổi đã được chấp thuận chỉ vì đã sửa mã nguồn.

---

# 5. Kế hoạch nhân sự và chi phí

Các con số trong mục này là **ước lượng phục vụ lập kế hoạch**, không phải chi phí đã phát sinh hoặc cam kết mua sắm. Dự án thực hiện trong khuôn khổ bài tập nhóm sinh viên, phạm vi một quán cà phê và thời gian dự kiến 9 tuần theo mục 4. 

## 5.1. Nhân sự và công sức dự kiến

Công sức được tính theo **ngày công (NC)**, quy ước 1 NC tương đương khoảng 1 ngày làm việc tập trung của một thành viên. Đây là thước đo khối lượng tương đối, không có nghĩa thành viên làm toàn thời gian liên tục trong tuần đó.

| Giai đoạn | Thành viên / vai trò | Nhiệm vụ | Công sức dự kiến | Căn cứ ước lượng |
| --- | --- | --- | ---: | --- |
| 4.1. Phân tích yêu cầu | TV1 – phân tích nghiệp vụ | Xác nhận bối cảnh, phạm vi, vai trò, luồng nghiệp vụ và các điểm cần làm rõ | 2 NC | Một quán, bốn nhóm vai trò sử dụng, luồng chính tập trung vào đặt món và thanh toán |
| 4.1. Phân tích yêu cầu | TV2 – phân tích chức năng | Hoàn thiện user story, chức năng CN-01–CN-15, quy định nghiệp vụ và tiêu chí chấp nhận | 2 NC | Đã có danh sách chức năng và QD; cần rà soát tính nhất quán và kiểm chứng |
| 4.1. Phân tích yêu cầu | TV3 – kiến trúc; TV4 – kế hoạch | Xác nhận ràng buộc kỹ thuật, lập lịch và ghi nhận rủi ro/phụ thuộc | 2 NC (mỗi người 1 NC) | Phối hợp để chuyển yêu cầu sang thiết kế và lập kế hoạch khả thi |
| 4.2. Thiết kế phần mềm | TV3 – kiến trúc/kỹ thuật | Thiết kế kiến trúc, dữ liệu, API, công nghệ và môi trường chạy | 3 NC | Website có giao diện, backend/API và PostgreSQL theo định hướng đã nêu ở mục 2; chi tiết cần TV3 xác nhận |
| 4.2. Thiết kế phần mềm | TV2 – đối chiếu chức năng; TV1 – nghiệp vụ; TV4 – kế hoạch | Rà soát ánh xạ chức năng, tính đúng nghiệp vụ, cập nhật phụ thuộc và ước lượng | 3 NC (mỗi người 1 NC) | Một lượt rà soát có cấu trúc trước khi bắt đầu cài đặt |
| 4.3. Cài đặt phần mềm | TV2 – chức năng; TV3 – nền tảng; TV1 – hỗ trợ nghiệp vụ; TV4 – tích hợp/tài liệu | Phát triển và tích hợp các chức năng, kiểm thử đơn vị, cập nhật hướng dẫn chạy | 16 NC (TV1: 3; TV2: 5; TV3: 5; TV4: 3) | Giai đoạn nhiều công việc nhất; phân bổ sơ bộ theo trách nhiệm và mức độ kỹ thuật |
| 4.4. Kiểm thử phần mềm | TV1 – kiểm thử nghiệp vụ; TV2 – đối chiếu chức năng; TV3 – sửa lỗi kỹ thuật; TV4 – tổng hợp kết quả | Kiểm thử luồng chính, phân quyền, tính tiền, dữ liệu, ghi lỗi và kiểm thử hồi quy | 8 NC (TV1: 2; TV2: 2; TV3: 2; TV4: 2) | Cần kiểm thử nhiều trạng thái đơn/món và các tình huống gửi lại hoặc cập nhật đồng thời |
| 4.5. Triển khai, bảo trì | TV3 – triển khai; TV4 – bàn giao; TV1/TV2 – xác nhận | Cấu hình môi trường, smoke test, hướng dẫn sử dụng và tiếp nhận lỗi | 4 NC (TV1: 1; TV2: 1; TV3: 1; TV4: 1) | Phạm vi triển khai demo nhỏ; không giả định có vận hành thương mại dài hạn |
| **Tổng** | **Cả nhóm** | **Công sức dự kiến cho các giai đoạn** | **40 NC** | **Ước lượng sơ bộ; cần cập nhật theo thiết kế và lịch thực tế** |

Công sức trên là khối lượng phân bổ giữa các giai đoạn, không phải tỷ lệ đóng góp chính thức tại Mục 1. Tỷ lệ đóng góp cuối cùng phải được xác định từ công việc thực tế, lịch sử commit, tài liệu và nhiệm vụ đã hoàn thành; không suy ra trực tiếp từ bảng ước lượng.

## 5.2. Chi phí dự kiến

| Khoản mục | Số lượng | Đơn giá dự kiến | Thành tiền | Căn cứ / giả định |
| --- | ---: | ---: | ---: | --- |
| Máy tính cá nhân của thành viên | 4 máy sẵn có | 0 đồng | 0 đồng | Giả định thành viên sử dụng thiết bị cá nhân hiện có; không tính khấu hao/mua mới vào ngân sách dự án |
| Kết nối Internet | Theo nhu cầu làm việc | 0 đồng | 0 đồng | Giả định sử dụng gói Internet sẵn có của thành viên; nếu phải mua riêng cần bổ sung chi phí thực tế |
| Công cụ phát triển và quản lý mã nguồn | Theo nhóm | 0 đồng | 0 đồng | Dự kiến sử dụng Git/GitHub và các công cụ miễn phí hoặc mã nguồn mở |
| Hệ quản trị cơ sở dữ liệu PostgreSQL | 1 môi trường phát triển/demo | 0 đồng | 0 đồng | Phần mềm miễn phí |
| Máy chủ/hosting cho demo trực tuyến | 1 dịch vụ nếu cần | 0 - 500.000 đồng | 0 - 500.000 đồng | Có thể chạy local để trình diễn hoặc triển khai trực tuyến; phụ thuộc kiến trúc TV3, nhà cung cấp và thời hạn sử dụng |
| Tên miền riêng | 0–1 tên miền nếu cần | 0 - 200.000 đồng | 0 - 200.000 đồng | Không bắt buộc nếu demo bằng địa chỉ môi trường triển khai hoặc chạy local |
| Thiết bị ngoại vi (máy in hóa đơn, máy quét, v.v.) | 0 trong bản đầu | 0 đồng | 0 đồng | Ngoài phạm vi bắt buộc hiện tại; khách dùng điện thoại quét QR, nhân viên thao tác trên trình duyệt |
| **Tổng chi tiền mặt dự kiến** |  |  | **Dao động từ 0 đến 700.000 đồng** | Giả định tận dụng thiết bị, Internet và công cụ sẵn có; chi phí hosting/tên miền tùy thuộc vào nhu cầu làm việc |

## 5.3. Tổng hợp dự toán và giả định

- **Phạm vi:** Một quán cà phê, website đặt món tại bàn bằng QR, quản lý trạng thái món, giao món, thanh toán được nhân viên xác nhận và báo cáo doanh thu cơ bản. Không tính chi phí cho giao hàng, nhiều chi nhánh, quản lý kho, cổng thanh toán trực tuyến hoặc hóa đơn điện tử vì các nội dung này đang nằm ngoài phạm vi.
- **Nhân sự:** Bốn thành viên đảm nhiệm vai trò TV1–TV4. Bảng trên phân bổ công sức dự kiến theo giai đoạn; tên và tỷ lệ đóng góp đã trình bày tại Mục 1; nhóm xác nhận trước khi nộp.
- **Công sức sinh viên:** 40 NC là ước lượng khối lượng lao động, không phải khoản tiền phải trả. Không quy đổi thành tiền lương vì đề bài chưa quy định đơn giá nhân công.
- **Phần mềm:** Dự kiến sử dụng React cho giao diện, PostgreSQL cho lưu trữ và API backend; backend đề xuất Node.js/Express/TypeScript, Socket.IO, Prisma và Redis theo Mục 3.1.2; môi trường triển khai cụ thể cần được lựa chọn. Chỉ tính chi phí tăng thêm khi có lựa chọn dịch vụ cụ thể.
- **Thiết bị:** Giả định nhóm đã có máy tính và điện thoại để phát triển, kiểm tra QR. Không đề xuất mua máy chủ riêng hoặc máy in hóa đơn khi chưa có nhu cầu được xác nhận.
- **Rủi ro chi phí:** Hosting, tên miền hoặc dịch vụ bên ngoài có thể phát sinh phí. Trước khi chọn, nhóm cần kiểm tra giới hạn gói miễn phí, thời gian sử dụng, yêu cầu lưu trữ và khả năng truy cập khi trình diễn.
- **Cập nhật ước lượng:** Khi yêu cầu, kiến trúc hoặc thời gian thay đổi, TV4 cập nhật lịch và công sức; TV3 cung cấp thông tin công nghệ/thiết bị; nhóm thống nhất mọi khoản chi thực tế trước khi phát sinh.

- **Giả định thiết bị và in QR:** bản demo tận dụng laptop/điện thoại và bản in QR sẵn có; thiết bị POS/KDS bắt buộc là yêu cầu khi vận hành, không đồng nghĩa phải mua mới trong đồ án. Nếu cần mua thiết bị hoặc in QR mới, bổ sung vào dự toán trước khi chi. Phí Redis/database nếu có thuộc ngân sách hạ tầng; mức 0–700.000 đồng chưa bao gồm mua mới thiết bị.
- **Ngày công:** nhóm cần chốt số giờ tương ứng 1 NC trước khi theo dõi tiến độ; bản này giữ nguyên 40 NC, không tự quy đổi thành số giờ hoặc tiền lương.
