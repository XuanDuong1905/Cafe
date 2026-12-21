# Tra cứu đơn và doanh thu

Ba endpoint yêu cầu Bearer của MANAGER. Các trường response hiện hành tham chiếu [reports.ts](../../packages/contracts/src/reports.ts). GET không có body và không ghi dữ liệu. Retry là đọc lại dữ liệu hiện hành. Thiếu phiên trả 401, sai vai trò trả 403.

| Endpoint | Query/path và dữ liệu | Response |
| --- | --- | --- |
| `GET /reports/orders` | `from` và `to` YYYY-MM-DD tùy chọn, áp dụng trên ngày tạo đơn. `tableId` tùy chọn. `status` tùy chọn, nhận `OPEN/PAYMENT_PENDING/PAID/CANCELLED`. Task 09 bổ sung `orderId`, chuỗi sau trim dài 1–200, khớp chính xác mã đơn hiển thị và kết hợp với các lọc khác | 200 `{items,totalCount}`, mỗi dòng có `id,tableCode,status,totalVnd,paidVnd,remainingVnd,invoiceCount,createdAt,paidAt`. Không khớp trả danh sách rỗng |
| `GET /reports/orders/:orderId` | `orderId` lấy từ đơn hoặc từ danh sách tra cứu. Không filter | 200 `OrderDetailResponse` với `id,code,table,lines,invoices` và khoản thu. Mã không tồn tại trả 404 `ORDER_NOT_FOUND` |
| `GET /reports/revenue` | Bắt buộc `from` và `to` YYYY-MM-DD. Lấy trọn hai ngày theo UTC+7 | 200 `{from,to,timezone,totalRevenueVnd,paymentCount,completedOrderCount,daily,orders}`. Khoảng không có khoản thu trả tổng 0 và `orders:[]` |

Ngày sai lịch hoặc ngày đầu sau ngày cuối trả 400 `VALIDATION_ERROR`. `status` ngoài danh sách trả 400. Với Task 09, `orderId` rỗng sau trim, dài quá 200, hoặc có nhiều giá trị cùng tên trả 400 khi được gửi. Query khác bỏ qua. Các bộ lọc baseline đọc giá trị chuỗi và trim.

## Task 06 — Đối soát nhiều khoản thu

Tổng doanh thu là tổng hóa đơn `PAID` có `paidAt` trong kỳ. Khoản thu riêng của lượt còn mở đã xác nhận thu được tính tại ngày thu thực tế. `paymentCount` đếm các hóa đơn đã thu. `completedOrderCount` đếm mỗi đơn `PAID` một lần theo ngày thu đủ cuối cùng. Đơn hủy hoặc hóa đơn chờ/hủy không làm tăng doanh thu và số đơn hoàn tất.

`daily` có số thu, số hóa đơn đã thu và số đơn hoàn tất cho mỗi ngày. `orders[].collectedVndInPeriod` và `orders[].invoiceCount` xét hóa đơn đã thu trong kỳ. `orders[].paidVnd` là tiền đã thu của đơn tới lúc tra cứu. Lịch sử chi tiết giữ các khoản thu trước migration. Giá trị và snapshot hóa đơn lịch sử giữ nguyên khi đổi danh mục. [Hóa đơn](billing.md)

## Ví dụ

Đăng nhập MANAGER rồi dùng `$manager` từ [phiên nhân viên](auth-catalog.md#health-và-phiên-nhân-viên). Đặt và duyệt một đơn bằng [kịch bản đơn](orders.md#ví-dụ-từ-seed) để có `$orderId` và `$approved`. Trước ví dụ hóa đơn, dùng ngày hiện tại theo giờ Việt Nam cho dữ liệu vừa tạo. Khi sắp qua ngày, lấy ngày theo chính thời điểm tạo/thu trả về của fixture cần kiểm.

~~~powershell
$localDay = (Get-Date).ToUniversalTime().AddHours(7).ToString('yyyy-MM-dd')
$tableId = $approved.Body.order.tableId
$listing = Send-Cafe GET "/reports/orders?from=$localDay&to=$localDay&tableId=$tableId" -Headers $manager
# 200, items có dòng id = orderId
Send-Cafe GET "/reports/orders/$orderId" -Headers $manager
# 200, id = orderId và lines chứa các dòng của đơn
Send-Cafe GET "/reports/revenue?from=$localDay&to=$localDay" -Headers $manager
# 200, timezone = +07:00, daily có một ngày
Send-Cafe GET '/reports/revenue?from=2026-12-21&to=2026-12-20' -Headers $manager
# 400, VALIDATION_ERROR
Send-Cafe GET "/reports/orders?orderId=$orderId" -Headers $manager
# Task 09: 200, totalCount = 1 và items[0].id = orderId
~~~

Fixture độc lập cho `TC-QT-02/07` ở Task 06 dùng cùng một đơn 95.000 ₫. Xác nhận khoản riêng 30.000 ₫ ngày 20/12/2026 và khoản cuối 65.000 ₫ ngày 21/12/2026, cả hai theo UTC+7. Dùng đồng hồ kiểm thử hoặc seed giao dịch có `paidAt` được kiểm soát. Gọi `GET /reports/revenue?from=2026-12-20&to=2026-12-21`. Kết quả cho hai ngày lần lượt là doanh thu 30.000 và 65.000 ₫, `paymentCount` mỗi ngày bằng 1, `completedOrderCount` lần lượt là 0 và 1. Tổng kỳ là 95.000 ₫ khi fixture không có giao dịch khác.
