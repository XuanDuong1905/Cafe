# Hóa đơn, chốt tiền và xác nhận thu

Phạm vi nghiệp vụ đã chọn ở [Task 01](../../tasks/plan.md#quyết-định-nghiệm-thu-cho-task-01). Các thao tác ghi chỉ dành cho SERVER. SERVER và MANAGER được đọc lịch sử theo đơn. Các mã ID lấy từ response tạo đơn/hóa đơn, dạng chuỗi 1–200 sau trim ở API PA04. Tiền và số lượng tính trên server. Client không gửi tổng tiền hoặc thông tin người thu.

## API theo từng mốc

| Endpoint | Đầu vào và điều kiện | Kết quả |
| --- | --- | --- |
| `POST /invoices`, hiện hành tới Task 04 | Body `{orderId,paymentMethod,allocations?}`. `paymentMethod` thuộc `CASH/BANK_TRANSFER`. Nếu có allocations phải khớp toàn bộ món tính tiền. Mọi món tính tiền đã giao, bàn không còn yêu cầu chờ, đơn mới chưa từng thu phần nào. Task 04 chặn món chưa xác nhận hủy | 201 `{receipt,invoice,order,session,table,closedSession}`, đóng lượt. Body thiếu/sai hoặc phân bổ thiếu trả 400. Sai trạng thái trả 409. Retry cùng key và nội dung trả lại hóa đơn đã ghi |
| `POST /invoices`, sau Task 05 | Giữ đầu vào cũ để tra lại lần thu đã ghi. Cần key đã lưu cùng nội dung cũ | 201 khi tìm được kết quả cũ đúng key và ý định. 409 `PAYMENT_CONFIRMATION_REQUIRED` cho thao tác thu mới, hoặc `IDEMPOTENCY_CONFLICT` khi dùng key đã ghi cho nội dung khác. Cả hai phản hồi từ chối giữ nguyên dữ liệu |
| `GET /orders/:orderId/invoices` | SERVER hoặc MANAGER. Không body. `orderId` lấy từ đơn chính thức | 200 `{orderId,totalVnd,paidVnd,remainingVnd,invoices}`. Mảng `invoices` gồm các khoản đã thu. Task 05 bổ sung `pendingInvoice` nullable và `cancelledInvoices`. Thiếu đơn trả 404 |
| `POST /orders/:orderId/invoices` | Task 05. Body `{}` chốt toàn bộ phần chưa thu. Task 06 nhận thêm `{allocations}` để chốt riêng. Đơn mở, lượt chưa đóng, không có hóa đơn chờ hoặc món báo hết chưa xử lý. Chốt toàn bộ cần giao đủ và còn tiền phải thu | 201 `{invoice,order,table}`. Hóa đơn `PENDING`, đơn và bàn `PAYMENT_PENDING`. Chưa tăng `paidVnd` hay `paidQuantity`. Tạo và khóa đơn trong một transaction |
| `POST /invoices/:invoiceId/confirm` | Task 05. Body `{paymentMethod}` với `CASH/BANK_TRANSFER`. Hóa đơn đang `PENDING` của lượt mở. Kiểm lại số lượng đủ điều kiện tại thời điểm ghi | 200 `{invoice,receipt,order,session,table,closedSession}`. `invoice.status:"PAID"`. Ghi đúng khoản thu một lần. Nếu còn dư thì đơn `OPEN`, bàn `OCCUPIED` và `closedSession:false`. Khi đủ điều kiện đóng thì đơn `PAID`, bàn `EMPTY`, lượt đóng và `closedSession:true` |
| `POST /invoices/:invoiceId/cancel` | Task 05. Body `{reason}`, trim 1–1.000 ký tự. Hóa đơn đang `PENDING` | 200 `{invoice,order,table}`. Lưu `CANCELLED` cùng lý do, người và thời điểm hủy. Đơn `OPEN`, bàn `OCCUPIED`. Giải phóng phân bổ chờ, giữ lịch sử. Hóa đơn đã thu trả 409 |

Ở PA04, các object body chỉ có trường liệt kê. Body sai kiểu, khóa lạ, số lượng không nguyên dương hoặc vượt 100 trong một dòng phân bổ, ID dòng trùng trong một lần chốt, mảng phân bổ rỗng hoặc quá 100 mục trả 400 `VALIDATION_ERROR`. Task 05 chấp nhận `{}` cho chốt toàn bộ. Đầu vào `allocations` bắt đầu được nhận ở Task 06. Khi gửi danh sách, mỗi phần tử cần `{orderItemId,quantity}`. `orderItemId` phải thuộc đơn và `quantity` phải nằm trong phần đã giao và chưa thu.

Các lỗi quyền là 401 hoặc 403. Thiếu đơn trả 404 `ORDER_NOT_FOUND`. Thiếu hóa đơn trả 404 `NOT_FOUND`. Đơn đã khóa hoặc đã có hóa đơn chờ trả 409 `ORDER_LOCKED_FOR_PAYMENT`. Dòng chưa giao, lượng vượt phần còn lại, hóa đơn đã kết thúc hoặc không còn khoản hợp lệ để chốt trả 409 `INVALID_STATE_TRANSITION`. Món chờ xác nhận hủy trả 409 `UNRESOLVED_UNAVAILABLE_ITEMS`. Khi còn yêu cầu tạm làm lượt chưa đủ điều kiện đóng, trả 409 `CONCURRENT_MODIFICATION`. Server trả lỗi sau rollback với trạng thái giữ nguyên.

## Trạng thái, retry và đối soát

- Chỉ có một hóa đơn `PENDING` cho mỗi đơn. Một đơn vị món chỉ nằm trong một hóa đơn `PENDING` hoặc `PAID`. Các thao tác chốt, thu, hủy và thay đổi dòng phải kiểm tra lại điều kiện trong cùng ranh giới lưu trữ phù hợp với DB. Một ca thu bị từ chối giữ nguyên hóa đơn, đơn, lượt, bàn và `paidQuantity`.
- Đang có hóa đơn chờ thì khóa gọi thêm, sửa hoặc hủy món. Chốt riêng được chọn phần chưa thu của dòng `SERVED` khi dòng khác còn pha. Mọi kiểu chốt đều bị chặn khi có `UNAVAILABLE` chờ xác nhận. Khi thu hết phần đã chọn, bàn vẫn mở nếu còn món chưa giao, khoản chưa thu hoặc lượt chưa thỏa điều kiện đóng. Nếu thu lần cuối có thể đóng lượt, transaction kiểm tra không còn yêu cầu tạm tại bàn. Khi còn yêu cầu tạm làm lượt chưa đủ điều kiện đóng, phục vụ xử lý yêu cầu hoặc hủy hóa đơn chờ để mở lại.
- Ba endpoint ghi PA04 yêu cầu `Idempotency-Key` trim 1–200 ký tự. Lấy key ngẫu nhiên riêng cho mỗi ý định chốt/thu/hủy, dùng lại cả key và nội dung khi mất phản hồi. So sánh ý định đã chuẩn hóa gồm tài nguyên, thao tác và body. Trật tự mảng phân bổ không đổi ý định. Cùng key và ý định trả lại mã HTTP và kết quả đã ghi lần đầu, kể cả khi đơn đã tiếp tục sang trạng thái mới. Cùng key với nội dung khác trả 409 `IDEMPOTENCY_CONFLICT`. Hai key khác nhau cạnh tranh trên cùng một hóa đơn chỉ một kết quả được commit. Sau mất phản hồi, tải lại `GET /orders/:orderId/invoices` để đối chiếu trạng thái mới nhất.
- Hóa đơn chờ trả `{id,orderId,status:"PENDING",totalVnd,allocations,createdAt,createdByStaffId}`. Trạng thái hủy trả thêm `reason,cancelledAt,cancelledByStaffId` và dùng `status:"CANCELLED"`. Hóa đơn đã thu giữ các trường của `InvoiceDto`, bổ sung `status:"PAID"` trong PA04. Response từ `GET /orders/:orderId/invoices` dùng `pendingInvoice:null` khi không có hóa đơn chờ. Hóa đơn chờ theo dõi tiền để thu, còn `paidVnd` chỉ gồm các lần đã xác nhận thu.
- Phần đã thu giữ nguyên `paidQuantity`, đơn giá và thông tin thu ngân/thời điểm. Snapshot phiếu in lấy từ lần xác nhận thu. Nội dung đổi tên bàn, món hoặc tài khoản sau đó không làm đổi phiếu lịch sử. Phiếu partial dùng nhãn `Đã thu hóa đơn`, phiếu chốt hết đơn dùng `Đã thanh toán đủ`. Tiền phụ phí/thuế là 0 theo quy tắc hiện hành.
- Các hóa đơn đã trả trước migration đọc như `PAID`. Giữ bản ghi, giá và thời điểm thu. Đơn cũ còn mở đã thu một phần chỉ tiếp tục nếu phân bổ đã thu, `paidQuantity` và tổng khoản đã thu khớp dữ liệu lưu. Nếu lệch, trả 409 `CONCURRENT_MODIFICATION` để đối soát trước khi ghi mới. Báo cáo tính theo [thời điểm xác nhận thu](reports.md).

## Ví dụ trên dữ liệu thử

Dùng phiên SERVER/BARISTA ở [đăng nhập](auth-catalog.md#health-và-phiên-nhân-viên). Tạo và duyệt đơn như [ví dụ B05](orders.md#ví-dụ-từ-seed) trên bàn khác đang trống. Hai dòng ở giá 65.000 và 85.000 ₫. Cho cả hai qua `PREPARING → READY → SERVED` để chạy kịch bản thu đủ 215.000 ₫. Gán `$payOrderId` và `$payCoffeeLine` từ response đơn vừa tạo, và tạo key bằng `[guid]::NewGuid().ToString()`.

| Mốc và bước | Request dưới `/api` | Kết quả cần kiểm |
| --- | --- | --- |
| Baseline trên đơn thử đã giao đủ | `POST /invoices` với `{"orderId":"<id>","paymentMethod":"CASH"}` và key mới | 201 `invoice.totalVnd:215000`, `order.status:"PAID"`, `closedSession:true` |
| Baseline đối soát, cũng chạy được sau thay đổi | `GET /orders/<id>/invoices` với Bearer SERVER | 200 `paidVnd:215000`, `remainingVnd:0`, một hóa đơn đã thu |
| Task 05 chốt toàn bộ trên fixture khác | `POST /orders/<id>/invoices` với `{}` và key mới | 201 `invoice.status:"PENDING"`, `invoice.totalVnd:215000`, `order.paidVnd:0` |
| Task 05 hủy nhánh chưa thu | `POST /invoices/<invoiceId>/cancel` với `{"reason":"Khách muốn gọi thêm"}` và key mới | 200 `invoice.status:"CANCELLED"`, `order.status:"OPEN"`, `order.paidVnd:0`. GET lịch sử có hóa đơn hủy và `pendingInvoice:null` |
| Task 05 thu trên một hóa đơn chờ mới | `POST /invoices/<invoiceId>/confirm` với `{"paymentMethod":"CASH"}` và key mới | 200 `invoice.status:"PAID"`, `order.paidVnd:215000`, `closedSession:true`, bàn `EMPTY` |
| Task 05 từ chối hủy sau thu | `POST /invoices/<invoiceId>/cancel` trên ID đã thu với `{"reason":"Thử hủy"}` và key mới | 409 `INVALID_STATE_TRANSITION`. Lịch sử giữ một giao dịch |
| Task 06 chốt riêng trên fixture 215.000 ₫ khác | `POST /orders/<id>/invoices` với `{"allocations":[{"orderItemId":"<coffeeLine>","quantity":1}]}` và key mới | 201 `invoice.totalVnd:65000`, chưa ghi khoản thu |
| Task 06 thu đợt đầu và gửi lại cùng lần thu | `POST /invoices/<invoiceId>/confirm` với `{"paymentMethod":"BANK_TRANSFER"}`, chạy hai lần cùng key | Cả hai 200, cùng `invoice.id`, `order.remainingVnd:150000`, `closedSession:false`. GET chỉ có thêm một hóa đơn đã thu |
| Task 06 tách quá phần chưa trả | Tách 2 ly trên cùng dòng vốn có 2 ly sau khi 1 ly đã thu, dùng key mới | 409 `INVALID_STATE_TRANSITION`. Bảo toàn 65.000 ₫ đã thu |
| Task 06 phần cuối | Chốt toàn bộ phần còn lại với `{}`, rồi xác nhận thu với key mới dành cho từng thao tác | 201 với `invoice.totalVnd:150000`, rồi 200 với `remainingVnd:0`, `closedSession:true` và đúng hai khoản thu |

Với `Send-Cafe` có thể thực hiện nhánh chốt rồi thu như sau. Dùng đơn mới giao đủ và chạy khi Task 05 đã triển khai. Chạy lại đúng câu lệnh cuối với cùng `$confirmHeaders` để xác nhận retry.

~~~powershell
$checkoutHeaders = $server + @{ 'Idempotency-Key' = [guid]::NewGuid().ToString() }
$checkout = Send-Cafe POST "/orders/$payOrderId/invoices" -Headers $checkoutHeaders -Json @{}
$invoiceId = $checkout.Body.invoice.id
$confirmHeaders = $server + @{ 'Idempotency-Key' = [guid]::NewGuid().ToString() }
$paid = Send-Cafe POST "/invoices/$invoiceId/confirm" -Headers $confirmHeaders -Json @{
    paymentMethod = 'CASH'
}
$paid.Status
$paid.Body.invoice.totalVnd
Send-Cafe GET "/orders/$payOrderId/invoices" -Headers $server
~~~
