# Quy tắc phát triển và nghiệm thu website

Áp dụng cho người phát triển, người review và trợ lý AI trong repo này. Dùng với website tĩnh, ứng dụng có API và hệ thống full-stack. Đối chiếu phạm vi và tính năng với tài liệu yêu cầu hiện hành, cách chạy với README. Các mục về tài khoản, upload, thanh toán, lịch và thông báo áp dụng khi dự án có tính năng tương ứng. Khi làm bài CSC13008, đọc thêm checklist của mốc đang làm.

## 1. Chốt yêu cầu và luồng người dùng trước khi làm

- [ ] Đọc tài liệu yêu cầu, tiêu chí nghiệm thu và danh sách lỗi phải tránh. Gán mã cho từng luồng, quy tắc nghiệp vụ và lỗi cần sửa. Ghi từng mục dưới dạng hành vi quan sát được và kiểm tra lại trên các màn hình liên quan.
- [ ] Mỗi luồng ghi vai trò, mục tiêu, điểm vào, dữ liệu cần có, thao tác, kết quả nhìn thấy và bước tiếp theo. Ghi nhánh thất bại và cách tiếp tục nếu hành động có thể thất bại. Mọi bước trong phạm vi đều đi được bằng liên kết hoặc nút thật trong website.
- [ ] Xác định tính năng trong và ngoài phạm vi theo thời gian, nguồn lực và yêu cầu. Đối chiếu chữ, hình, control và hành vi với phạm vi đã chốt. Bỏ các trường, nút hoặc màn hình gợi ý tính năng ngoài phạm vi. Ghi nguồn và tác động của quyết định thay đổi phạm vi.
- [ ] Dùng một kịch bản dữ liệu xuyên suốt. Kiểm tra ID, người dùng, danh sách mục, số lượng, đơn giá, tổng tiền, trạng thái, lịch và quyền xem ở từng lần chuyển màn hình. Khi một mục bị hủy, xác định mục nào đổi trạng thái, lý do người dùng thấy và cách tổng tiền cập nhật.
- [ ] Viết phần mô tả màn hình theo câu hỏi người dùng cần trả lời và hành động họ có thể làm tiếp. So nội dung mô tả với bản mở trên trình duyệt. Dùng dữ liệu mẫu hợp lý, bao gồm ít nhất một giá trị dài và các trường hợp biên liên quan.
- [ ] Dùng tên, trạng thái và nhãn hành động nhất quán. Với mỗi hành động bị khóa theo nghiệp vụ, hiển thị điều kiện hoặc lý do ngay tại chỗ. Kiểm tra cả trạng thái bị khóa trước điều kiện và trạng thái thao tác được sau điều kiện.
- [ ] Kiểm tra nguồn và quyền sử dụng ảnh, font, icon hoặc nội dung bên ngoài. Ghi thông tin nguồn/quyền sử dụng trong tài liệu của dự án, ví dụ `SOURCES.md`. Dùng tài sản phù hợp với yêu cầu dự án và có quyền sử dụng rõ ràng. Nếu dự án cấm ảnh nhận diện người thật, áp dụng trên toàn bộ màn hình và dữ liệu seed.

Ví dụ một dòng truy vết yêu cầu cho website bán hàng.

| Mã | Vai trò và thao tác | Kết quả cần quan sát | Bằng chứng cần có |
| --- | --- | --- | --- |
| F02 | Khách xác nhận giỏ có hai sản phẩm | Trang chi tiết đơn hiển thị đúng ID, hai sản phẩm, số lượng và tổng đã gửi | URL seed mở trực tiếp, kết quả chạy luồng từ giỏ và tên test API nếu có |

## 2. Giao diện, điều hướng và khả năng tiếp cận

- [ ] Ưu tiên bố cục đọc và thao tác được từ màn nhỏ. Dùng **360, 768 và 1280 CSS px** làm bộ kích thước mặc định để kiểm tra hoặc dùng ma trận thiết bị đã chốt. Kiểm tra từng route ở cả chiều rộng hẹp lẫn rộng, kể cả trang có form, lịch, bảng, badge, ảnh, cửa sổ chat hoặc thanh thao tác cố định.
- [ ] Trang không có cuộn ngang ngoài ý muốn, cắt chữ, chồng vùng bấm hoặc vùng cuộn lồng làm mất thông tin cần để hoàn thành bước. Nếu bảng thực sự cần cuộn riêng, cho thấy cách cuộn và giữ dữ liệu quan trọng tiếp cận được theo thiết kế. Với lịch hoặc inbox, thử tên dài, nhãn thời gian và badge nhiều từ ở cả 360 và 1280 px.
- [ ] Tại 360 px, lấy chiều cao 44 px cho nút và liên kết đứng riêng làm mốc kiểm tra. Thử Tab, Shift+Tab, Enter và Space theo hành vi chuẩn của control. Giữ thứ tự focus hợp lý và trạng thái focus dễ nhìn. Các thông báo trạng thái cần có chữ hoặc biểu tượng kèm mô tả phù hợp, kể cả khi màu nền thay đổi.
- [ ] Dùng HTML ngữ nghĩa, có `lang`, tiêu đề trang phù hợp, các landmark như `main`, `nav` khi cần, một `h1` chính và thứ tự heading hợp lý. Dùng liên kết có đích thật để điều hướng, nút để thực hiện hành động, nhãn hiển thị cho input. Ảnh có alt đúng mục đích hoặc alt rỗng nếu chỉ trang trí. Kiểm tra chữ và control đủ tương phản, kể cả trạng thái lỗi.
- [ ] Dùng nhãn cho biết ai thực hiện việc gì, đặc biệt tại bước bàn giao giữa các vai trò. Xóa link rỗng, CTA dẫn ngõ cụt và control đổi vai trò dùng riêng cho demo. Dùng cùng hệ phân cấp chữ, khoảng cách, nhãn và trạng thái cho các phần tương đương.
- [ ] Chạy HTML validator trên HTML của màn hình thực tế. Với app render bằng JavaScript, kiểm HTML sau render thay vì chỉ kiểm HTML khung. Sửa lỗi HTML và lỗi Console/Network ảnh hưởng luồng. Thử tải thẳng trang, reload và chuyển màn hình qua Back/Forward.
- [ ] Nếu bàn giao prototype tĩnh để mở từ thư mục, dùng liên kết đường dẫn tương đối đến file và giữ nội dung, điều hướng chính hoạt động khi tắt JavaScript. Nếu bàn giao SPA, cấu hình route fallback hoặc hash route theo môi trường deploy. Kiểm thử bản build đúng cách người nhận sẽ mở.

## 3. Routes, đăng nhập và dữ liệu trên giao diện

- [ ] Với dự án nhiều trang hoặc route động, lập bảng Routes. Mỗi dòng có **URL mở được**, vai trò, bước phục vụ, API liên quan và điều kiện dữ liệu. Dùng ID có sẵn trong seed cho màn chi tiết. Với route sinh sau một bước, ghi bước tạo, cách lấy URL và màn hình giải thích khi mở trước điều kiện.
- [ ] Với mỗi route thực tế, dán URL vào tab mới, reload sau đăng nhập và thử Back/Forward. Trang lấy dữ liệu của đúng ID qua URL hoặc nguồn dữ liệu có thể khôi phục. Route lạ có màn 404. Route thiếu dữ liệu, thiếu quyền hoặc chưa tới bước có thông báo và đường tiếp tục phù hợp.
- [ ] Nếu có tài khoản, quản lý phiên ở một nơi, có trang mặc định theo vai trò, đăng xuất xóa phiên và dữ liệu riêng tư trong cache. Khi mở trang bảo vệ lúc chưa đăng nhập, chuyển tới đăng nhập và quay lại URL nội bộ đã định mở nếu tài khoản có quyền. Khi phiên hết hạn, hiển thị lý do và yêu cầu đăng nhập lại. Khi có phiên nhưng thiếu quyền, xử lý theo hợp đồng mà app đã chốt.
- [ ] Với app dùng API, lấy dữ liệu nghiệp vụ từ API. Dữ liệu mẫu nằm ở fixture/seed/mock. Mỗi màn tải dữ liệu có trạng thái **loading, success, empty khi phù hợp, error và Retry**. Khi Retry thành công, dữ liệu xuất hiện ngay trong trang. Thử dữ liệu rỗng trong cả danh sách lồng. Tránh request lặp khi đang chờ, response cũ ghi đè response mới và vòng lặp tự gọi lại.
- [ ] Sau khi tạo/sửa/hủy, cập nhật màn hình theo kết quả API bằng cách cập nhật dữ liệu hoặc tải lại phần liên quan. Giữ ID và tập dữ liệu chính xác khi di chuyển giữa màn hình. Với auth Bearer, gắn header qua lớp gọi API chung cho các request đã đăng nhập theo contract. Chỉ gửi thông tin phiên đến đích đã định.

Ví dụ bảng dùng để nghiệm thu từ seed.

| URL mở trực tiếp | Vai trò | Bước | API | Điều kiện |
| --- | --- | --- | --- | --- |
| `/orders/ORD-1002` | Khách sở hữu đơn | F02 | `GET /api/orders/ORD-1002` | Có trong seed |
| `/checkout/session/TEST-SESSION-01` | Khách sở hữu phiên | F03 | `GET /api/checkout/session/TEST-SESSION-01` | ID minh họa. Khi chạy, lấy URL thật từ bước tạo phiên. Trước bước đó, hiển thị hướng dẫn quay về đơn |

## 4. Form và xử lý lỗi

- [ ] Ghi kiểu dữ liệu, trường bắt buộc, giới hạn và điều kiện liên quan trong contract hoặc đặc tả form. Kiểm tra ở giao diện trước khi gửi để phản hồi nhanh. Máy chủ kiểm tra lại các giá trị nhận được.
- [ ] Sau lần gửi đầu tiên, đặt thông báo cạnh đúng trường sai. Liên kết lỗi với input qua cơ chế truy cập phù hợp, ví dụ `aria-describedby` và `aria-invalid`. Đưa lỗi theo trường từ API về đúng input, đồng thời hiển thị lỗi cấp form khi cần. Dùng thông báo cho biết người dùng có thể sửa điều gì.
- [ ] Giữ dữ liệu đã nhập khi validation hoặc request lỗi, trừ trường hợp có yêu cầu bảo mật cụ thể. Trong lúc gửi, chỉ nhận một lần submit và báo trạng thái. Mở lại thao tác khi request kết thúc. Xác nhận thành công bằng dữ liệu thực mà server đã lưu.
- [ ] Kiểm tra chuỗi rỗng, giới hạn độ dài, giá trị biên, lỗi từng trường từ server, lỗi chung, nhập lại sau lỗi và bấm gửi hai lần. Nếu có upload, kiểm trước loại/kích thước file ở client và hiển thị giới hạn ngay cạnh input.

## 5. API contract và mock

Áp dụng nếu có API. Nhóm sở hữu contract và duyệt nó trước khi giao việc triển khai endpoint.

1. Tạo hoặc cập nhật `docs/api/README.md` với base path, cách xác thực, bảng mã HTTP, **một cấu trúc lỗi chung**, và bảng mọi endpoint gồm method, path, role và file đặc tả. Dùng một file cho mỗi resource hoặc cách tổ chức tương đương đã chốt.
2. Với từng endpoint, ghi quyền theo vai trò và tài nguyên, path/query/body, kiểu dữ liệu, trường bắt buộc/tùy chọn, giới hạn, điều kiện trạng thái, response thành công và lỗi có thể xảy ra. Nêu cách xử lý trường lạ. Mô tả tác động lưu trữ và hành vi khi gửi lại nếu có.
3. Viết ít nhất một cặp request/response có thể chạy cho mỗi endpoint. Bổ sung case từ chối cho quy tắc quan trọng. Dùng token placeholder, ID seed thật hoặc request tạo dữ liệu trước. Mỗi ví dụ hoặc nhóm ví dụ ghi rõ trạng thái đầu và thứ tự chạy. Kiểm tra mã HTTP, trường response và giá trị quyết định nghiệp vụ.
4. Commit contract của endpoint và ghi nhận review **trước prompt đầu tiên nhờ AI triển khai endpoint đó**. Với công việc có mock, triển khai mock theo bản đã duyệt, chạy ví dụ và commit mock trước khi giao kết nối UI. Với backend thật, viết test quy tắc trước khi giao code theo mục 8.
5. Bất kỳ thay đổi nào đến contract đã công bố đều có ngày, nội dung và lý do trong `## Changes`, được review và commit trước phần code dùng phiên bản mới. Nếu thiếu endpoint hoặc case, ghi rõ thiếu gì, quay lại duyệt contract rồi giao prompt triển khai mới.
6. Có thể vận hành mock với dữ liệu seed và các chế độ `normal`, `slow`, `error` và `empty`. Ghi method/path/status để đối chiếu hành vi mà không lưu dữ liệu nhạy cảm. Kiểm Retry sau khi mock trở về normal và kiểm token demo còn dùng được qua lần đổi chế độ nếu môi trường kiểm tra khởi động lại mock.
7. Kiểm tra hai chiều. Mọi request app thực sự gửi đều có trong contract. Mọi ví dụ contract đều chạy đúng trên mock và trên API thật ở giai đoạn tương ứng. Giữ nguyên giao diện tích hợp khi thay mock bằng server thật, hoặc thực hiện thay đổi qua quy trình contract.
8. Với app cùng origin, gọi đường dẫn tương đối như `/api/orders` và cấu hình proxy ở môi trường dev, preview và triển khai. Nếu kiến trúc yêu cầu API khác origin, lấy URL theo môi trường và khai báo origin được phép. Đưa mọi định tuyến, cài đặt và cách chạy vào tài liệu bàn giao.

Quy ước ví dụ cho API có xác thực. Dự án chốt chính xác mã theo contract.

| Tình huống | Phản hồi thường dùng |
| --- | --- |
| Body, path, query sai hoặc JSON hỏng | `400`, kèm lỗi theo trường nếu xác định được |
| Thiếu phiên hoặc phiên không hợp lệ | `401` |
| Đã đăng nhập nhưng thiếu quyền | `403`, hoặc `404` nếu contract yêu cầu che việc tài nguyên tồn tại |
| Tài nguyên không tồn tại | `404` |
| Xung đột trạng thái hoặc điều kiện nghiệp vụ chưa thỏa | `409` |
| File vượt giới hạn | `413` hoặc `400` theo contract |

## 6. Backend và tính nhất quán dữ liệu

- [ ] Server có một lớp đọc/kiểm tra cấu hình, tách route, middleware, nghiệp vụ và truy cập dữ liệu theo quy mô codebase. Lưu schema hoặc migrations cùng repo. Dùng lockfile, cấu hình kết nối qua môi trường và tài liệu lệnh cài, test, seed, start.
- [ ] Seed cho môi trường demo/test phải chạy được từ DB rỗng và chạy lại cho trạng thái nhất quán. Có người dùng đủ vai trò, người cùng vai trò nhưng khác chủ sở hữu, dữ liệu cho route chi tiết và tình huống lỗi cần thiết. Với logic phụ thuộc ngày giờ, test kiểm soát được đồng hồ và múi giờ. Kiểm dữ liệu đã tạo vẫn còn sau khi restart mà không seed lại.
- [ ] Kiểm kiểu, trường bắt buộc, giới hạn của body/path/query trước khi dùng. Chỉ ghi các trường được cho phép. Xử lý JSON hỏng qua error handler chung. Phản hồi lỗi có cấu trúc ổn định và không lộ stack trace, token hoặc thông tin kết nối.
- [ ] Chuyển từng quy tắc nghiệp vụ thành bảng **ai thực hiện | điều kiện trước | chuyển trạng thái | thay đổi đi kèm | phản hồi khi từ chối**. Máy chủ kiểm tra quy tắc khi thao tác được gọi trực tiếp qua API. Khi từ chối, dữ liệu và tác vụ liên quan giữ nguyên theo contract.
- [ ] Nếu có giá hoặc tiền, tính số tiền trên server từ dữ liệu được lưu và chính sách làm tròn đã chốt. Nếu có lịch, hạn mức hoặc tài nguyên dùng chung, kiểm lại điều kiện tại lúc xác nhận và dùng cơ chế nhất quán của DB để hai request đồng thời không cùng chiếm một tài nguyên. Giải phóng đúng khi hủy và kiểm xung đột khi đổi lịch.
- [ ] Khi các thay đổi phải đi cùng nhau, dùng transaction hoặc cơ chế tương đương phù hợp với hệ thống. Xác định hành vi khi request gửi lại, mất kết nối hoặc chỉ thực hiện được một phần. Các tác vụ tiền, ghi nhận, phân công hoặc thông báo cần tránh nhân đôi.
- [ ] Nếu có thanh toán, thử sandbox cả thành công, thất bại, hủy và gửi lại kết quả. Xác nhận trạng thái trả tiền ở server bằng cơ chế chính thức của cổng, đối chiếu giao dịch và số tiền với dữ liệu của server. Chỉ chuyển trạng thái sau xác nhận hợp lệ và điều kiện nghiệp vụ tại thời điểm ghi nhận. Có cách xử lý trạng thái khi cổng và ứng dụng báo kết quả ở hai thời điểm khác nhau.
- [ ] Nếu có nhắc lịch hoặc email, lưu thời điểm gửi, đích, trạng thái gửi và liên kết với tài nguyên. Test với mail catcher hoặc kênh test. Kiểm người nhận và nội dung, chạy lại tác vụ để kiểm tránh gửi lặp và kiểm hành vi khi điều kiện gửi đã bị hủy.

## 7. Bảo vệ ứng dụng theo tính năng

| Phạm vi | Quy tắc triển khai | Tiêu chí kiểm tra trên hệ thống của nhóm |
| --- | --- | --- |
| Truy vấn | Dùng tham số, query builder hoặc ORM/ODM theo cách an toàn. Kiểm trường sort/filter theo danh sách cho phép | Ràng buộc kiểu và phạm vi, dữ liệu trả về đúng bộ lọc, input không hợp lệ được xử lý theo contract |
| Cấu hình và secret | Khai báo mọi biến cần thiết trong `.env.example` bằng placeholder hoặc giá trị demo vô hại. Dùng biến môi trường hoặc kho bí mật. Báo lỗi khi thiếu secret bắt buộc | Kiểm thay đổi theo phạm vi và lịch sử cần bàn giao. Kiểm ứng dụng từ chối khởi động khi thiếu secret bắt buộc. Loại secret khỏi prompt, log, build và gói nộp |
| Đăng nhập | Băm mật khẩu bằng thư viện phù hợp. Với JWT, dùng thư viện xác minh chữ ký, thuật toán cho phép và hạn dùng. Lấy vai trò từ danh tính đã xác thực. Viết rõ cách lưu/xóa phiên và lý do | Đăng nhập đúng hoạt động. Thông báo chung cho tài khoản không tồn tại và mật khẩu sai. Phiên thiếu, hết hạn hoặc không hợp lệ bị từ chối. Đăng xuất xóa phiên ở client |
| Quyền theo vai trò và dữ liệu | Kiểm quyền ở server trên từng loại hành động và từng tài nguyên. Lọc danh sách theo quyền. Ràng buộc trường role và owner theo nguồn tin cậy | Dùng tài khoản chủ sở hữu, tài khoản cùng vai trò khác chủ và tài khoản khác vai trò. Kiểm cả đọc, ghi, list và mở file. Khi bị từ chối, dữ liệu giữ nguyên |
| Origin | Ưu tiên cùng origin khi kiến trúc hỗ trợ. Với cross-origin, chỉ cho phép origin cần thiết theo cấu hình | Origin được phép hoạt động và origin ngoài danh sách không nhận quyền truy cập qua CORS |
| Upload | Giới hạn kích thước khi đọc, kiểm loại nội dung theo dữ liệu thực, tự tạo tên hoặc key lưu. Lưu ngoài source, kiểm quyền khi phục vụ, trả đúng content type và dọn file bị từ chối | File hợp lệ lưu và mở đúng quyền. File sai loại hoặc vượt giới hạn bị từ chối mà không để lại bản lưu. Đích lưu do server quyết định |
| Triển khai công khai | Dùng HTTPS, cấu hình cookie phù hợp nếu dùng cookie, bảo vệ thao tác ghi theo cơ chế phiên. Encode dữ liệu hiển thị và xử lý an toàn nội dung người dùng được phép định dạng | Kiểm ở cấu hình triển khai thật, kể cả luồng phiên và nội dung từ người dùng. Tách môi trường demo, test và production |

## 8. Test, review và lịch sử Git

- [ ] Với quy tắc quan trọng, viết test tích hợp đi qua HTTP hoặc đường vào thật của hệ thống. Gắn mã quy tắc với tên test. Với những dự án yêu cầu test-first, chạy test và xác nhận **đỏ đúng lý do**, commit test trước khi giao triển khai, rồi chạy lại đến khi xanh.
- [ ] Mỗi quy tắc quan trọng cần ca được phép và ca bị từ chối, có kiểm tra giá trị/trạng thái sau đó. Test từ chối phải phân biệt việc kiểm quyền thực sự với endpoint chưa tồn tại. Đưa request hợp lệ tới cùng endpoint vào test hoặc kiểm thử liên quan.
- [ ] Test dùng DB trống hoặc fixture độc lập theo cách dự án ghi rõ. Chuẩn bị trạng thái bằng dữ liệu test hoặc API. Nếu yêu cầu kiểm trong môi trường giới hạn mạng, test mặc định dùng dịch vụ test nội bộ hoặc bản thay thế phù hợp. Lưu riêng kết quả kiểm sandbox theo luồng khi cần.
- [ ] Sau mỗi prompt, kiểm tra diff và chạy các test liên quan. Khi prompt chỉ giao frontend, kiểm `git diff -- docs/api mock`. Khi prompt chỉ giao triển khai backend, kiểm `git diff -- server/test docs/api` và đường dẫn seed của dự án. Xem cả diff staged hoặc giữa hai commit nếu thay đổi đã được stage/commit.
- [ ] Giữ nguyên assertion, seed và contract làm mốc kiểm tra trong tác vụ triển khai. Khi yêu cầu thật sự đổi, ghi lý do vào tài liệu và review thay đổi test/contract trước khi cập nhật code. Kiểm tra suite không còn `.skip`, `.only`, TODO hoặc case bị bỏ sót trong phạm vi bàn giao.
- [ ] Commit nhỏ theo endpoint, resource, quy tắc hoặc bước của luồng. Có commit mốc trước mỗi prompt triển khai nếu quy trình nộp yêu cầu. Dùng thông điệp nêu hành vi thay đổi. Giữ lịch sử theo thứ tự công việc thực tế, đúng người thực hiện. Tránh squash, rebase hoặc force-push làm mất bằng chứng thứ tự khi lịch sử là tiêu chí chấm.
- [ ] Nếu dự án yêu cầu đồng đội review, ghi người review và tham chiếu PR, issue hoặc commit để nối contract, test và phần triển khai. Review tính đúng của đầu vào, sai số dữ liệu, quyền, state và hành vi khi lỗi.

## 9. Giao việc cho AI và lưu bằng chứng

- [ ] Cập nhật file rules này theo stack, cách chạy và quy ước thực tế của repo. Giữ quy tắc dùng chung. Ghi rõ quyết định riêng của dự án và phạm vi file được sửa. Dùng quy trình xin duyệt dependency mới khi dự án yêu cầu.
- [ ] Dùng một prompt cho một bước, endpoint hoặc nhóm nhỏ có cùng mục tiêu. Ghi mã yêu cầu, file contract đã duyệt, hành vi phải đạt, file được sửa, file tham chiếu cần giữ nguyên và lệnh hoặc ca kiểm. Tách prompt viết test, mock và triển khai theo thứ tự đã chốt. Loại dữ liệu nhạy cảm khỏi prompt từ lúc soạn.
- [ ] Ghi kết quả quan sát được, lệnh hoặc ca đã chạy và lỗi thực tế phát hiện trong quá trình nghiệm thu.
- [ ] Chỉ xác nhận một tiêu chí đã đạt sau khi có bằng chứng tương ứng. Nếu kiểm chưa chạy, ghi **chưa kiểm**. Nếu kiểm thất bại, ghi tình huống và kết quả. Nếu dự án yêu cầu báo cáo tự chấm, mỗi dòng gồm tiêu chí, điểm, vị trí bằng chứng và phần còn thiếu. Tổng điểm phải trùng với tổng ghi trên gói nộp nếu có quy ước đặt tên.

## 10. Nghiệm thu từ bản bàn giao

| Hạng mục | Cách kiểm | Bằng chứng |
| --- | --- | --- |
| Luồng và nội dung | Đi từ điểm vào đến kết quả cuối theo từng vai trò. Đối chiếu ID, trạng thái, giá, điều kiện và danh sách lỗi cần kiểm trong kế hoạch nghiệm thu | Mã luồng, URL, thao tác, expected/actual |
| Routes và auth | Mở thẳng từng URL seed, reload, Back/Forward, URL lạ, chưa đăng nhập, hết phiên và sai quyền | Bảng Routes đã thử, kết quả theo vai trò |
| Responsive và semantics | Mở từng route tại ba kích thước, thử nội dung dài, phím Tab và các lớp phủ. Kiểm HTML render và Console | Ảnh theo route/width nếu cần, HTML check, log lỗi |
| API và forms | Chạy mọi ví dụ trên backend tương ứng. Thử normal/slow/error/empty, Retry, lỗi theo trường và submit đang chờ | Request/response, log đối chiếu contract, kết quả test |
| Nghiệp vụ và dữ liệu | Chạy test HTTP, seed từ DB rỗng và chạy lại. Đi luồng trên API thật rồi restart và đọc lại dữ liệu | Tên test theo mã, lệnh chạy, bản ghi đọc lại |
| Tính năng tùy dự án | Chạy kiểm quyền, upload, thanh toán sandbox và email nội bộ nếu áp dụng | Checklist, tên test và trạng thái quan sát |
| Bản cuối | Cài từ lockfile trong môi trường sạch, build, chạy đúng chế độ triển khai/nộp, kiểm tài nguyên và bản ghi hướng dẫn. Mở lại chính gói bàn giao để đối chiếu với commit cuối | SHA và kết quả chạy từ bản đóng gói |

Khi bàn giao ứng dụng cho người khác chạy, ghi phiên bản công cụ, lệnh cài/test/build/start, biến môi trường, vai trò thử, URL thật, dữ liệu mẫu và mục chưa hoàn thành. Website công khai kiểm thêm tài nguyên, liên kết và hiển thị ở môi trường thực. Khi dự án yêu cầu tìm kiếm hoặc chia sẻ, kiểm tiêu đề, metadata và hành vi lập chỉ mục theo mục đích của từng route.

## Mẫu prompt triển khai một thay đổi

Điền thông tin cho tác vụ cần triển khai.

```text
Thực hiện [mã bước] cho [vai trò] trong [phạm vi file].
Dùng endpoint theo [file contract + commit đã duyệt].
Điều kiện ban đầu và kết quả cần thấy: [trạng thái, dữ liệu, thao tác và kết quả].
Giữ contract, mock, test và seed theo baseline đã duyệt, trừ phần được giao sửa rõ trong prompt.
Nếu phát hiện thiếu endpoint hoặc sai khác tài liệu, ghi vị trí và ca bị ảnh hưởng để nhóm xử lý ở tác vụ contract.
Chạy [lệnh test] và kiểm [URL seed, vai trò, trạng thái dữ liệu, độ rộng nếu liên quan].
Báo file đã sửa, kết quả test thực tế và phần còn vướng.
```
