# Checklist hoàn thiện G18 Coffee

Xem [báo cáo rà soát](plan.md) để đối chiếu mã F01–F07. Làm từng việc theo thứ tự. Mỗi nhóm thay đổi API đi qua đặc tả và test theo `AGENTS.md` trước khi triển khai.

## Mốc 1 — Chốt phạm vi và lấy lại đường chạy kiểm thử

### 01. Xác nhận nghiệp vụ dùng để nghiệm thu

- [x] Đối chiếu `QD-08–QD-11` với thay đổi ở `04410e6`. Ghi phương án dùng PA04 cho chốt chờ thu, tách hóa đơn, mở lại, món báo hết và báo cáo trong [kế hoạch](plan.md#quyết-định-nghiệm-thu-cho-task-01).
- **Kiểm đạt** — Bảng có quy tắc, lý do và ca ảnh hưởng, gồm `TC-PC-02` và `TC-TT-02/03/07/08`. Người review chốt phương án bằng commit Task 01 trước khi chuyển sang Task 02.
- **Điểm bắt đầu** — `docs/pa1_proposal.md`, `docs/pa3.md`, `docs/pa4.md` và lịch sử `04410e6`.

### 02. Khôi phục lệnh test và ghi baseline

- [x] Khôi phục bộ test, runner và các script từ lịch sử `574a67c`. Khôi phục Playwright và Embedded PostgreSQL trong manifest và lockfile để chạy lại baseline. Giữ các assertion cũ làm bằng chứng về hành vi hiện tại.
- **Kiểm đạt** — `npm.cmd test`, `npm.cmd run test:integration` và `npm.cmd run test:e2e` chạy được trong môi trường test riêng. Ghi ca qua, ca đỏ và nguyên nhân. Có fixture hai phục vụ cùng vai trò, hai khách độc lập và ID được tạo trước khi dùng ở màn chi tiết.
- **Điểm bắt đầu** — `package.json`, `apps/api/package.json`, `scripts/run-integration.mjs`, `apps/api/src/integration` và `tests/browser` trong lịch sử.

#### Kết quả baseline trước khi đổi nghiệp vụ

| Lệnh | Kết quả trên `556468a` cùng fixture Task 02 |
| --- | --- |
| `npm.cmd test` | 37/37 ca API và 6/6 ca API client qua. |
| `npm.cmd run test:integration` | 10/10 ca qua với PostgreSQL 16 và Redis thực. Runner áp dụng 4 migration và seed vào DB test mới. |
| `npm.cmd run test:e2e` | 10/10 ca integration chạy lại, sau đó 11/11 ca Chromium qua. |
| `npm.cmd run typecheck` và `npm.cmd run build` | Cả hai thành công. |

Ca thu tiền đồng thời tạo hai tài khoản `SERVER` khác nhau qua API, dùng ID đơn sinh thật và xác minh hóa đơn duy nhất ghi đúng người thu. Hai lần đặt tại cùng bàn có ID yêu cầu và token chờ riêng. [Ca kiểm tích hợp](../apps/api/src/integration/full-flow.test.ts)

Các ca về hóa đơn hiện xác nhận phiên bản thu toàn bộ. Ca về món báo hết hiện xác nhận phiên bản loại tiền ngay. Hai kết quả là sai lệch F01/F02 đã ghi trong kế hoạch đối với PA04. Các ca kỳ vọng mới về chốt và tách hóa đơn, chờ khách xác nhận hủy sẽ dùng contract được duyệt ở Task 03.

Các lệnh chấm ở trên dùng Node `24.16.0`, npm `11.13.0` và trình duyệt do Playwright cài trong `.test-data/browsers`. Với máy mới, đặt `$env:PLAYWRIGHT_BROWSERS_PATH = Join-Path (Get-Location).Path '.test-data/browsers'` rồi chạy `npx.cmd playwright install chromium`. Hai lần chạy integration đặt `REDIS_TEST_BINARY` đến Redis cục bộ để runner dùng một tiến trình cô lập. Runner dùng kho yêu cầu tạm trong bộ nhớ khi biến này trống.

### 03. Lập contract cho từng thay đổi

- [x] Soạn [contract API](../docs/api/README.md) với xác thực, cấu trúc lỗi, bảng endpoint, ví dụ hiện hành và hành vi PA04 cho báo hết, hóa đơn, từ chối yêu cầu và tra cứu.
- [x] Contract đã được review và commit tại `55b5205`. Ca HTTP cho lát cắt báo hết và kết quả chạy trước khi sửa backend được ghi ở Task 04.
- **Kiểm đạt** — Mỗi request của lát cắt đang sửa có endpoint, quyền, dữ liệu, trạng thái, tác động lưu trữ, retry và ví dụ chạy được. Test đỏ đúng lý do trước triển khai với ca thiếu nghiệp vụ.
- **Điểm bắt đầu** — `packages/contracts/src`, các router và `docs/API.md` trong lịch sử.
- **Bằng chứng trước review** — Bảng API khớp đủ 36 endpoint hiện hành. Chạy 50 request HTTP trên PostgreSQL tạo riêng từ migration và seed, với kho yêu cầu tạm trong bộ nhớ. Kiểm mã HTTP, tổng đơn theo fixture và khoản thu baseline. Các ví dụ PA04 mới sẽ được kiểm bằng test HTTP sau commit contract.

**Kiểm ở cuối mốc 1** — Chạy typecheck/build, ghi các ca test đỏ và nguyên nhân, đối chiếu quyết định cho F01/F02.

## Mốc 2 — Luồng đơn và tiền

### 04. Xử lý món báo hết theo phạm vi đã duyệt — F02

- [x] Viết test HTTP theo [contract món báo hết](../docs/api/orders.md#task-04--món-báo-hết-chờ-khách-xác-nhận) và xác nhận test đỏ đúng quy tắc trên `55b5205`.
- [x] Đồng bộ trạng thái dòng, lý do, tổng tiền, điều kiện thu và đóng lượt của khách, KDS và POS. Báo hết đưa món vào chờ xử lý. Khách xác nhận hủy rồi mới loại tiền, chọn món khác bắt đầu một thao tác đặt mới.
- **Kiểm đạt** — Chạy `TC-PC-02` và `TC-KH-06` với một món đã giao và một món báo hết, cả từ chờ pha lẫn đang pha. Chốt tiền bị khóa đến khi khách xác nhận hủy. Kiểm số tiền và dấu vết trước và sau khi xác nhận.
- **Điểm bắt đầu** — `shared/order-totals.ts`, `modules/service/service.ts`, `modules/billing/service.ts` và Menu/POS/KDS.

#### Kết quả chạy trước khi sửa nghiệp vụ

| Ca | Thực tế trên bản hiện hành | Kỳ vọng theo contract |
| --- | --- | --- |
| `TC-PC-02` từ `CONFIRMED` và `PREPARING` | Tổng giảm ngay còn 60.000 ₫ | Giữ 95.000 ₫ đến khi khách xác nhận hủy |
| `TC-TT-07` | Thu tiền trả 201 khi còn món báo hết | 409 `UNRESOLVED_UNAVAILABLE_ITEMS` |
| `TC-TT-02` | Đóng lượt không thu trả 200 khi khách chưa xác nhận | 409 `UNRESOLVED_UNAVAILABLE_ITEMS` |
| `TC-KH-06` | SERVER xác nhận thay khách trả 200. Body kết hợp hủy và đổi số lượng cũng trả 200 | Lần lượt trả 403 và 400, giữ nguyên dòng và audit |
| `QD-08`, hóa đơn lịch sử | Tổng 60.000 ₫ và phiếu đã thu được giữ nguyên | Ca tương thích qua |

`npm.cmd run test:integration` chạy với PostgreSQL và Redis cô lập, có 10 ca qua và 7 ca đỏ theo quy tắc trên. `npm.cmd test` có 35 ca API qua và 2 ca đỏ về tổng tiền và mã lỗi khi thu. `npm.cmd run test:web` qua 6/6 và `npm.cmd run typecheck` thành công. Các assertion xung đột với contract PA04 được cập nhật ở test baseline liên quan. Kỳ vọng cũ có thể đối chiếu trong Git trước commit này.

#### Kết quả sau triển khai

- `npm.cmd test` qua 43/43. `npm.cmd run test:e2e` qua 17/17 ca HTTP với PostgreSQL và Redis cô lập, sau đó qua 11/11 ca Chromium. `npm.cmd run typecheck` và `npm.cmd run build` đều thành công.
- Ca `TC-PC-02` giữ tổng 95.000 ₫ khi báo hết từ `CONFIRMED` hoặc `PREPARING`, giảm còn 60.000 ₫ sau khi khách xác nhận hủy. Ca `TC-TT-02/07` xác nhận API trả 409 khi khách chưa xác nhận, rồi cho đóng lượt hoặc thu tiền theo fixture. Ca hóa đơn lịch sử vẫn trả đúng tổng và phiếu đã thu.
- Ca Chromium trên bàn `QR-B04` kiểm khách thấy lý do và lưu ý về tổng tiền. POS hiển thị lý do khóa, khóa nút thu tiền và đóng lượt, rồi mở nút đóng lượt sau xác nhận. Trang khách và POS không cuộn ngang ở 360, 768 và 1280 CSS px trong trạng thái chờ hủy.

### 05. Chốt chờ thu và mở lại — F01

- [x] Viết test HTTP theo [contract hóa đơn](../docs/api/billing.md) và xác nhận RED trên `c525c9e`. Các ca kiểm chốt khi chưa giao đủ, món báo hết, khóa sửa đơn, hủy chốt, chốt đồng thời, xác nhận thu lặp và chặn khoản thu mới qua API cũ.
- [x] Triển khai luồng chốt toàn bộ, xác nhận thu hoặc hủy hóa đơn chờ để mở lại. Hiển thị lý do khóa ngay cạnh thao tác gọi thêm, sửa và hủy món.
- **Kiểm đạt** — Kiểm khi còn món chưa giao, khi đủ điều kiện, khi khách muốn gọi thêm và khi toàn món đã hủy. Đối chiếu trạng thái, số hóa đơn và tổng trước/sau.
- **Điểm bắt đầu** — billing/service và router, schema Prisma, POS và Menu. Phụ thuộc 01–04.

`npm.cmd test` qua 43/43. `npm.cmd run test:integration` chạy với PostgreSQL và Redis cô lập, có 17 ca qua và 6 ca RED. Năm ca chạm bước chốt nhận 404 từ `POST /orders/:orderId/invoices` do endpoint chưa được triển khai. Ca còn lại nhận 201 từ `POST /invoices` cho khoản thu mới, trong khi contract Task 05 yêu cầu 409 `PAYMENT_CONFIRMATION_REQUIRED`. [Test Task 05](../apps/api/src/integration/review-regressions.test.ts)

Khi chuyển luồng thu, cập nhật các fixture baseline đang gọi API thu một bước sang chốt và xác nhận. Các kiểm tra tổng tiền, snapshot phiếu, retry, phân quyền và đóng lượt vẫn là tiêu chí nghiệm thu.

#### Kết quả sau triển khai

- `npm.cmd test` qua 43/43. `npm.cmd run test:e2e` qua 23/23 ca HTTP và 11/11 ca Chromium. `npm.cmd run typecheck` và `npm.cmd run build` đều thành công.
- Sáu ca HTTP RED của Task 05 đã qua với migration `20261221000100_invoice_checkout` trên PostgreSQL và Redis cô lập. Đơn 95.000 ₫ giữ số đã thu bằng 0 khi chốt và khi hủy hóa đơn chờ. Sau khi hủy, khách gọi thêm trên cùng đơn. Khi xác nhận đủ tiền, bàn được giải phóng và thử lại cùng yêu cầu chỉ trả về một khoản thu. Ca `QD-08` đọc và phát lại phiếu cũ theo đúng tổng tiền và mã hóa đơn.
- Chromium đi từ bàn `QR-B03` qua giao món, ngắt phản hồi chốt sau khi máy chủ đã lưu, tải lại POS và mở được hóa đơn chờ. Trang khách và POS không cuộn ngang ở 360, 768 và 1280 CSS px trong trạng thái chờ thu. POS hủy có lý do, chốt lại, xác nhận thu và in phiếu. Trên `QR-B04`, món hủy hết vẫn đóng lượt mà không thu tiền.

### 06. Thu theo món/số lượng và đối soát — F01

- [x] Viết test HTTP theo [contract hóa đơn](../docs/api/billing.md) và xác nhận RED trên `21837c8`. Các ca `TC-TT-03/07/08` kiểm thu riêng 30.000 ₫ rồi thu nốt 65.000 ₫, từ chối phân bổ sai, hai phục vụ tách đồng thời và gửi lại cùng mã với thứ tự dòng khác.
- [x] Triển khai API chốt và thu theo phân bổ từ phần đã giao. Chặn vượt số lượng chưa trả và chỉ đóng lượt sau khi thu đủ.
- [x] Bổ sung thao tác chọn số lượng và thu đợt đầu, đợt cuối trên POS.
- [x] Kiểm báo cáo theo thời điểm thu và lịch sử dữ liệu cũ.
- **Kiểm đạt** — Kịch bản 95.000 ₫ thu 30.000 ₫ giữ bàn mở, thu nốt 65.000 ₫ đóng bàn, gửi lại cùng yêu cầu giữ nguyên khoản thu. Chạy ca hai phục vụ và kiểm ngày thu ở `TC-TT-03/07/08`, `TC-QT-02/07`.
- **Điểm bắt đầu** — billing/service, Prisma, POS và reports. Phụ thuộc 05 và contract được duyệt.

`npm.cmd run typecheck` thành công. Trên PostgreSQL và Redis cô lập, `npm.cmd run test:integration` có 23 ca cũ qua và 4 ca mới RED. `POST /orders/:orderId/invoices` trả 400 `VALIDATION_ERROR` với `allocations` chưa được nhận diện. Ca chốt hợp lệ cần 201, ca phân bổ cho món chưa giao cần 409 và ca đồng thời cần một 201 cùng một 409. [Test Task 06](../apps/api/src/integration/review-regressions.test.ts#L920)

Ca hồi quy chốt toàn bộ trong `full-flow.test.ts` tiếp tục kiểm HTTP 400 bằng số lượng phân bổ `0`. Theo contract Task 06, phân bổ `1` cho dòng đã giao và còn số lượng chưa thu là hợp lệ.

Sau khi triển khai API, `npm.cmd run test:e2e` qua 27 ca HTTP trên PostgreSQL và Redis cô lập và 11 ca Chromium. Đơn 95.000 ₫ giữ bàn mở sau khi thu 30.000 ₫ và đóng sau khi thu nốt 65.000 ₫. Gửi lại cùng yêu cầu giữ nguyên khoản thu. Khi hai phục vụ cùng tách một ly, chỉ một hóa đơn chờ được tạo. `npm.cmd run typecheck`, `npm.cmd test` (43 ca) và `npm.cmd run build` đều thành công.

Sau khi nối POS, `npm.cmd run test:e2e` qua 27 ca HTTP và 12 ca Chromium. Ca `QR-B05` chọn số lượng bằng form, đối chiếu hóa đơn riêng sau khi ngắt phản hồi chốt, hủy và chốt lại, thu 30.000 ₫ khi món khác đang pha, chặn chọn quá số lượng còn lại rồi thu nốt 65.000 ₫ và mở lịch sử hai khoản. Form tách đã thử Space, Tab và Shift+Tab, vùng nhập cao ít nhất 44 px và trang không cuộn ngang tại 320, 360, 768, 1024, 1280 và 1440 CSS px. [Ca Chromium Task 06](../tests/browser/service-flow.spec.ts#L413)

Ca `TC-QT-02/07` dùng đồng hồ kiểm thử và đọc báo cáo qua HTTP trên PostgreSQL cô lập. Hai khoản của đơn `cmxxde5s500a4qufcuupr2zy9` rơi vào hai ngày theo giờ Việt Nam, dù cùng ngày UTC.

| Thời điểm xác nhận thu (+07:00) | Hóa đơn trong lần chạy | Số thu | Đơn hoàn tất tăng thêm |
| --- | --- | ---: | ---: |
| 20/12/2026 23:59:59.999 | `0cbb2339-5867-484c-9176-458db5b82efa` | 30.000 ₫ | 0 |
| 21/12/2026 00:00:00.000 | `a7d49efe-6766-4d35-b1af-14db462de4ac` | 65.000 ₫ | 1 |

Báo cáo cộng đúng 95.000 ₫ từ hai khoản đã thu. Hóa đơn chờ, lần hủy và lần gửi lại cùng mã giữ nguyên doanh thu. Tra cứu tìm được đơn theo ngày tạo 19/12. Ca `QD-08` xác nhận phiếu cũ 60.000 ₫ vẫn đọc và phát lại được. Sau khi đổi tên bàn, chi tiết đơn hiển thị tên mới còn phiếu lưu giữ tên ban đầu. [Ca doanh thu](../apps/api/src/integration/review-regressions.test.ts#L1288) · [Ca hóa đơn cũ](../apps/api/src/integration/review-regressions.test.ts#L566)

**Kiểm ở cuối mốc 2** — Luồng QR tới doanh thu đã qua cho chốt toàn bộ và thu hai đợt. `npm.cmd run test:e2e` qua 28 ca HTTP và 12 ca Chromium. `npm.cmd run typecheck`, `npm.cmd test` (43 ca) và `npm.cmd run build` đều thành công.

## Mốc 3 — Hoàn thiện thao tác theo vai trò

### 07. Từ chối yêu cầu đầu có lý do — F03

- [x] Cho phục vụ nhập lý do và cho đúng khách nhận được kết quả từ chối. Phân biệt từ chối, khách tự hủy và hết hạn theo contract.
- **Kiểm đạt** — `TC-TT-05` và `TC-KH-05` quan sát được kết quả đúng ở POS và khách, gồm reload và thời điểm duyệt/hủy đồng thời. Yêu cầu bị từ chối không tạo đơn chính thức hay xuất hiện trong KDS.
- **Kết quả ngày 24/12/2026** — 6/6 test tích hợp hồi quy Task 07 pass với PostgreSQL và Redis thật. Ca Playwright `PA04 TC-TT-05: staff rejects a pending request with a reason visible after customer reload` pass. Khách tự hủy qua UI cũng pass trong `table selection resolves a real table and still requires staff approval`. Build thành công, 47/47 unit test, 34/34 integration test và 13/13 Playwright test pass. Log kiểm thử ở `.test-data/task07-e2e-final.log`.
- **Điểm bắt đầu** — POS, Menu và resource yêu cầu tạm. Phụ thuộc 03.

### 08. Xác nhận giao và hỗ trợ hủy dòng — F04

- [x] `QD-02` / `TC-PC-01`: áp dụng quyền theo vai trò trong contract hiện hành. SERVER xử lý POS và giao món; BARISTA xử lý KDS; MANAGER quản trị, báo cáo và đọc lịch sử đơn/hóa đơn. Kiểm trực tiếp API, WebSocket và điều hướng. Khi MANAGER hoặc BARISTA xác nhận giao, API trả 403, dòng giữ `READY`, nhật ký giữ nguyên; SERVER giao thành công ghi một nhật ký.
- **Kết quả ngày 24/12/2026** — Hai test hồi quy quyền thất bại đúng lý do trước sửa. Sau sửa, build và 47/47 unit test, 34/34 integration test PostgreSQL + Redis, 13/13 Playwright test pass. Log `.test-data/qd02-red.log`, `.test-data/qd02-e2e.log`.
- [ ] Làm từng thao tác riêng. Hộp xác nhận giao hiển thị bàn, món và số lượng. Thêm nút phục vụ hỗ trợ hủy, có lý do và điều kiện trạng thái được giải thích tại chỗ.
- **Kiểm đạt** — `TC-PC-01`, `TC-PC-05` và các nhánh `QD-07`. Đóng xác nhận giữ nguyên dữ liệu, giao hợp lệ cập nhật đúng dòng, hủy chỉ thực hiện lúc được phép. Kiểm nhật ký và tổng tiền.
- **Điểm bắt đầu** — POS, dialog hiện có và service dòng món.

### 09. Tìm đơn theo mã — F05

- [x] Bổ sung bộ lọc mã đơn vào contract và tra cứu quản lý. Giữ bộ lọc bàn, trạng thái, khoảng ngày và thao tác xem chi tiết.
- **Kiểm đạt** — `TC-QT-06`. Tìm theo mã thực tế được tạo ở kịch bản, mở đúng chi tiết và đối chiếu món, giá, trạng thái, khoản thu. Mã không khớp hiển thị trạng thái rỗng.
- **Kết quả ngày 24/12/2026** — Hai test hồi quy thất bại đúng lý do trước khi triển khai. Build thành công, 48/48 unit test và 35/35 integration test PostgreSQL + Redis pass, gồm mã đầy đủ, mã rút gọn, đơn mở/hủy/đã thanh toán và bộ lọc kết hợp. Playwright toàn bộ có 12 ca pass và một ca hết thời gian trong lúc đóng browser context sau khi các assertion đều đạt. Chạy riêng ca này với thời gian phù hợp cho kịch bản dài thì pass, gồm tìm mã thực tế, xem chi tiết, kết quả rỗng và kiểm 360/768/1280 CSS px. Log `.test-data/task09-red.log`, `.test-data/task09-e2e-final.log` và `.test-data/task09-targeted.log`.
- **Điểm bắt đầu** — Admin và resource báo cáo. Phụ thuộc 03.

**Kiểm ở cuối mốc 3** — Chạy một ca khách đặt mới, một ca phục vụ từ chối và một ca quản lý tìm lại đơn theo mã. Kiểm lại dữ liệu cả ở UI và backend.

## Mốc 4 — Tải lại, khả năng tiếp cận và hồ sơ nộp

### 10. Hoàn thiện đăng nhập và bảng Routes — F06

- [x] Thêm đích quay lại cho URL nội bộ hợp lệ, màn giải thích hết phiên và đường tiếp tục khi tài khoản thiếu quyền. Viết bảng URL, vai trò, API, seed và cách lấy ID động.
- **Kiểm đạt** — Từng vai trò mở trực tiếp URL bảo vệ, đăng nhập, reload, Back/Forward, đăng xuất, hết phiên và mở route lạ. Kiểm thử định tuyến sau build.
- **Kết quả ngày 24/12/2026** — Bổ sung hồi quy F06 cho URL quay lại, thông báo hết phiên, phản hồi 401 đến muộn, đăng nhập không gửi token cũ và retry thanh toán sau xác thực lại. Build thành công, 51/51 unit test, 35/35 integration test PostgreSQL + Redis và 14/14 Playwright test pass. Ba ca xác thực và điều hướng chạy lại trên bản build do Express phục vụ đều pass. Bảng Routes và cách chạy bản build có trong README. Log `.test-data/task10-red.log` và `.test-data/task10-e2e.log`.
- **Điểm bắt đầu** — `App.tsx`, `lib/api.ts`, `Login.tsx` và README.

### 11. Sửa trạng thái tải và form theo từng màn — F07

- [ ] Bắt đầu với danh sách bàn ở Menu rồi đến các nguồn dữ liệu Admin. Hoàn thiện loading, empty, error và Retry. Làm từng form quản trị theo hợp đồng, hiển thị lỗi cạnh trường bằng liên kết hỗ trợ truy cập, giữ giá trị đã nhập và khóa submit đang chờ.
- [ ] Kiểm form thêm món khi danh mục tải chậm. Khi mở form trước lúc danh mục trả về, ô Nhóm món có thể hiển thị lựa chọn đầu tiên nhưng request gửi `categoryId` rỗng và nhận 400. Ca hồi quy hiện chọn Nhóm món rõ ràng để kiểm luồng lưu và chỉnh sửa.
- **Kiểm đạt** — Thử lỗi rồi khôi phục, slow, empty, dữ liệu biên và bấm hai lần. Retry thành công cập nhật ngay, lỗi cũ và phản hồi cũ không ghi đè dữ liệu mới.
- **Điểm bắt đầu** — `Menu.tsx`, `Admin.tsx`, `lib/hooks.ts` và `lib/api.ts`.

### 12. Nghiệm thu giao diện ở ba độ rộng

- [ ] Kiểm các route và trạng thái có dữ liệu ở 360, 768 và 1280 CSS px, với nội dung dài, bảng, giỏ, dialog, lỗi và trạng thái bị khóa. Kiểm đích liên kết thật cho điều hướng khu vực, focus, phím Tab/Shift+Tab/Enter/Space, chiều cao vùng bấm và tương phản. Ghi nguồn logo/font và kiểm HTML render cùng Console/Network.
- **Kiểm đạt** — Có bảng route và độ rộng cùng ảnh hoặc số đo, trường hợp bảng cuộn riêng có hướng dẫn rõ. Chạy qua thao tác chính bằng bàn phím. Ghi lỗi và kiểm lại sau khi sửa.
- **Điểm bắt đầu** — `App.tsx`, CSS chung và từng màn có lỗi.

### 13. Chạy đủ PA04 trên gói sạch

- [ ] Chạy các case theo bộ yêu cầu đã duyệt. Ghi Actual Output và kết quả thực sự theo mã, phiên bản, seed, người/ngày và bằng chứng. Tạo gói từ commit bàn giao, cài bằng lockfile, tạo DB trống, chạy migration và seed, build, mở gói bằng đúng chế độ nộp/demo. Kiểm persistence sau restart và cấu hình HTTPS nếu có bản công khai.
- **Kiểm đạt** — 27 mã ca hiện tại được đối chiếu hoặc có ánh xạ sang bộ đã duyệt. Các ca lõi và phân quyền có kết quả thực. README có lệnh cài/test/build/start, cấu hình, vai trò và URL. Verify lại đúng gói và SHA đã nộp.
- **Điểm bắt đầu** — PA04, README và hợp đồng API.

**Kiểm ở cuối mốc 4** — Chỉ đánh dấu đạt theo bằng chứng có thể mở hoặc chạy lại từ bản bàn giao.
