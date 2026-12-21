# API G18 Coffee

## Điểm vào và quy ước

Base path REST là `/api`. Web gọi cùng origin. Vite chuyển tiếp REST và `/socket.io` ở môi trường dev. Khi kiểm trực tiếp, dùng `http://127.0.0.1:3001/api` với cấu hình mặc định trong [README](../../README.md). Các ví dụ ghi đường dẫn tương đối dưới base path.

- Công khai gồm health, menu, danh sách bàn và kiểm tra QR. Mã QR xác định bàn.
- Nhân viên dùng `Authorization: Bearer <accessToken>` từ đăng nhập. Vai trò do server đọc từ phiên hợp lệ.
- Khách dùng `x-pending-token` cho yêu cầu của mình hoặc `x-session-token` cho lượt phục vụ của mình. Đây là hai loại thông tin phiên riêng.
- Gửi JSON object cho thao tác ghi. Tiền là số nguyên VND. Thời điểm trả về ở ISO 8601. Khoảng ngày báo cáo tính theo UTC+7.
- Các API hiện hành dùng schema Zod bỏ khóa không khai báo, hoặc đọc danh sách trường được ghi trong từng resource. Đối với hành vi PA04 được đánh dấu bên dưới, khóa body lạ bị từ chối 400. Filter query lạ được bỏ qua, trừ khi đặc tả nói rõ.
- Duyệt đơn, tạo yêu cầu và gọi thêm nhận `Idempotency-Key`. Client tái dùng key cho cùng một ý định khi mất phản hồi. Các endpoint ghi hóa đơn PA04 yêu cầu key. Chi tiết từng thao tác nằm ở [Hóa đơn](billing.md).

Cấu trúc lỗi chung có `code`, `message`, và tùy trường hợp có `details` dạng object. Lỗi Zod có thể trả `details.issues`. Client đọc `code` để chọn hành động tiếp theo.

~~~json
{"code":"VALIDATION_ERROR","message":"Dữ liệu gửi lên không hợp lệ."}
~~~

| HTTP | Hành vi |
| --- | --- |
| 200 / 201 / 202 / 204 | Đọc hoặc cập nhật thành công / tạo bản ghi / lưu yêu cầu tạm / thành công với body rỗng |
| 400 | Dữ liệu hay JSON sai |
| 401 | Thiếu hoặc hết phiên nhân viên hợp lệ |
| 403 | Sai quyền vai trò, tài nguyên hoặc bàn ngừng dùng |
| 404 | Tài nguyên hoặc route không tồn tại |
| 409 | Xung đột trạng thái, dữ liệu trùng, giá đổi, hoặc key được dùng cho nội dung khác |
| 410 | Yêu cầu tạm đã hết hạn hoặc ngoài thời hạn tra cứu |
| 429 | Đăng nhập quá giới hạn |
| 500 | Lỗi xử lý/hạ tầng. Response lỗi giữ cấu trúc chung |

## Các endpoint

Cột thời điểm phân biệt API hiện hành với quy tắc mới sẽ có ở task được chỉ định. Các phần PA04 là đặc tả để review trước khi triển khai.

| Method | Path | Quyền / tài nguyên | Thời điểm | Đặc tả |
| --- | --- | --- | --- | --- |
| GET | `/health` | Công khai | Hiện hành | [Phiên và danh mục](auth-catalog.md) |
| POST | `/auth/login` | Công khai | Hiện hành | [Phiên và danh mục](auth-catalog.md) |
| GET | `/auth/me` | Nhân viên có phiên | Hiện hành | [Phiên và danh mục](auth-catalog.md) |
| POST | `/auth/logout` | Nhân viên có phiên | Hiện hành | [Phiên và danh mục](auth-catalog.md) |
| GET | `/menu` | Công khai | Hiện hành | [Phiên và danh mục](auth-catalog.md) |
| GET | `/tables` | Công khai | Hiện hành | [Phiên và danh mục](auth-catalog.md) |
| GET | `/admin/categories` | MANAGER | Hiện hành | [Phiên và danh mục](auth-catalog.md) |
| GET / POST | `/admin/menu-items` | MANAGER | Hiện hành | [Phiên và danh mục](auth-catalog.md) |
| PATCH / DELETE | `/admin/menu-items/:id` | MANAGER | Hiện hành | [Phiên và danh mục](auth-catalog.md) |
| GET / POST | `/admin/tables` | MANAGER | Hiện hành | [Phiên và danh mục](auth-catalog.md) |
| PATCH | `/admin/tables/:id` | MANAGER | Hiện hành | [Phiên và danh mục](auth-catalog.md) |
| GET / POST | `/admin/accounts` | MANAGER | Hiện hành | [Phiên và danh mục](auth-catalog.md) |
| PATCH | `/admin/accounts/:id` | MANAGER | Hiện hành | [Phiên và danh mục](auth-catalog.md) |
| GET | `/tables/:qrCode/access` | Công khai, dữ liệu riêng dùng token đúng lượt | Hiện hành | [Đơn và phục vụ](orders.md) |
| POST | `/orders` | Khách tại bàn, token lượt nếu gửi kèm | Hiện hành | [Đơn và phục vụ](orders.md) |
| GET | `/order-requests/:id` | Chủ yêu cầu | Hiện hành, bổ sung kết quả ở Task 07 | [Đơn và phục vụ](orders.md) |
| POST | `/orders/:requestId/approve` | SERVER | Hiện hành, chặn duyệt yêu cầu đã từ chối ở Task 07 | [Đơn và phục vụ](orders.md) |
| POST | `/orders/:requestId/cancel` | Chủ yêu cầu hoặc SERVER | Hiện hành, bổ sung lý do ở Task 07 | [Đơn và phục vụ](orders.md) |
| GET | `/orders/:orderId` | Nhân viên hoặc khách thuộc lượt mở | Hiện hành | [Đơn và phục vụ](orders.md) |
| POST | `/orders/:orderId/items` | Khách thuộc lượt mở | Hiện hành | [Đơn và phục vụ](orders.md) |
| PATCH | `/orders/:orderId/items/:itemId` | Khách thuộc lượt hoặc SERVER theo trạng thái | Hiện hành, đổi quy tắc món báo hết ở Task 04 | [Đơn và phục vụ](orders.md) |
| PATCH | `/order-items/:itemId/status` | BARISTA | Hiện hành | [Đơn và phục vụ](orders.md) |
| POST | `/order-items/:itemId/unavailable` | BARISTA | Hiện hành, đổi hành vi tính tiền ở Task 04 | [Đơn và phục vụ](orders.md) |
| POST | `/order-items/:itemId/served` | SERVER | Hiện hành | [Đơn và phục vụ](orders.md) |
| POST | `/sessions/:sessionId/close-empty` | SERVER | Hiện hành, bổ sung điều kiện ở Task 04 | [Đơn và phục vụ](orders.md) |
| GET | `/service/pos/overview` | SERVER | Hiện hành | [Đơn và phục vụ](orders.md) |
| GET | `/service/kds/queue` | BARISTA | Hiện hành | [Đơn và phục vụ](orders.md) |
| POST | `/invoices` | SERVER | Hiện hành tới Task 04, từ Task 05 dùng cho tra lại kết quả cũ | [Hóa đơn](billing.md) |
| GET | `/orders/:orderId/invoices` | SERVER / MANAGER | Hiện hành, bổ sung hóa đơn chờ và hủy ở Task 05 | [Hóa đơn](billing.md) |
| POST | `/orders/:orderId/invoices` | SERVER | PA04, Task 05; thêm phân bổ riêng ở Task 06 | [Hóa đơn](billing.md) |
| POST | `/invoices/:invoiceId/confirm` | SERVER | PA04, Task 05 | [Hóa đơn](billing.md) |
| POST | `/invoices/:invoiceId/cancel` | SERVER | PA04, Task 05 | [Hóa đơn](billing.md) |
| GET | `/reports/orders` | MANAGER | Hiện hành, bổ sung lọc mã ở Task 09 | [Báo cáo](reports.md) |
| GET | `/reports/orders/:orderId` | MANAGER | Hiện hành | [Báo cáo](reports.md) |
| GET | `/reports/revenue` | MANAGER | Hiện hành, đối soát nhiều khoản thu ở Task 06 | [Báo cáo](reports.md) |

## Cách chạy ví dụ

Dùng cơ sở dữ liệu riêng đã migrate và seed. Các ví dụ là cặp request và phần response cần đối chiếu. Thay `$token` hoặc `<id>` bằng giá trị lấy từ bước trước. Các mã như `QR-B05` là dữ liệu seed. Chạy mỗi nhánh thay đổi trên fixture độc lập. Các dòng có chữ PA04 cần đợi task tương ứng triển khai.

PowerShell có thể dùng helper sau để gửi từng request, kể cả khi kiểm lỗi. Giữ token trong biến của terminal. In phần response cần đối chiếu theo từng ví dụ.

~~~powershell
$base = 'http://127.0.0.1:3001/api'
function Send-Cafe {
    param(
        [string]$Method,
        [string]$Path,
        [hashtable]$Headers = @{},
        [object]$Json
    )
    $requestOptions = @{
        Method = $Method
        Uri = "$base$Path"
        Headers = $Headers
        UseBasicParsing = $true
        ErrorAction = 'Stop'
    }
    if ($PSBoundParameters.ContainsKey('Json')) {
        $requestOptions.ContentType = 'application/json'
        $requestOptions.Body = ConvertTo-Json -InputObject $Json -Depth 10 -Compress
    }
    if ((Get-Command Invoke-WebRequest).Parameters.ContainsKey('SkipHttpErrorCheck')) {
        $requestOptions.SkipHttpErrorCheck = $true
    }
    try {
        $result = Invoke-WebRequest @requestOptions
        $status = [int]$result.StatusCode
        $content = $result.Content
    } catch {
        if (-not $_.Exception.Response) { throw }
        $status = [int]$_.Exception.Response.StatusCode
        $content = $_.ErrorDetails.Message
    }
    [pscustomobject]@{
        Status = $status
        Body = if ($content) { $content | ConvertFrom-Json }
    }
}
~~~

## Realtime

Socket.IO dùng `/socket.io`. Nhân viên gửi `{ token }` trong handshake. Event `room:join` trả ack `{ ok, room?, error? }`. SERVER dùng phòng `pos` và BARISTA dùng `kds`. Chủ yêu cầu dùng `{ room: 'pending', pendingRequestId, pendingToken }`. Khách thuộc lượt dùng `{ room: 'session', sessionId, sessionToken }`. Đăng nhập hợp lệ rồi join `pos` cho ack `ok: true` nếu vai trò là SERVER. BARISTA join `pos` cho ack `ok: false`.

Các event `order:pending`, `order:confirmed`, `order:updated`, `item:updated` và `session:closed` báo có thay đổi. Client tải lại REST sau reconnect hoặc khi nhận sự kiện. Chủ yêu cầu lấy token lượt qua REST có kiểm quyền khi được duyệt.

## Changes

| Ngày | Thay đổi | Lý do |
| --- | --- | --- |
| 2026-12-21 | Đối chiếu REST hiện hành với `2fd85ef` và ghi đặc tả PA04 cho báo hết, hóa đơn chờ, tách khoản thu, từ chối yêu cầu và lọc mã đơn | Thực hiện phạm vi đã chọn ở `556468a`. Đưa contract lên review trước các task triển khai. |
