# Phiên, thực đơn và quản trị danh mục

Các endpoint trong tài liệu này mô tả hành vi hiện hành. DTO dùng trong client nằm ở [auth.ts](../../packages/contracts/src/auth.ts) và [catalog.ts](../../packages/contracts/src/catalog.ts). Response ví dụ ghi các trường cần kiểm. Object đầy đủ có thể chứa metadata của resource. Dùng base path và helper ở [mục cách chạy](README.md#cách-chạy-ví-dụ).

## Health và phiên nhân viên

| Endpoint | Đầu vào và quyền | Kết quả và lưu trữ |
| --- | --- | --- |
| `GET /health` | Công khai. Không có body hay filter | 200 với `status` là `ok` và `persistence` là `postgresql` hoặc `memory` |
| `POST /auth/login` | Công khai. `username` chuỗi 1–100 sau trim, `password` chuỗi 1–200, `keepSignedIn` boolean tùy chọn | 200 `{accessToken,expiresAt,user,token,staff}`. Mỗi lần thành công tạo phiên 12 giờ hoặc 7 ngày nếu chọn ghi nhớ. 401 cho thông tin sai, 403 cho tài khoản đã khóa khi xác thực đúng mật khẩu. Thiếu dữ liệu trả 400. Vượt 10 lần thử thất bại trong cửa sổ một phút theo cặp IP kết nối và tên tài khoản trả 429 |
| `GET /auth/me` | Bearer hợp lệ của một trong ba vai trò. Không có body | 200 với `user` và các trường tương thích ở root. 401 nếu phiên hết hạn/thu hồi |
| `POST /auth/logout` | Bearer của chính phiên cần thu hồi. Gửi `{}` | 204. Thu hồi phiên và kết nối realtime tương ứng. Dùng lại token đã thu hồi trả 401 |

Ví dụ trên seed cục bộ dùng ba tài khoản demo trong [README](../../README.md#cài-và-chạy-lần-đầu). Hãy lưu Bearer vào `$server`, `$barista` hoặc `$manager` theo đúng vai trò. Đăng xuất bằng một phiên riêng khi cần dùng các ví dụ sau với phiên chính.

~~~powershell
Send-Cafe GET '/health'                               # 200, status = ok
$managerLogin = Send-Cafe POST '/auth/login' -Json @{
    username = 'manager'; password = 'Manager@123'
}
$manager = @{ Authorization = "Bearer $($managerLogin.Body.accessToken)" }
Send-Cafe GET '/auth/me' -Headers $manager             # 200, user.role = MANAGER
$serverLogin = Send-Cafe POST '/auth/login' -Json @{
    username = 'server'; password = 'Server@123'
}
$server = @{ Authorization = "Bearer $($serverLogin.Body.accessToken)" }
$baristaLogin = Send-Cafe POST '/auth/login' -Json @{
    username = 'barista'; password = 'Barista@123'
}
$barista = @{ Authorization = "Bearer $($baristaLogin.Body.accessToken)" }
$logoutLogin = Send-Cafe POST '/auth/login' -Json @{
    username = 'server'; password = 'Server@123'
}
$logoutHeaders = @{ Authorization = "Bearer $($logoutLogin.Body.accessToken)" }
Send-Cafe POST '/auth/logout' -Headers $logoutHeaders -Json @{} # 204, body rỗng
Send-Cafe GET '/auth/me' -Headers $logoutHeaders        # 401, UNAUTHORIZED
~~~

Đăng nhập thành công có `user.username` khớp tài khoản và `expiresAt` ở tương lai. Dùng chính `accessToken` làm Bearer trong ca đọc phiên. [DTO đăng nhập](../../packages/contracts/src/auth.ts)

## Danh mục công khai và quản trị

Các endpoint danh mục thiếu hợp đồng query nên bỏ qua query được gửi kèm. Các ký hiệu `:id` là ID đã có từ response tạo hoặc danh sách. Chuỗi ký hiệu `Text` được trim, dài 1–200. Các thao tác đọc trả `{items:[...]}`.

| Endpoint | Quyền, đầu vào và điều kiện | Kết quả |
| --- | --- | --- |
| `GET /menu` | Công khai. Không có body | 200 `MenuResponse`, ẩn `NGUNG_BAN` và có giá cho món đang hiển thị |
| `GET /tables` | Công khai. Không có body | 200 `{items: PublicTableDto[]}`, chỉ bàn `ACTIVE` |
| `GET /admin/categories` | MANAGER. Không có body | 200 `{items: CategoryDto[]}`, theo `sortOrder` |
| `GET /admin/menu-items` | MANAGER. Không có body | 200 `{items: AdminMenuItemDto[]}`, gồm `hasTransactions` |
| `POST /admin/menu-items` | MANAGER. Cần `name` và `categoryId` dạng Text, `priceVnd` nguyên 1–10.000.000. Tùy chọn `code` dạng Text, `description` tối đa 2.000, `status` thuộc `CON_MON/TAM_HET/NGUNG_BAN`. Mặc định tạo code và `CON_MON` | 201 đối tượng món có `id` và giá đã lưu. FK/code xung đột trả 409. Gửi lại là thao tác tạo mới |
| `PATCH /admin/menu-items/:id` | MANAGER. Các trường POST đều tùy chọn | 200 món sau cập nhật. 404 nếu ID vắng. Chỉ cập nhật trường gửi lên |
| `DELETE /admin/menu-items/:id` | MANAGER. Không có body. Món còn lịch sử giao dịch bị chặn | 204 nếu xóa. 409 `MENU_ITEM_HAS_TRANSACTIONS` nếu đã được dùng. Retry sau khi đã xóa trả 404 |
| `GET /admin/tables` | MANAGER. Không có body | 200 `{items: AdminTableDto[]}`, gồm `hasOpenSession` |
| `POST /admin/tables` | MANAGER. Cần `code`, `name`, `area`, `qrCode` dạng Text và `operationalStatus` thuộc `ACTIVE/INACTIVE`. Mã bàn và QR phải duy nhất | 201 bàn vừa tạo. Trùng mã trả 409. Retry cùng mã bị từ chối |
| `PATCH /admin/tables/:id` | MANAGER. Các trường POST đều tùy chọn. Bàn có lượt mở không chuyển được sang `INACTIVE` | 200 bàn sau cập nhật. 404 nếu ID vắng, 409 `TABLE_HAS_OPEN_SESSION` hoặc xung đột dữ liệu. Đổi QR là lưu mã mới qua PATCH hiện có |
| `GET /admin/accounts` | MANAGER. Không có body | 200 `{items: AccountDto[]}`. Payload chỉ gồm thông tin quản trị tài khoản |
| `POST /admin/accounts` | MANAGER. Cần `username`, `fullName` dạng Text, `role` thuộc ba vai trò, `password` dài 8–200. `isActive` tùy chọn, mặc định true | 201 `AccountDto` với `id` vừa tạo. Trùng username trả 409. Retry cùng username bị từ chối |
| `PATCH /admin/accounts/:id` | MANAGER. Các trường POST tùy chọn. Cho phép `resetPassword` 8–200. Nếu gửi cùng `password`, hai giá trị phải giống nhau. Cấm tự khóa hoặc tự hạ quyền | 200 `AccountDto`. 404 nếu ID vắng. Đổi mật khẩu, vai trò hoặc khóa có thể thu hồi phiên cũ theo thay đổi thực tế |

Lỗi quyền chung là 401/403. Các trường không hợp lệ do schema trả 400. Trường lạ bị bỏ qua. Tạo, sửa và xóa không yêu cầu key retry. Chi tiết field response danh sách dùng DTO liên kết ở đầu tài liệu.

### Ví dụ danh mục

Chạy sau khi đăng nhập ở trên. Tạo dữ liệu riêng cho các thao tác ghi. Món thử được xóa trước khi dùng trong bất kỳ đơn nào. Mã bàn và tên tài khoản dùng hậu tố mới để có thể chạy lại. Các ca theo [đơn và phục vụ](orders.md) dùng bàn seed riêng.

~~~powershell
$menu = Send-Cafe GET '/menu'                               # 200, items
Send-Cafe GET '/tables'                                     # 200, có QR-B05
$categories = Send-Cafe GET '/admin/categories' -Headers $manager # 200, items[].id
Send-Cafe GET '/admin/menu-items' -Headers $manager         # 200, items[].hasTransactions
$dish = Send-Cafe POST '/admin/menu-items' -Headers $manager -Json @{
    name = 'Cà phê thử danh mục'
    categoryId = $categories.Body.items[0].id
    priceVnd = 30000
}
# 201, priceVnd = 30000 và status = CON_MON
$dishPath = "/admin/menu-items/$($dish.Body.id)"
Send-Cafe PATCH $dishPath -Headers $manager -Json @{ priceVnd = 32000 } # 200, priceVnd = 32000
Send-Cafe DELETE $dishPath -Headers $manager                # 204, body rỗng
Send-Cafe GET '/admin/tables' -Headers $manager             # 200, items[].hasOpenSession
$suffix = [guid]::NewGuid().ToString('N')
$createdTable = Send-Cafe POST '/admin/tables' -Headers $manager -Json @{
    code = "B-$suffix"; name = 'Bàn thử'; area = 'Test'
    qrCode = "QR-$suffix"; operationalStatus = 'ACTIVE'
}
# 201, qrCode = QR-<suffix> và operationalStatus = ACTIVE
Send-Cafe PATCH "/admin/tables/$($createdTable.Body.id)" -Headers $manager -Json @{
    name = 'Bàn thử đã đổi tên'
} # 200, name theo giá trị vừa gửi
Send-Cafe GET '/admin/accounts' -Headers $manager           # 200, items[].role
$staff = Send-Cafe POST '/admin/accounts' -Headers $manager -Json @{
    username = "serv-$suffix"; fullName = 'Phục vụ thử'
    password = 'Testing@123'; role = 'SERVER'
}
# 201, role = SERVER và isActive = true
Send-Cafe PATCH "/admin/accounts/$($staff.Body.id)" -Headers $manager -Json @{
    isActive = $false
} # 200, isActive = false
Send-Cafe GET '/admin/tables' -Headers $server              # 403, FORBIDDEN
~~~
