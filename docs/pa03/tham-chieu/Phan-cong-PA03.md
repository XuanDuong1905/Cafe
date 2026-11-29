# Phân công PA03 — Hệ thống quản lý quán cà phê

Phạm vi đợt này là viết **tài liệu thiết kế**. Cả bốn thành viên bắt đầu từ cùng một bản Project Proposal, mỗi người viết một file và bàn giao bản có thể ghép trực tiếp. Việc cần kết quả của cả nhóm là rà soát và ghép báo cáo cuối đợt.

## 1. Bảng phân công

| Thành viên | Phần phụ trách | Bàn giao |
| --- | --- | --- |
| **TV1 — Cao Xuân Dương (24120292)** | **Mục 3. Thiết kế kiến trúc** và chuẩn bị khung **Mục 1. Bảng đánh giá thành viên** | `03-kien-truc.md`, cây phân rã dọc, sơ đồ kiến trúc ba lớp và luồng duyệt yêu cầu đầu. Chuẩn bị bìa, mục lục, bảng đánh giá và ghép báo cáo khi nhận đủ các phần. |
| **TV2 — Nguyễn Hồ Quang Tiến (24120463)** | **Mục 4.1 và 4.2. Sơ đồ và đặc tả dữ liệu** | `04-thiet-ke-du-lieu.md`, sơ đồ PostgreSQL, từ điển dữ liệu, đặc tả Redis và ví dụ yêu cầu chờ duyệt. |
| **TV3 — Từ Quốc Nghĩa (24120389)** | **Mục 2. Mô hình quan niệm** | `02-mo-hinh-quan-niem.md`, sơ đồ EER và diễn giải quan hệ nghiệp vụ. |
| **TV4 — Lê Hùng Thắng (24120137)** | **Phụ lục thiết kế giao diện** và bảng đối chiếu màn hình với chức năng | `phu-luc-giao-dien.md`, wireframe cho khách, pha chế, phục vụ và quản lý, kèm trạng thái màn hình và mã CN tương ứng. |

Đề PA03 có nhắc thiết kế giao diện trong phần giới thiệu, còn mẫu chi tiết kết thúc ở Mục 4.2. Phương án này giữ nguyên thứ tự Mục 1–4 và đặt bản thiết kế giao diện ở phụ lục. Nếu giảng viên đã quy định cách đặt mục này, khi ghép báo cáo chỉ cần chuyển vị trí phụ lục.

## 2. Cụ thể từng người cần làm gì

### TV1 — Cao Xuân Dương · Kiến trúc và bản ghép

- Dùng Mục 3.1.2 của proposal làm xuất phát điểm. Vẽ **cây phân rã dọc** theo yêu cầu của PA03, từ hệ thống xuống các phân hệ như đặt món, pha chế/giao món, thanh toán và quản trị. Kèm sơ đồ ba lớp để chỉ rõ nơi từng thành phần chạy và cách trao đổi dữ liệu.
- Mô tả bốn giao diện, API và phân quyền, các mô-đun nghiệp vụ, WebSocket, PostgreSQL và Redis. Gắn mã CN với các mô-đun có trách nhiệm xử lý. Stack tham chiếu là React, Node.js/Express, Socket.io, PostgreSQL và Redis theo proposal.
- Minh họa luồng gửi yêu cầu đầu, lưu tạm Redis, phục vụ duyệt, ghi PostgreSQL và phát sự kiện sang KDS sau khi commit. Nêu kiểm tra quyền theo vai trò/lượt, cách nhận diện yêu cầu gửi lại và cách xử lý nếu ghi dữ liệu thất bại.
- Dùng tên thành phần và đối tượng nghiệp vụ trong sơ đồ. Luồng kiến trúc có thể viết trước khi chốt tên bảng hoặc tên endpoint.
- Chuẩn bị khung báo cáo và bảng đánh giá với MSSV, họ tên, % đóng góp và chữ ký. Điền mức đóng góp theo phần đã làm thực tế sau khi rà soát.

### TV2 — Nguyễn Hồ Quang Tiến · Thiết kế dữ liệu

- **Mục 4.1:** vẽ sơ đồ PostgreSQL cho bàn, lượt, đơn, dòng món, thực đơn, tài khoản, hóa đơn và các bản ghi liên quan. Thể hiện PK, FK, bội số và ràng buộc chính. Ghi riêng dữ liệu tạm trong Redis.
- **Mục 4.2:** lập từ điển dữ liệu gồm bảng, cột, ý nghĩa, kiểu, giá trị hợp lệ, NULL, mặc định và ràng buộc khóa. Với Redis, mô tả khóa, cấu trúc dữ liệu, TTL dự kiến và một ví dụ JSON cho yêu cầu chờ duyệt.
- Kiểm tra thiết kế hỗ trợ một lượt mở mỗi bàn, đơn giá đã chốt ở dòng món, chống tạo bản ghi trùng khi gửi/duyệt lại, và thanh toán riêng theo số lượng. Dùng TC-04, TC-11, TC-16, TC-18 và TC-19 làm tình huống đối chiếu.
- Dựng bản sơ đồ và từ điển theo proposal ngay từ đầu. Khi ghép, đối chiếu tên gọi với EER của TV3 và các điểm ghi/đọc dữ liệu của TV1.

### TV3 — Từ Quốc Nghĩa · Mô hình quan niệm

- Đọc Mục 2 và Mục 3.1.1 của proposal. Vẽ EER thể hiện thực thể và quan hệ theo nghiệp vụ. Mô tả số lượng và tính bắt buộc của các quan hệ chính giữa Bàn, Lượt phục vụ, Đơn hàng, Dòng món, Món, Hóa đơn và các mục thanh toán. Bổ sung thực thể liên quan đến nhóm món, tài khoản và vai trò.
- Giải thích vòng đời của Yêu cầu đặt món chờ duyệt, cách gọi thêm được ghi vào đơn đang mở, và quan hệ giữa hóa đơn thanh toán riêng với số lượng của từng dòng món. Ghi rõ khách dùng QR để xác định bàn và chỉ có quyền truy cập đơn thuộc lượt mình tham gia.
- Có thể hoàn tất bản EER từ quy định nghiệp vụ trong proposal. Dùng tên thực thể nghiệp vụ, để tên bảng, khóa và kiểu dữ liệu cho Mục 4.

### TV4 — Lê Hùng Thắng · Thiết kế giao diện

- Dùng danh sách CN-01–CN-15, QD và tiêu chí TC ở Mục 3.1.1 để vẽ wireframe bằng dữ liệu giả.
- **Khách hàng:** quét QR, xem thực đơn, gửi yêu cầu, xem trạng thái chờ duyệt, gọi thêm, theo dõi và sửa/hủy khi đủ điều kiện.
- **Pha chế:** hàng đợi KDS, bắt đầu pha, báo pha xong hoặc báo món không thể phục vụ kèm lý do.
- **Phục vụ:** duyệt yêu cầu đầu, xác nhận giao món, chọn món/số lượng để tách hóa đơn, xác nhận thu tiền và xem số tiền còn lại.
- **Quản lý:** màn hình thực đơn, bàn/QR, tài khoản, tra cứu đơn và doanh thu. Có thể minh họa bằng bố cục dùng chung cho các trang quản trị.
- Ghi điều kiện bật/tắt thao tác và phản hồi cho các trạng thái chính như QR sai, món hết, giá thay đổi, yêu cầu hết hạn và đơn chờ thanh toán. Wireframe dùng trạng thái nghiệp vụ và dữ liệu giả nên có thể làm ngay từ proposal.

## 3. Quy ước dùng chung từ lúc bắt đầu

| Nội dung | Quy ước |
| --- | --- |
| Bàn, QR và lượt phục vụ | QR xác định bàn. Mỗi bàn có tối đa một lượt mở. Quyền xem/đặt món gắn với lượt khách tham gia. Khi bàn chưa có lượt mở, phục vụ duyệt yêu cầu đầu để mở lượt và tạo đơn chính thức. |
| Yêu cầu đặt món và đơn hàng | Yêu cầu đầu ở trạng thái PENDING được lưu tạm ở Redis. Dữ liệu đơn chính thức nằm ở PostgreSQL. Gọi thêm hợp lệ được ghi vào cùng đơn; các dòng gọi thêm theo dõi tiến độ riêng. |
| Tiến độ món | CONFIRMED → PREPARING → READY → SERVED. Mô tả hủy và món không thể phục vụ theo QD-07–08. Thể hiện trạng thái yêu cầu, tiến độ dòng món và thanh toán ở các vị trí tương ứng. |
| Đơn giá và thanh toán | Dòng món lưu đơn giá đã chốt. Chỉ chốt hóa đơn cho phần món đã giao và khi đơn hết món chờ xử lý. Tách hóa đơn được theo món/số lượng. Thu một phần giữ lượt mở. Đóng lượt có tính tiền khi món hợp lệ đã giao, đã trả hết và không còn yêu cầu/món chờ xử lý. Lượt rỗng hoặc toàn món hủy kết thúc không thu theo QD-10. |
| Vai trò và doanh thu | Khách hàng, pha chế, phục vụ và quản lý. POS/Cashier trong proposal tương ứng với phục vụ. Doanh thu tính theo thời điểm xác nhận thu của hóa đơn, kể cả hóa đơn riêng. Số đơn hoàn tất tính theo thời điểm đơn được trả hết. |

Lấy Mục 3.1.1 của proposal làm căn cứ nghiệp vụ và Mục 3.1.2 làm căn cứ kiến trúc. Các chi tiết triển khai còn mở, như TTL cụ thể, tên khóa Redis hoặc cách tổ chức bảng hóa đơn, được ghi là đề xuất trong phần phụ trách để cả nhóm đối chiếu lúc ghép.

## 4. Cách làm song song và nghiệm thu

1. **Bắt đầu cùng lúc.** Mỗi người viết trong file riêng từ đề PA03, proposal và các quy ước trên. Đính kèm sơ đồ ở dạng hiển thị được và giữ nguồn sơ đồ để sửa lúc ghép.
2. **Chốt một mốc nộp nháp chung.** Mỗi người gửi nội dung hoàn chỉnh, nguồn sơ đồ, mã CN/QD/TC đã dùng và các giả định thiết kế cần chốt. TV1 chuẩn bị sẵn khung báo cáo trong lúc mọi người viết.
3. **Rà soát chéo một lượt trước khi ghép.** TV3 và TV2 đối chiếu thực thể với sơ đồ lưu trữ. TV4 và TV1 đối chiếu quyền, thao tác và trạng thái màn hình với mô-đun xử lý. TV1 và TV2 đối chiếu thời điểm lưu chính thức với thời điểm phát sự kiện sang KDS. Mỗi người sửa phần mình sở hữu.
4. **Ghép và xác nhận bản cuối.** TV1 ghép theo thứ tự Mục 1 → 2 → 3 → 4.1 → 4.2 → Phụ lục giao diện. Cả nhóm kiểm tra sơ đồ hiển thị, thuật ngữ thống nhất, số mục lục, bảng đóng góp và chữ ký.

Khi rà bản cuối, dùng một tình huống xuyên suốt. Khách quét QR, đặt hai ly cà phê và thấy chờ duyệt. Phục vụ duyệt, KDS nhận món sau khi đơn được lưu, pha chế cập nhật tiến độ và phục vụ xác nhận giao. Khách trả riêng một ly nên lượt vẫn mở. Khi ly còn lại được thanh toán và đủ điều kiện kết thúc, lượt đóng. Tình huống này đối chiếu được cả EER, sơ đồ kiến trúc, từ điển dữ liệu và wireframe.

## 5. Cấu trúc thư mục và cách làm trên GitHub

Nếu nhóm đã có repo cho đồ án quán cà phê, thêm `docs/pa03/` vào repo đó. Mỗi phần báo cáo có một thư mục chứa nội dung và sơ đồ của người phụ trách.

```text
repo-quan-ly-quan-ca-phe/
├── README.md
└── docs/
    └── pa03/
        ├── tham-chieu/
        │   ├── PA03.pdf
        │   ├── project-proposal.md
        │   └── Phan-cong-PA03.md
        ├── 01-danh-gia/
        │   └── 01-danh-gia-thanh-vien.md
        ├── 02-mo-hinh-quan-niem/
        │   ├── 02-mo-hinh-quan-niem.md
        │   └── so-do/
        ├── 03-kien-truc/
        │   ├── 03-kien-truc.md
        │   └── so-do/
        ├── 04-thiet-ke-du-lieu/
        │   ├── 04-thiet-ke-du-lieu.md
        │   └── so-do/
        ├── phu-luc-giao-dien/
        │   ├── phu-luc-giao-dien.md
        │   └── wireframe/
        └── BAO-CAO-PA03.md
```

| Thành viên | Phạm vi chỉnh sửa trong `docs/pa03/` | Nhánh Git đề xuất |
| --- | --- | --- |
| **Cao Xuân Dương** | `03-kien-truc/`, `01-danh-gia/` và `BAO-CAO-PA03.md` | `pa03/kien-truc` |
| **Nguyễn Hồ Quang Tiến** | `04-thiet-ke-du-lieu/` | `pa03/thiet-ke-du-lieu` |
| **Từ Quốc Nghĩa** | `02-mo-hinh-quan-niem/` | `pa03/mo-hinh-quan-niem` |
| **Lê Hùng Thắng** | `phu-luc-giao-dien/` | `pa03/giao-dien` |

1. **Bắt đầu từ cùng một mốc.** Đưa đề bài, proposal và bản phân công vào `tham-chieu/` trên `main`. Nếu repo đã có đề và proposal ở chỗ khác, dùng liên kết tương đối đến bản có sẵn. Cả bốn người tạo nhánh từ cùng một mốc và làm phần mình song song.
2. **Lưu sơ đồ cùng phần viết.** Đặt bản xem được và bản nguồn có thể chỉnh sửa trong `so-do/` hoặc `wireframe/`. Ví dụ, Quốc Nghĩa có thể đặt `so-do/eer.png` và `so-do/eer.drawio` cạnh file mô hình quan niệm. Cấu trúc này cũng hỗ trợ nhúng Mermaid trực tiếp trong Markdown.
3. **Mở PR riêng về `main` cho từng phần.** Trong PR, ghi phần đã hoàn thành và giả định cần đối chiếu. Rà soát theo các cặp ở Mục 4. Mỗi người cập nhật PR trong phạm vi mình phụ trách.
4. **Ghép báo cáo bằng PR cuối.** Sau khi các PR thành phần được ghép, Xuân Dương tạo nhánh `pa03/tong-hop` từ `main` và cập nhật `BAO-CAO-PA03.md`. Sửa đường dẫn ảnh theo vị trí của file tổng hợp. Ví dụ, `so-do/eer.png` trong phần mô hình quan niệm thành `02-mo-hinh-quan-niem/so-do/eer.png` trong bản ghép.

## 6. Triển khai sản phẩm thực tế

Đề PA03 yêu cầu tài liệu thiết kế. Kế hoạch dưới đây dành cho phần hiện thực đồ án **website quản lý một quán cà phê**, dựa trên chức năng CN-01–CN-15 và quy định QD-01–QD-12 trong proposal. Phân công ở Mục 1–5 áp dụng cho tài liệu PA03.

### 6.1. Phạm vi bản chạy được

| Nhóm chức năng | Phạm vi triển khai |
| --- | --- |
| **Bán hàng tại bàn · CN-01–CN-05, CN-12** | QR tĩnh dẫn đến đúng bàn. Khách xem món, đặt lần đầu, chờ phục vụ duyệt để mở lượt, gọi thêm vào cùng đơn, xem tiến độ, sửa/hủy theo điều kiện. Khách thuộc lượt cũ không được xem hoặc sửa đơn lượt mới. |
| **Pha chế và giao món · CN-06–CN-08** | KDS nhận món đã duyệt, cập nhật đang pha và pha xong, báo không thể phục vụ kèm lý do. POS xác nhận giao. Khách xem tiến độ và xử lý món không thể phục vụ theo QD-08. |
| **Thu tiền và đóng lượt · CN-09, CN-12** | Phục vụ thu toàn bộ hoặc tách hóa đơn theo món và số lượng. Ghi nhận tiền mặt hoặc chuyển khoản do phục vụ xác nhận. Giữ giá đã chốt, khóa thao tác sửa/gọi thêm khi hóa đơn đang chờ thu, giữ lượt mở khi còn nợ và đóng lượt khi đủ điều kiện. Xử lý riêng lượt rỗng hoặc toàn món hủy theo QD-10. |
| **Đăng nhập và quản trị · CN-10–CN-13** | Đăng nhập/đăng xuất theo vai trò. Quản lý dùng các màn hình cơ bản để chỉnh món/giá/tình trạng bán, cấu hình bàn/QR và cấp hoặc khóa tài khoản. Kiểm tra quyền trên API và khi tham gia kênh realtime. |
| **Tra cứu và doanh thu · CN-14–CN-15** | Làm sau khi luồng bán hàng đầu-cuối chạy được. Tra cứu đơn theo bàn, trạng thái và ngày tạo. Trang doanh thu dùng bộ lọc ngày và hai số tổng hợp theo giờ Việt Nam, gồm tổng tiền hóa đơn đã thu và số đơn trả hết. |

**Giản lược cho lần triển khai này.** Dùng bảng doanh thu cơ bản, một điểm triển khai cho web và API, QR bàn in sẵn và xác nhận chuyển khoản thủ công. VietQR động, biểu đồ nâng cao và cache thực đơn có thể bổ sung sau. Chuyển bàn, topping có cấu trúc, tích hợp máy in, kho, giao hàng, nhiều chi nhánh và cổng thanh toán nằm ngoài bản này. Ghi chú tự do trên dòng món vẫn hỗ trợ. Mọi giản lược ảnh hưởng đến kiến trúc, dữ liệu hoặc giao diện cần được phản ánh trong tài liệu PA03.

### 6.2. Công nghệ chọn từ proposal

| Thành phần | Lựa chọn cho đồ án | Cách dùng |
| --- | --- | --- |
| Web | React + TypeScript + Tailwind CSS | Một ứng dụng web responsive với các khu vực khách, POS, KDS và quản lý. Dùng `fetch` cho REST, `qrcode.react` cho QR bàn và `socket.io-client` cho cập nhật tiến độ. |
| Backend | Node.js + Express + TypeScript + Socket.IO | Một backend chia mô-đun. REST thực hiện thao tác và tải lại trạng thái. Socket.IO thông báo thay đổi sau khi lưu, ứng dụng tải lại khi kết nối lại. |
| Xác thực | JWT cho nhân viên và kiểm tra phiên phía server | API kiểm tra phân quyền. Đăng xuất hoặc khóa tài khoản phải vô hiệu hóa phiên. Khách không cần tài khoản, quyền truy cập gắn với lượt tham gia. |
| Dữ liệu | PostgreSQL + Prisma; Redis + ioredis | PostgreSQL lưu dữ liệu chính thức. Redis giữ yêu cầu đầu chờ duyệt với TTL. Lưu chính thức trong transaction trước khi dọn bản tạm và phát sự kiện sang KDS. |
| Môi trường | Docker Compose cho PostgreSQL và Redis; npm workspaces cho mã nguồn TypeScript | Chạy local bằng cấu hình mẫu và dữ liệu seed. Khi demo từ điện thoại, QR trỏ đến địa chỉ ứng dụng mà điện thoại mở được. Dùng HTTPS nếu triển khai trên Internet. |

Cấu trúc code đề xuất gồm `apps/web/` cho frontend, `apps/api/` cho backend và Prisma, `packages/contracts/` cho kiểu dữ liệu, mã lỗi và sự kiện dùng chung, cùng `docs/pa03/` cho báo cáo. Trong web, chia thư mục theo nhóm màn hình `customer`, `pos`, `kds` và `admin`. Trong API, chia theo `auth`, `catalog`, `service`, `billing` và `reports`.

### 6.3. Phân công code và đầu ra

| Thành viên | Phần thực hiện | Bàn giao và tự kiểm tra |
| --- | --- | --- |
| **Cao Xuân Dương** | Tạo khung workspace, API và kiểu dữ liệu dùng chung. Sở hữu luồng bàn/lượt, QR truy cập, yêu cầu đầu trong Redis, duyệt, gọi thêm, sửa/hủy, pha chế và giao món. Nối Socket.IO với POS, KDS và đúng lượt khách. | API mô-đun `service`, dữ liệu mẫu cho luồng chính, cấu hình chạy chung và tích hợp demo. Kiểm tra gửi hoặc duyệt lại không tạo trùng, yêu cầu chờ duyệt chưa xuất hiện ở KDS, đơn đã lưu mới phát sự kiện và khách lượt cũ không thấy đơn lượt mới. |
| **Nguyễn Hồ Quang Tiến** | Sở hữu schema Prisma, migration và seed. Viết API hóa đơn, phân bổ số lượng món, ghi nhận thanh toán, đóng lượt có thu tiền, tra cứu đơn và doanh thu. Phối hợp với Dương ở thao tác thay đổi trạng thái bàn/lượt. | Có thể dựng cơ sở dữ liệu từ đầu. API thanh toán kiểm tra món đã giao, giữ giá đã chốt, thu riêng không đóng lượt sớm, thu lại cùng yêu cầu không tạo khoản thu thứ hai, thu đủ mới đóng lượt và cộng đúng doanh thu. |
| **Từ Quốc Nghĩa** | Viết API đăng nhập/đăng xuất, tài khoản, phân quyền và quản trị thực đơn, bàn/QR. Làm giao diện đăng nhập nội bộ và Admin, gồm màn hình tra cứu/doanh thu dùng API do Tiến phụ trách. | Có tài khoản mẫu cho quản lý, phục vụ và pha chế. Kiểm tra nhân viên không vào được chức năng quản lý, phiên mất quyền khi đăng xuất hoặc khóa tài khoản, bàn còn lượt mở không bị ngừng dùng. |
| **Lê Hùng Thắng** | Làm giao diện khách, POS và KDS. Viết client API và kết nối Socket.IO cho ba luồng này. Màn hình POS xử lý duyệt, giao và thu tiền. Màn hình KDS có thao tác pha chế và báo không thể phục vụ. | Chạy màn hình với dữ liệu giả từ đầu rồi nối API thật. Kiểm tra QR → đặt món, hiển thị chờ duyệt, cập nhật pha chế/giao, chọn một phần số lượng khi thanh toán và trạng thái kết nối lại. |

**Ranh giới giữa hai phần dễ đụng nhau.** Nghĩa phụ trách cấu hình danh mục bàn và mã QR trong Admin. Dương phụ trách dùng QR để truy cập bàn và xử lý lượt phục vụ. Tiến phụ trách xác nhận khoản thu và đóng lượt có thu tiền trong cùng transaction. Dương phụ trách kết thúc lượt rỗng hoặc toàn món hủy theo QD-10. Tiến là đầu mối thêm và hợp nhất migration, còn từng chủ mô-đun ghi rõ thay đổi dữ liệu mình cần trong PR.

### 6.4. Làm song song và tích hợp

1. **Dùng chung một hợp đồng tối thiểu từ đầu.** Từ proposal, cả nhóm thống nhất tên và ý nghĩa của mã bàn, mã lượt, mã yêu cầu, đơn, dòng món, hóa đơn, vai trò, trạng thái, số tiền VND và sự kiện cập nhật. Ở điểm giao giữa hai mô-đun, ghi request, response và một ví dụ dữ liệu. Dương đưa bản hợp đồng ban đầu vào `packages/contracts/`. Khi còn điểm mở, ghi giả định và tiếp tục phần độc lập.
2. **Dùng dữ liệu giả để chạy từng phần.** Thắng dựng ba giao diện từ dữ liệu giả. Nghĩa dựng Admin, endpoint và quyền riêng, dùng phản hồi giả cho phần doanh thu. Tiến kiểm tra thanh toán từ đơn đã giao được seed sẵn. Dương thử luồng QR đến giao món với thực đơn và người dùng mẫu. Mỗi người mở PR theo mô-đun mình sở hữu.
3. **Tích hợp luồng bán hàng đầu-cuối trước.** Nối QR → gửi yêu cầu → duyệt → KDS → giao → thanh toán → đóng lượt. Ưu tiên hoàn thành luồng này rồi bổ sung quản trị, tra cứu và doanh thu đầy đủ.
4. **Nghiệm thu trên cùng một bộ dữ liệu.** Seed một bàn, hai món và đủ ba vai trò nội bộ. Khách đặt hai ly cùng giá. Phục vụ duyệt, pha chế cập nhật, phục vụ giao và thu riêng một ly. Kiểm tra lượt vẫn mở, sau đó thu nốt và kiểm tra bàn trống. Chạy thêm các tình huống đổi giá, gửi trùng, sai quyền, yêu cầu hết hạn và thu trùng. Đối chiếu TC-04, TC-05, TC-10, TC-11, TC-13 và TC-17–TC-19.

**Đầu ra của phần sản phẩm** gồm mã nguồn chạy được, migration và seed, `.env.example`, hướng dẫn chạy trong `README.md`, tài khoản demo và kịch bản nghiệm thu. Chốt nhà cung cấp triển khai khi có yêu cầu về đường dẫn demo hoặc hạ tầng của học phần.

## Tài liệu đối chiếu

- `PA03.pdf`, phần giới thiệu và Mục 1–4.2.
- `18-24120137-24120292-24120389-24120463.md`, Mục 1, 2, 3.1.1, 3.1.2, 4.2, 4.3 và 4.4.
