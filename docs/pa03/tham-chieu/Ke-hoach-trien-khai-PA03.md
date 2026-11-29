# Kế hoạch triển khai sản phẩm PA03

Kế hoạch hiện thực website quản lý một quán cà phê. Phạm vi chức năng nằm ở [Mục 6.1 của bản phân công](Phan-cong-PA03.md#61-phạm-vi-bản-chạy-được).

## 1. Công nghệ chọn từ proposal

| Thành phần | Lựa chọn cho đồ án | Cách dùng |
| --- | --- | --- |
| Web | React + TypeScript + Tailwind CSS | Một ứng dụng web responsive với các khu vực khách, POS, KDS và quản lý. Dùng `fetch` cho REST, `qrcode.react` cho QR bàn và `socket.io-client` cho cập nhật tiến độ. |
| Backend | Node.js + Express + TypeScript + Socket.IO | Một backend chia mô-đun. REST thực hiện thao tác và tải lại trạng thái. Socket.IO thông báo thay đổi sau khi lưu, ứng dụng tải lại khi kết nối lại. |
| Xác thực | JWT cho nhân viên và kiểm tra phiên phía server | API kiểm tra phân quyền. Đăng xuất hoặc khóa tài khoản phải vô hiệu hóa phiên. Khách không cần tài khoản, quyền truy cập gắn với lượt tham gia. |
| Dữ liệu | PostgreSQL + Prisma; Redis + ioredis | PostgreSQL lưu dữ liệu chính thức. Redis giữ yêu cầu đầu chờ duyệt với TTL. Lưu chính thức trong transaction trước khi dọn bản tạm và phát sự kiện sang KDS. |
| Môi trường | Docker Compose cho PostgreSQL và Redis; npm workspaces cho mã nguồn TypeScript | Chạy local bằng cấu hình mẫu và dữ liệu seed. Khi demo từ điện thoại, QR trỏ đến địa chỉ ứng dụng mà điện thoại mở được. Dùng HTTPS nếu triển khai trên Internet. |

Cấu trúc code đề xuất gồm `apps/web/` cho frontend, `apps/api/` cho backend và Prisma, `packages/contracts/` cho kiểu dữ liệu, mã lỗi và sự kiện dùng chung, cùng `docs/pa03/` cho báo cáo. Trong web, chia thư mục theo nhóm màn hình `customer`, `pos`, `kds` và `admin`. Trong API, chia theo `auth`, `catalog`, `service`, `billing` và `reports`.

## 2. Phân công code và đầu ra

| Thành viên | Phần thực hiện | Bàn giao và tự kiểm tra |
| --- | --- | --- |
| **Cao Xuân Dương** | Tạo khung workspace, API và kiểu dữ liệu dùng chung. Sở hữu luồng bàn/lượt, QR truy cập, yêu cầu đầu trong Redis, duyệt, gọi thêm, sửa/hủy, pha chế và giao món. Nối Socket.IO với POS, KDS và đúng lượt khách. | API mô-đun `service`, dữ liệu mẫu cho luồng chính, cấu hình chạy chung và tích hợp demo. Kiểm tra gửi hoặc duyệt lại không tạo trùng, yêu cầu chờ duyệt chưa xuất hiện ở KDS, đơn đã lưu mới phát sự kiện và khách lượt cũ không thấy đơn lượt mới. |
| **Nguyễn Hồ Quang Tiến** | Sở hữu schema Prisma, migration và seed. Viết API hóa đơn, phân bổ số lượng món, ghi nhận thanh toán, đóng lượt có thu tiền, tra cứu đơn và doanh thu. Phối hợp với Dương ở thao tác thay đổi trạng thái bàn/lượt. | Có thể dựng cơ sở dữ liệu từ đầu. API thanh toán kiểm tra món đã giao, giữ giá đã chốt, thu riêng không đóng lượt sớm, thu lại cùng yêu cầu không tạo khoản thu thứ hai, thu đủ mới đóng lượt và cộng đúng doanh thu. |
| **Từ Quốc Nghĩa** | Viết API đăng nhập/đăng xuất, tài khoản, phân quyền và quản trị thực đơn, bàn/QR. Làm giao diện đăng nhập nội bộ và Admin, gồm màn hình tra cứu/doanh thu dùng API do Tiến phụ trách. | Có tài khoản mẫu cho quản lý, phục vụ và pha chế. Kiểm tra nhân viên không vào được chức năng quản lý, phiên mất quyền khi đăng xuất hoặc khóa tài khoản, bàn còn lượt mở không bị ngừng dùng. |
| **Lê Hùng Thắng** | Làm giao diện khách, POS và KDS. Viết client API và kết nối Socket.IO cho ba luồng này. Màn hình POS xử lý duyệt, giao và thu tiền. Màn hình KDS có thao tác pha chế và báo không thể phục vụ. | Chạy màn hình với dữ liệu giả từ đầu rồi nối API thật. Kiểm tra QR → đặt món, hiển thị chờ duyệt, cập nhật pha chế/giao, chọn một phần số lượng khi thanh toán và trạng thái kết nối lại. |

**Ranh giới giữa hai phần dễ đụng nhau.** Nghĩa phụ trách cấu hình danh mục bàn và mã QR trong Admin. Dương phụ trách dùng QR để truy cập bàn và xử lý lượt phục vụ. Tiến phụ trách xác nhận khoản thu và đóng lượt có thu tiền trong cùng transaction. Dương phụ trách kết thúc lượt rỗng hoặc toàn món hủy theo QD-10. Tiến là đầu mối thêm và hợp nhất migration, còn từng chủ mô-đun ghi rõ thay đổi dữ liệu mình cần trong PR.

## 3. Làm song song và tích hợp

1. **Dùng chung một hợp đồng tối thiểu từ đầu.** Từ proposal, cả nhóm thống nhất tên và ý nghĩa của mã bàn, mã lượt, mã yêu cầu, đơn, dòng món, hóa đơn, vai trò, trạng thái, số tiền VND và sự kiện cập nhật. Ở điểm giao giữa hai mô-đun, ghi request, response và một ví dụ dữ liệu. Dương đưa bản hợp đồng ban đầu vào `packages/contracts/`. Khi còn điểm mở, ghi giả định và tiếp tục phần độc lập.
2. **Dùng dữ liệu giả để chạy từng phần.** Thắng dựng ba giao diện từ dữ liệu giả. Nghĩa dựng Admin, endpoint và quyền riêng, dùng phản hồi giả cho phần doanh thu. Tiến kiểm tra thanh toán từ đơn đã giao được seed sẵn. Dương thử luồng QR đến giao món với thực đơn và người dùng mẫu. Mỗi người mở PR theo mô-đun mình sở hữu.
3. **Tích hợp luồng bán hàng đầu-cuối trước.** Nối QR → gửi yêu cầu → duyệt → KDS → giao → thanh toán → đóng lượt. Ưu tiên hoàn thành luồng này rồi bổ sung quản trị, tra cứu và doanh thu đầy đủ.
4. **Nghiệm thu trên cùng một bộ dữ liệu.** Seed một bàn, hai món và đủ ba vai trò nội bộ. Khách đặt hai ly cùng giá. Phục vụ duyệt, pha chế cập nhật, phục vụ giao và thu riêng một ly. Kiểm tra lượt vẫn mở, sau đó thu nốt và kiểm tra bàn trống. Chạy thêm các tình huống đổi giá, gửi trùng, sai quyền, yêu cầu hết hạn và thu trùng. Đối chiếu TC-04, TC-05, TC-10, TC-11, TC-13 và TC-17–TC-19.

**Đầu ra của phần sản phẩm** gồm mã nguồn chạy được, migration và seed, `.env.example`, hướng dẫn chạy trong `README.md`, tài khoản demo và kịch bản nghiệm thu. Chốt nhà cung cấp triển khai khi có yêu cầu về đường dẫn demo hoặc hạ tầng của học phần.

