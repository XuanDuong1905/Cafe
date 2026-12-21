# Rà soát G18 Coffee theo AGENTS.md và PA04

Bản rà soát là thư mục làm việc của nhánh `develop` trên nền commit `574a67c`. Tôi dùng [AGENTS.md](../AGENTS.md) để kiểm quy trình và [PA01](../docs/pa1_proposal.md), [PA02](../docs/pa2.md), [PA03](../docs/pa3.md), [PA04](../docs/pa4.md) để đối chiếu nghiệp vụ. Tôi chọn PA04 làm mốc nghiệm thu vì đây là tài liệu kiểm thử mới nhất trong repo. Commit `04410e6` ghi nhận một thay đổi nghiệp vụ thanh toán sau giai đoạn thiết kế. Nhóm cần xác nhận bộ quy tắc dùng để chấm vì PA01–PA04 vẫn mô tả quy tắc trước thay đổi.

## Kết luận

**Bản hiện tại chưa đủ điều kiện để xác nhận đạt PA04.** Ứng dụng có các khu vực khách, phục vụ, pha chế và quản lý. Hai sai lệch ảnh hưởng trực tiếp đến tiền và trạng thái đơn là chốt/tách hóa đơn và xử lý món báo hết. PA04 liệt kê 27 ca, gồm 10 ca đặc tả chi tiết. Tài liệu ghi các ô `Passed` được điền khi biên soạn và phần kết quả quan sát vẫn là “Chưa thực thi”. [PA04, mục tổng hợp](../docs/pa4.md#phụ-lục-a--kế-hoạch-kiểm-thử)

## Sai lệch nghiệp vụ và giao diện

| Mã | Ưu tiên | Hành vi yêu cầu và hiện trạng | Bằng chứng |
| --- | --- | --- | --- |
| F01 | P0 | PA04 yêu cầu chốt hóa đơn chờ thu, khóa gọi thêm/sửa/hủy khi chờ, mở lại trước thu và tách theo món/số lượng. POS hiện thu toàn bộ bằng một thao tác. API chỉ nhận phân bổ đủ toàn bộ và ghi thu, kết thúc lượt trong một transaction. Ảnh hưởng `TC-TT-02/03/07/08` và phần thu nhiều ngày của `TC-QT-02/07`. | [PA04](../docs/pa4.md#phụ-lục-b--truy-vết-yêu-cầu-và-thuật-ngữ), [POS](../apps/web/src/areas/pos/POS.tsx#L325), [Billing](../apps/api/src/modules/billing/service.ts#L244) |
| F02 | P0 | `QD-08` yêu cầu báo hết chuyển sang chờ khách xử lý, chặn chốt tiền và chỉ loại tiền khi khách xác nhận hủy. Khách đã thấy lý do và nút xác nhận hủy. Backend loại `UNAVAILABLE` khỏi tổng ngay và có thể thu các món còn lại đã giao. Ảnh hưởng `TC-KH-06`, `TC-PC-02` và `TC-TT-07`. | [PA01](../docs/pa1_proposal.md#quy-định-nghiệp-vụ), [Tổng tiền](../apps/api/src/shared/order-totals.ts#L29), [Billing](../apps/api/src/modules/billing/service.ts#L244) |
| F03 | P1 | POS có nút từ chối yêu cầu đầu và gọi API hủy. Màn phục vụ thiếu ô lý do. Sau khi bản ghi tạm bị xóa, màn khách đọc lại qua API nhận lỗi chung hết hạn/đã xử lý. `TC-TT-05` yêu cầu khách nhận lý do từ chối. | [POS](../apps/web/src/areas/pos/POS.tsx#L250), [Service](../apps/api/src/modules/service/service.ts#L403) |
| F04 | P1 | Nút giao cập nhật ngay. `TC-PC-01` yêu cầu bước kiểm đúng bàn/món và cho đóng xác nhận khi phát hiện nhầm. `QD-07` cho phục vụ hỗ trợ hủy món ở trạng thái cho phép. POS chưa có thao tác hỗ trợ hủy dòng dù service đã có nhánh quyền cho phục vụ. | [PA04](../docs/pa4.md), [POS](../apps/web/src/areas/pos/POS.tsx#L286), [Service](../apps/api/src/modules/service/service.ts#L810) |
| F05 | P1 | Tra cứu có lọc ngày tạo, bàn và trạng thái cùng hộp thoại chi tiết. Thiếu bộ lọc mã đơn theo `CN-14` và `TC-QT-06`. | [Admin](../apps/web/src/areas/admin/Admin.tsx#L470), [Reports router](../apps/api/src/modules/reports/router.ts#L43) |
| F06 | P1 | Mở URL bảo vệ khi chưa đăng nhập thì form hiện tại chính URL đó. Trang `/login` chuyển theo vai trò. HTTP 401 xóa phiên, nhưng form thiếu thông báo hết phiên. Mục 3 cần chuyển đến đăng nhập, giữ URL nội bộ được phép và giải thích lý do khi phiên hết hạn. | [App](../apps/web/src/App.tsx#L57), [API client](../apps/web/src/lib/api.ts#L100) |
| F07 | P1 | Danh sách bàn được tải ở request riêng khi mount. Nút “Tải lại” gọi hàm tải thực đơn/lượt, nên chưa thử lại request lấy danh sách bàn. Form quản trị có lỗi cấp form và thiếu ánh xạ lỗi API về từng trường. | [Menu](../apps/web/src/areas/customer/Menu.tsx#L57), [Nút tải lại](../apps/web/src/areas/customer/Menu.tsx#L336), [Admin](../apps/web/src/areas/admin/Admin.tsx#L677) |

P0 ảnh hưởng kết quả nghiệm thu lõi. Chốt phạm vi và điều kiện đạt cho P0 trước các thay đổi khác.

### Quyết định nghiệm thu cho Task 01

**Phương án đưa ra review** — Dùng `QD-08` đến `QD-11` của PA01 và các ca tương ứng trong PA04 cho cả F01 và F02. Cách xử lý hiện có từ `04410e6` là kết quả baseline để đối chiếu. Chọn PA04 vì đây là mốc nghiệm thu hiện có của nhóm. [Quy định nghiệp vụ PA01](../docs/pa1_proposal.md#quy-định-nghiệp-vụ) · [Ca kiểm thử PA04](../docs/pa4.md#21-danh-sách-các-test-case)

| Quy tắc | Hành vi cần đạt | Ca kiểm |
| --- | --- | --- |
| `QD-08` — Món không thể phục vụ | Pha chế nhập lý do và chuyển món đang chờ hoặc đang pha sang chờ xử lý. Khách thấy đúng món và lý do. Cả chốt toàn bộ và chốt riêng đều bị khóa đến khi khách xác nhận hủy. Lúc đó mới loại tiền món. Món thay thế được ghi theo một lần đặt mới. | `TC-KH-06`, `TC-PC-02`, `TC-TT-07` |
| `QD-09` — Tổng và phân bổ | Tổng là số lượng nhân đơn giá đã chốt của các dòng chưa hủy. Số còn phải thu trừ các khoản đã thu. Mỗi đơn vị món chỉ được phân bổ vào một hóa đơn đang chờ hoặc đã thu. Giữ lịch sử món đã trả. | `TC-TT-02`, `TC-TT-03`, `TC-TT-07`, `TC-TT-08` |
| `QD-10` — Chốt và xác nhận thu | Chốt tạo hóa đơn chờ, khóa gọi thêm, sửa và hủy món. Phục vụ có thể hủy hóa đơn chờ để mở lại trước khi nhận tiền. Chốt toàn bộ cần giao đủ. Chốt riêng có thể chọn số lượng chưa thu của món đã giao khi món khác còn đang pha. Thu một phần đưa đơn về đang mở. Thu lần cuối đóng bàn khi món hợp lệ đã giao đủ và hết yêu cầu chờ. Lượt rỗng hoặc toàn món đã hủy đóng với 0 ₫ doanh thu. Retry cùng yêu cầu giữ nguyên kết quả đã thu. | `TC-KH-07`, `TC-TT-02`, `TC-TT-03`, `TC-TT-07`, `TC-TT-08` |
| `QD-11` — Tra cứu và doanh thu | Tra cứu theo ngày tạo đơn. Doanh thu theo ngày thực nhận từng khoản, gồm khoản đã thu trên bàn còn mở. Đếm đơn hoàn tất đúng một lần vào ngày trả đủ theo giờ Việt Nam. | `TC-QT-02`, `TC-QT-06`, `TC-QT-07` |

**Mốc duyệt** — Phương án được chốt bằng commit Task 01 do người review tạo. Bản code làm mốc cho các bước sau là `44970c9`. Task 02 ghi nhận kết quả baseline trước khi sửa nghiệp vụ.

## Đối chiếu 10 mục AGENTS.md

| Mục | Trạng thái | Bằng chứng hoặc phần còn thiếu |
| --- | --- | --- |
| 1. Yêu cầu và luồng | Một phần | PA01 có `CN/QD/TC`, PA02 có use case, PA03 có mã màn, PA04 truy vết theo ca. Cần duyệt F01–F05, thống nhất seed xuyên suốt và ghi nguồn/quyền dùng logo, font. |
| 2. Giao diện và khả năng tiếp cận | Một phần | HTML có `lang="vi"`, app có `nav`, `main` và dialog. Điều hướng khu vực dùng button cho thao tác đổi URL. Tại 360 CSS px, bốn nút khu vực trên thực đơn cao khoảng 41 px so với mốc 44 px. Cần kiểm tiếp HTML render, bàn phím, focus, tương phản, nội dung dài và bảng. |
| 3. Routes, auth và dữ liệu | Một phần | Có `/menu`, `/login`, `/pos`, `/kds`, `/admin`, màn 404 và auth theo vai trò. Bearer qua wrapper chung. Bảng Routes cần URL seed, điều kiện dữ liệu và API theo route. Cần hoàn thiện F06, F07 và kiểm empty/retry theo từng nguồn. |
| 4. Form và lỗi | Một phần | API dùng Zod hoặc validation trong service. Đăng nhập và thao tác ghi chính có trạng thái chờ. Cần chốt hợp đồng từng trường, hiển thị lỗi cạnh input, giữ dữ liệu, kiểm giới hạn và submit lặp. |
| 5. API contract và mock | Thiếu hồ sơ hiện hành | Có [DTO TypeScript](../packages/contracts/src/index.ts) và router. `docs/API.md` cũ đang bị xóa. Chưa thấy `docs/api/README.md`, ví dụ chạy đủ endpoint hay hồ sơ review contract theo quy trình. Dùng mock nếu nhóm chọn mock để kiểm hoặc tích hợp UI. |
| 6. Backend và dữ liệu | Một phần | Có Prisma, migrations, seed, PostgreSQL, Redis, tính tiền server và transaction. F01/F02 lệch PA hiện tại. Cần kiểm ca đồng thời, rollback, retry, cấu hình và dữ liệu cũ. Seed có một tài khoản mỗi vai trò, còn thiếu fixture hai phục vụ và dữ liệu biên cho PA04. |
| 7. Bảo vệ theo tính năng | Một phần | Có auth xác minh bằng thư viện, phiên có hạn, kiểm vai trò REST/Socket.IO, cấu hình origin và `.env.example`. Cần kiểm vai trò và quyền lượt, phiên hết hạn, cấu hình cần thiết và HTTPS nếu công khai. Upload, cổng thanh toán, đặt lịch và email nằm ngoài phạm vi PA hiện tại. Tiền mặt/chuyển khoản là ghi nhận thủ công. |
| 8. Test và Git | Thiếu khả năng chạy lại | `npm.cmd test` báo `Missing script: "test"`. Bản làm việc đánh dấu xóa 8 file test API, 1 file unit web, 3 file browser, runner và cấu hình. Hồ sơ kiểm thử trong Git thuộc các phiên bản trước. |
| 9. Giao việc và bằng chứng nghiệm thu | Một phần | Kế hoạch có mã task và điều kiện đạt. Cần bổ sung kết quả quan sát theo từng ca khi thực thi PA04. |
| 10. Bàn giao | Một phần | README có lệnh cài, migration, seed, dev và tài khoản demo. Còn cần kết quả từng ca PA04, kiểm cài/build từ gói sạch và chạy đúng bản dùng để nộp/demo. |

## Kiểm tra trực tiếp

- `npm.cmd run typecheck` và `npm.cmd run build` thành công bằng Node `v24.16.0` và npm `11.13.0` với dependencies có sẵn. `npm.cmd test` dừng vì thiếu script.
- Dùng PostgreSQL và Redis cục bộ tạo riêng cho audit. Bốn migration áp dụng từ DB trống, seed chạy hai lần thành công và health trả `persistence: postgresql`.
- Chromium chạy trên bản build phục vụ cùng origin với API. Từ `/menu?qr=QR-B03`, đặt 2 Bạc xỉu, tải lại lúc chờ duyệt, duyệt ở POS, bắt đầu pha/pha xong ở KDS, xác nhận giao và thu đúng 64.000 ₫. Hóa đơn hiển thị đúng 2 ly, khách thấy lượt kết thúc. Quản lý thấy một đơn hoàn tất trong kỳ, tải được QR PNG và vẫn thấy kết quả sau khi khởi động lại API.
- Màn 404, Back/Forward từ trang lạ tới thực đơn, đăng nhập ở URL bảo vệ và chuyển đến màn thông báo thiếu quyền đều được kiểm. Đo năm màn chính ở 360/768/1280 CSS px. Cả 15 lần đo có một `main h1` và chiều rộng tài liệu bằng viewport. Đợt đo dùng trạng thái mặc định mỗi màn. Bốn nút điều hướng khu vực ở thực đơn đo được 41,05 px tại độ rộng 360 px.
- Kiểm dialog “Thêm mới” ở Admin bằng Enter, Shift+Tab, Tab, Escape và xác nhận focus trở lại nút mở. Ở `/menu?qr=QR-B04`, sau khi giao một món và báo không thể phục vụ món thứ hai, khách vẫn thấy nút xác nhận hủy trong khi POS đã bật nút “Thanh toán toàn bộ”. Kết quả này xác nhận F02 trên giao diện.
- Trong lần chạy luồng không khởi động lại giữa chừng, không ghi nhận lỗi JavaScript hay lỗi tải asset. Network có các request bị hủy khi đổi trang và khi đóng phiên trình duyệt. Trong lần kiểm restart, một kết nối trình duyệt giữ API chờ đóng. Sau khi ngắt kết nối đó, API khởi động lại và báo cáo còn dữ liệu.
- Chưa chạy đủ 27 ca và các biến thể PA04, chưa chạy HTML validator hoặc cài từ một gói bàn giao sạch. Bản rà soát đề xuất công việc và chưa thay đổi mã sản phẩm.

## Kịch bản và thứ tự thực hiện

Dùng [checklist công việc](todo.md). Chốt phạm vi trước. Khôi phục đường chạy test và contract trước khi đổi nghiệp vụ. Sửa luồng tiền và các bước bàn giao giữa vai trò trước khi hoàn thiện giao diện. Chạy lại PA04 trên gói dùng để nộp hoặc demo.

Dùng `/menu?qr=QR-B05` và fixture gồm hai cà phê 30.000 ₫, một trà 35.000 ₫. Khi gửi ghi lại ID yêu cầu, lượt, đơn, dòng món và hóa đơn thực tế. Tổng là 95.000 ₫. Thu một ly cà phê là 30.000 ₫, còn 65.000 ₫ và bàn vẫn mở. Sau khi thu nốt 65.000 ₫, bàn trống và báo cáo đếm đúng một đơn hoàn tất. Ở biến thể độc lập, hai cà phê đã giao và trà được báo hết. Sau khi khách xác nhận hủy trà, POS chốt 60.000 ₫. Dùng fixture riêng để thử QR sai, hai phục vụ, mất phản hồi và khoảng ngày theo giờ Việt Nam. Các mã như `YC-0001` trong PA04 là nhãn kịch bản. Khi chạy, lưu ID do hệ thống trả về.
