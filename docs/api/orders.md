# Yêu cầu đặt món, đơn và phục vụ

[Kiểu dữ liệu hiện hành](../../packages/contracts/src/service.ts) · [Quy ước API](README.md) · [Ca PA04 của nhóm](../pa4.md)

## Đọc bàn, gửi yêu cầu và truy vết đơn

`Items` là danh sách từ 1–100 phần tử. Mỗi dòng cần `menuItemId` dạng chuỗi 1–200 sau trim và `quantity` nguyên 1–100. `expectedPriceVnd` tùy chọn, số nguyên dương nếu gửi. `note` tùy chọn, tối đa 1.000 ký tự. Server khóa đơn giá từ dữ liệu món. Món hết, giá đổi hoặc tổng vượt 2.147.483.647 VND làm hỏng toàn bộ lần gửi. Gửi `expectedPriceVnd` để phát hiện giá đã thay đổi trước khi khách xác nhận.

| Endpoint | Đầu vào, quyền, điều kiện | Response, lưu trữ và retry |
| --- | --- | --- |
| `GET /tables/:qrCode/access` | `qrCode` là mã bàn đã phát hành. `x-session-token` tùy chọn | 200 `TableAccessResponse`. `order` và `session` chỉ có giá trị nếu token hợp lệ cho lượt hiện tại. QR không tìm thấy trả 404 `INVALID_QR`. Bàn ngừng dùng trả 403 `TABLE_INACTIVE` |
| `POST /orders` | Công khai. Gửi `{qrCode?,tableId?,items}`. `qrCode` hoặc `tableId` dài 1–200 và cần ít nhất một định danh bàn. Khách gửi token lượt khi đã có quyền trên bàn | 202 `{mode:"PENDING",request,pendingToken}` khi lưu tạm. 201 `{mode:"DIRECT_ORDER",order}` khi ghi trực tiếp vào lượt hợp lệ đang mở. Dùng lại key cùng ý định khôi phục kết quả. Lỗi giá hoặc món trả 409, bàn sai 404, phiên sai 403, khóa thanh toán 409 |
| `GET /order-requests/:id` | `id` lấy từ `request.id`. Cần `x-pending-token` của chủ yêu cầu | 200 `{mode:"PENDING",request}` khi đang chờ hoặc `{mode:"APPROVED",session,order,sessionToken}` khi đã duyệt. Thiếu/sai quyền trả 403 `SESSION_ACCESS_DENIED`. Quá hạn hoặc đã xóa trả 410, có bổ sung trạng thái cuối ở Task 07 |
| `POST /orders/:requestId/approve` | SERVER. Dùng ID yêu cầu tạm và body `{}` | 200 `{session,order,sessionToken}`. Chuyển yêu cầu thành đơn/lượt hoặc gộp vào lượt đang mở sau khi kiểm tra điều kiện. Retry cùng ý định không sinh trùng đơn hoặc dòng. Xử lý quá hạn 410, món không phục vụ hoặc đơn đang chờ thu 409 |
| `POST /orders/:requestId/cancel` | Chủ yêu cầu dùng `x-pending-token` hoặc SERVER dùng Bearer. Body hiện hành `{}` | 200 với `request.status:"CANCELLED"`. Xóa yêu cầu chờ khỏi POS. Đọc lại sau xóa hiện trả 410. Task 07 bổ sung lý do và trạng thái có thể tải lại |
| `GET /orders/:orderId` | Nhân viên có phiên hoặc khách có token đúng lượt. Dùng ID đơn chính thức do duyệt/gọi thêm trả về | 200 `OrderDto`. 404 `ORDER_NOT_FOUND`, sai quyền khách 403 `SESSION_ACCESS_DENIED` |
| `POST /orders/:orderId/items` | Khách có `x-session-token` đúng lượt. Body `{items}`, đơn đang `OPEN` | 201 `OrderDto` sau khi ghi thêm. 403 sai lượt, 409 sai trạng thái hoặc giá/món, 404 nếu đơn thiếu. Retry cùng key giữ số dòng và tổng |

### Task 07 — Kết quả từ chối yêu cầu

Giữ đường dẫn `POST /orders/:requestId/cancel`. Khách tự hủy bằng `{}`. Với SERVER, body cần `{reason}`, lý do sau trim dài 1–1.000. Từ chối trả 200 với `request.status:"REJECTED"` và `request.rejectionReason`. Khách tự hủy vẫn nhận `CANCELLED`. Lưu kết quả cuối theo ID tạm và quyền sở hữu trong thời gian TTL của yêu cầu tạm tính từ lúc kết thúc. Giữ người thực hiện và thời điểm để đối chiếu. Kết quả cuối rời khỏi danh sách chờ tại POS và không tạo đơn hoặc chuyển pha chế.

`GET /order-requests/:id` với token đúng nhận 200 `{mode:"REJECTED",request}` hoặc `{mode:"CANCELLED",request}` trong thời gian tra cứu. Yêu cầu thật sự hết hạn hoặc hết thời gian giữ kết quả trả 410 `REQUEST_EXPIRED`. Token khác không có quyền đọc lý do.

Duyệt và hủy/từ chối cạnh tranh phải có một kết quả cuối. Duyệt sau khi đã hủy/từ chối, hoặc từ chối sau khi duyệt, trả 409 `REQUEST_ALREADY_PROCESSED`. Retry cùng kết quả hủy/từ chối trả lại kết quả đã lưu. Thay lý do của một kết quả cuối trả 409. Lý do thiếu/rỗng từ SERVER trả 400 và yêu cầu vẫn `PENDING`.

## Dòng món, pha chế và đóng lượt

| Endpoint | Đầu vào, quyền và điều kiện | Response, lỗi và hiệu lực |
| --- | --- | --- |
| `PATCH /orders/:orderId/items/:itemId` | Khách đúng lượt hoặc SERVER. `quantity` tùy chọn nguyên 1–100, `note` và `reason` tối đa 1.000, `cancel` boolean. Sửa số lượng/ghi chú hoặc hủy thường chỉ khi `OPEN` và dòng còn `CONFIRMED`. Tăng số lượng kiểm tra món còn phục vụ và giữ giá đã chốt | 200 `{order,item,auditLog}`. Ghi thay đổi và nhật ký cùng nhau. 403 sai quyền, 404 đơn/dòng không khớp, 409 nếu đã chuyển trạng thái hoặc bị khóa. Nhánh xác nhận món báo hết đổi ở Task 04 |
| `PATCH /order-items/:itemId/status` | BARISTA. Body `{status}` nhận `PREPARING` hoặc `READY`. Chuỗi cho phép `CONFIRMED → PREPARING → READY` | 200 `{order,item}`, ghi dấu vết chuyển trạng thái. Nhảy bước, lặp hoặc quay lui trả 409 với dữ liệu giữ nguyên |
| `POST /order-items/:itemId/unavailable` | BARISTA. Body `{reason}` là chuỗi trim 1–1.000. Chỉ từ `CONFIRMED/PREPARING` | 200 `{order,item}`. Lưu `UNAVAILABLE`, lý do và audit. Body sai 400, sai trạng thái 409. Lặp không tạo thêm audit. Quy tắc tiền đổi ở Task 04 |
| `POST /order-items/:itemId/served` | SERVER. Body `{}`. Chỉ từ `READY` | 200 `{order,item}`, dòng `SERVED`. Lặp hoặc giao trước khi sẵn sàng trả 409, không ghi giao lần nữa |
| `POST /sessions/:sessionId/close-empty` | SERVER. Body `{}`. Lượt mở, không yêu cầu chờ, không món tính tiền. Ở Task 04, món chưa xác nhận hủy vẫn chặn | 200 `{session,order,table}`. Kết thúc lượt, bàn `EMPTY`, đơn nếu có bị `CANCELLED`. Giữ trạng thái đóng khi retry, không sinh khoản thu |
| `GET /service/pos/overview` | SERVER. Không filter/body | 200 `{tables,pendingRequests,openOrders,shiftPaidVnd,shiftStartedAt?}`. Tổng theo phiên đăng nhập |
| `GET /service/kds/queue` | BARISTA. Không filter/body | 200 `{queue,ready}`. Chỉ món chính thức đã commit, không có yêu cầu tạm |

Các thao tác yêu cầu vai trò riêng trả 401 khi thiếu phiên và 403 khi sai vai trò. Các ID lấy từ response duyệt hoặc `OrderDto.items`. ID vắng trả 404. Trong Task 05, sửa hoặc gọi thêm vào đơn `PAYMENT_PENDING` trả 409 `ORDER_LOCKED_FOR_PAYMENT`.

### Task 04 — Món báo hết chờ khách xác nhận

Giữ mã wire `UNAVAILABLE` cho dòng đã báo lý do. Trên đơn đang mở, mã này biểu thị món chờ khách xử lý. Tiền của dòng còn trong `order.totalVnd` và `remainingVnd`. Sau báo hết, KDS dừng xử lý dòng, khách thấy lý do, POS bị chặn chốt/thu và đóng lượt với 409 `UNRESOLVED_UNAVAILABLE_ITEMS` nếu vẫn còn dòng chờ xử lý. Quy tắc áp dụng cả `POST /invoices` trong Task 04 và các endpoint chốt/xác nhận trong Task 05.

Chủ lượt xác nhận hủy bằng `PATCH /orders/:orderId/items/:itemId` với `{cancel:true,reason?}`. Thao tác chỉ thành công lúc đơn mở và dòng chưa được trả tiền. Với dòng `UNAVAILABLE`, chỉ token của khách đúng lượt được xác nhận, cùng quyền sửa/hủy thông thường của SERVER trên dòng `CONFIRMED`. Sửa số lượng, sửa ghi chú hoặc xác nhận lại trên dòng ngoài điều kiện trả 409. Xác nhận ghi `CANCELLED`, lưu audit và lý do gốc, rồi mới trừ tiền dòng. Body kết hợp `cancel:true` với `quantity` hoặc `note` trả 400. Việc đặt món thay thế vẫn là lần gửi mới.

Hoá đơn và tổng đã ghi của lượt kết thúc trước thay đổi giữ cách tính lịch sử. Đơn còn mở có dòng `UNAVAILABLE` được xử lý theo trạng thái chờ xác nhận khi phát hành Task 04. Khi triển khai, xác minh các lượt còn mở loại này bằng fixture tương thích.

### Ví dụ từ seed

Dùng [ba phiên nhân viên](auth-catalog.md#health-và-phiên-nhân-viên) và helper [Send-Cafe](README.md#cách-chạy-ví-dụ). Các ví dụ bắt đầu ở bàn trống trên DB test mới. Hai dòng của B05 có hai Caffè Americano giá 65.000 ₫/ly và một Iced Matcha Latte giá 85.000 ₫. Các phép lấy ID chọn từ response theo mã món seed.

~~~powershell
$items = (Send-Cafe GET '/menu').Body.items
$coffee = $items | Where-Object code -eq 'CAFFE-AMERICANO'
$tea = $items | Where-Object code -eq 'ICED-MATCHA-LATTE'
$cafeCart = @(
    @{ menuItemId = $coffee.id; quantity = 2; expectedPriceVnd = 65000 }
    @{ menuItemId = $tea.id; quantity = 1; expectedPriceVnd = 85000 }
)
Send-Cafe GET '/tables/QR-B05/access' # 200, hasSessionAccess = false, order = null
$placed = Send-Cafe POST '/orders' -Headers @{ 'Idempotency-Key' = [guid]::NewGuid().ToString() } -Json @{
    qrCode = 'QR-B05'; items = $cafeCart
} # 202, mode = PENDING, request.totalVnd = 215000
$requestId = $placed.Body.request.id
$pendingHeaders = @{ 'x-pending-token' = $placed.Body.pendingToken }
Send-Cafe GET "/order-requests/$requestId" -Headers $pendingHeaders # 200, mode = PENDING
Send-Cafe GET '/service/pos/overview' -Headers $server # 200, pendingRequests có requestId
$approved = Send-Cafe POST "/orders/$requestId/approve" -Headers $server -Json @{}
# 200, order.status = OPEN, order.totalVnd = 215000, sessionToken có giá trị
$orderId = $approved.Body.order.id
$guest = @{ 'x-session-token' = $approved.Body.sessionToken }
$coffeeLine = ($approved.Body.order.items | Where-Object menuItemId -eq $coffee.id).id
$teaLine = ($approved.Body.order.items | Where-Object menuItemId -eq $tea.id).id
Send-Cafe GET "/orders/$orderId" -Headers $guest # 200, items có 2 dòng
Send-Cafe PATCH "/orders/$orderId/items/$coffeeLine" -Headers $guest -Json @{ note = 'Ít đá' }
# 200, item.note = Ít đá, order.totalVnd = 215000
Send-Cafe GET '/service/kds/queue' -Headers $barista # 200, queue có 2 dòng vừa duyệt
Send-Cafe PATCH "/order-items/$coffeeLine/status" -Headers $barista -Json @{ status = 'PREPARING' }
Send-Cafe PATCH "/order-items/$coffeeLine/status" -Headers $barista -Json @{ status = 'READY' }
Send-Cafe POST "/order-items/$coffeeLine/served" -Headers $server -Json @{}
# Mỗi request 200, item.status lần lượt PREPARING, READY, SERVED
Send-Cafe POST "/order-items/$teaLine/unavailable" -Headers $barista -Json @{ reason = 'Hết nguyên liệu' }
# 200, item.status = UNAVAILABLE. Baseline có order.totalVnd = 130000, Task 04 giữ 215000.
~~~

Chạy yêu cầu dưới sau Task 04 và trước khi Task 05 chuyển luồng thu. Đây là ca từ chối của PA04.

~~~powershell
Send-Cafe POST '/invoices' -Headers $server -Json @{ orderId = $orderId; paymentMethod = 'CASH' }
# 409, UNRESOLVED_UNAVAILABLE_ITEMS
~~~

Cả baseline và Task 04 đều có thể tiếp tục bằng xác nhận hủy của khách khi đơn còn mở.

~~~powershell
Send-Cafe PATCH "/orders/$orderId/items/$teaLine" -Headers $guest -Json @{ cancel = $true }
# 200, item.status = CANCELLED, order.totalVnd = 130000
~~~

Tách riêng nhánh dưới trên B03 trống để kiểm gọi thêm và đóng không thu. Duyệt yêu cầu đầu và lấy session/token như B05. Dùng hai dòng chưa pha của B03 để giữ độc lập với kịch bản thanh toán B05.

~~~powershell
$initial = Send-Cafe POST '/orders' -Json @{
    qrCode = 'QR-B03'; items = @(@{ menuItemId = $coffee.id; quantity = 1 })
}
$b03Request = $initial.Body.request.id
$b03 = Send-Cafe POST "/orders/$b03Request/approve" -Headers $server -Json @{}
$b03Order = $b03.Body.order.id
$b03Guest = @{ 'x-session-token' = $b03.Body.sessionToken }
$added = Send-Cafe POST "/orders/$b03Order/items" -Headers $b03Guest -Json @{
    items = @(@{ menuItemId = $tea.id; quantity = 1 })
} # 201, items.Count = 2, totalVnd = 150000
foreach ($line in $added.Body.items) {
    Send-Cafe PATCH "/orders/$b03Order/items/$($line.id)" -Headers $b03Guest -Json @{ cancel = $true }
}
Send-Cafe POST "/sessions/$($b03.Body.session.id)/close-empty" -Headers $server -Json @{}
# 200, session.status = CLOSED, table.status = EMPTY, order.status = CANCELLED
~~~

B06 trống kiểm từ chối hoặc tự hủy. Tạo một yêu cầu bằng `POST /orders`, sao chép `request.id` và `pendingToken` vào `$b06Request`, `$b06Guest`. Trên baseline, gọi `POST /orders/$b06Request/cancel` với header `$b06Guest` và body `{}`, chờ 200 `CANCELLED`. Với Task 07, tạo yêu cầu mới và thay thao tác bằng:

~~~powershell
Send-Cafe POST "/orders/$b06Request/cancel" -Headers $server -Json @{ reason = 'Khách đổi ý' }
# 200, request.status = REJECTED
Send-Cafe GET "/order-requests/$b06Request" -Headers $b06Guest
# 200, mode = REJECTED, request.rejectionReason = Khách đổi ý
Send-Cafe POST "/orders/$b06Request/approve" -Headers $server -Json @{}
# 409, REQUEST_ALREADY_PROCESSED, không tạo đơn chính thức
~~~
