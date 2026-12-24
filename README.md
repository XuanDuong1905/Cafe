# G18 Coffee — Quản lý quán cà phê

Web gồm thực đơn QR cho khách, POS cho phục vụ, KDS cho pha chế và trang quản trị. Khi chạy trên máy cá nhân, Docker Compose khởi động PostgreSQL và Redis. Lệnh `dev` khởi động cả API và giao diện web.

## Cài và chạy lần đầu

Cần **Node.js từ 22.12**, npm và Docker Desktop hoặc Docker Engine có Compose v2. Clone nhánh `develop`, mở terminal tại thư mục gốc của repo và khởi động Docker.

Các lệnh dưới đây dùng Windows PowerShell. Trên macOS/Linux, dùng `npm` thay cho `npm.cmd` và `cp .env.example .env` nếu chưa có `.env`.

```powershell
npm.cmd ci
if (-not (Test-Path -LiteralPath '.env')) {
    Copy-Item -LiteralPath '.env.example' -Destination '.env'
}
```

Mở `.env` và thay giá trị mẫu của `JWT_SECRET` bằng chuỗi do lệnh sau tạo ra.

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Khởi động PostgreSQL và Redis, tạo Prisma Client, áp dụng migration và nạp dữ liệu mẫu.

```powershell
docker compose up -d --wait
npm.cmd run db:generate
npm.cmd run db:deploy
npm.cmd run db:seed
npm.cmd run dev
```

Chỉ chạy `db:seed` khi thiết lập cơ sở dữ liệu mới. Lệnh này tạo dữ liệu demo và có thể cập nhật món, bàn và tài khoản mẫu đã tồn tại.

| Khu vực | Địa chỉ | Tài khoản demo |
| --- | --- | --- |
| Thực đơn khách | [localhost:5173/menu](http://localhost:5173/menu) | Không cần đăng nhập |
| Đăng nhập nhân viên | [localhost:5173/login](http://localhost:5173/login) | Chuyển trang theo vai trò |
| POS phục vụ | [localhost:5173/pos](http://localhost:5173/pos) | `server` / `Server@123` |
| KDS pha chế | [localhost:5173/kds](http://localhost:5173/kds) | `barista` / `Barista@123` |
| Quản trị | [localhost:5173/admin](http://localhost:5173/admin) | `manager` / `Manager@123` |

## Routes và dữ liệu kiểm thử

| URL mở trực tiếp | Vai trò | Thao tác và API chính | Điều kiện dữ liệu |
| --- | --- | --- | --- |
| [/](http://localhost:5173/) hoặc [/menu](http://localhost:5173/menu) | Công khai | Xem thực đơn (`GET /api/menu`, `GET /api/tables`) | Seed có danh mục và bàn đang hoạt động |
| [/menu?qr=QR-B01](http://localhost:5173/menu?qr=QR-B01) | Khách tại bàn | `GET /api/tables/QR-B01/access`, `POST /api/orders`, `GET /api/order-requests/:id`, `GET /api/orders/:orderId`, `POST /api/orders/:orderId/items` | Seed có `QR-B01`. Khách nhận mã yêu cầu và token từ API đặt món, nhận mã đơn và token lượt khi phục vụ duyệt |
| [/login](http://localhost:5173/login) | Nhân viên | `POST /api/auth/login`, `GET /api/auth/me` | Dùng tài khoản demo ở bảng trên |
| [/login?next=%2Fpos](http://localhost:5173/login?next=%2Fpos) | SERVER | Đăng nhập, quay lại POS khi tài khoản có quyền | Tham số `next` nhận URL nội bộ thuộc `/pos`, `/kds`, `/admin`. Vai trò khác về trang mặc định |
| [/pos](http://localhost:5173/pos) | SERVER | `GET /api/service/pos/overview`, `POST /api/orders/:requestId/approve`, `POST /api/order-items/:itemId/served`, `POST /api/orders/:orderId/invoices`, `POST /api/invoices/:invoiceId/confirm` | Khách gửi yêu cầu tại bàn trước. Lấy ID yêu cầu từ POS. Duyệt để nhận đơn, dòng món và ID lượt. Chốt để nhận ID hóa đơn |
| [/kds](http://localhost:5173/kds) | BARISTA | `GET /api/service/kds/queue`, `PATCH /api/order-items/:itemId/status`, báo món hết | Phục vụ duyệt yêu cầu trước để món chính thức xuất hiện. ID dòng món lấy từ hàng đợi |
| [/admin](http://localhost:5173/admin) | MANAGER | `GET /api/admin/menu-items`, `GET /api/admin/tables`, `GET /api/admin/accounts`, `GET /api/reports/orders`, `GET /api/reports/revenue` | Seed có danh mục, bàn, tài khoản. Tạo đơn qua luồng khách/POS để tìm mã và xem chi tiết bằng `GET /api/reports/orders/:orderId` |
| [/route-khong-ton-tai](http://localhost:5173/route-khong-ton-tai) | Mọi người | Màn không tìm thấy trang, liên kết về thực đơn | Không cần dữ liệu |

Chi tiết đơn và hóa đơn mở trong giao diện POS hoặc Quản trị với ID thực tế từ các response nêu trên. Khi mở khu vực bảo vệ chưa có phiên, ứng dụng chuyển đến `/login?next=...` và sau đăng nhập quay lại đúng URL nếu vai trò được phép. Khi phiên hết hạn hoặc bị thu hồi, ứng dụng xóa phiên cũ và hiển thị thông báo đăng nhập lại. Tài khoản sai quyền có đường quay về khu vực của mình.

Thông tin phiên và dữ liệu hiển thị của khu vực nhân viên được khôi phục theo tài khoản hiện hành. Mã retry và tham chiếu của giao dịch thu tiền chưa rõ kết quả được giữ theo ID nhân viên để cùng tài khoản có thể đối chiếu an toàn sau khi đăng nhập lại.

Kiểm bản build cùng origin bằng các lệnh sau sau khi PostgreSQL, Redis, migration và seed đã sẵn sàng. Đổi cổng theo cấu hình nếu cần.

```powershell
npm.cmd run build
$env:SERVE_WEB = 'true'
npm.cmd start
```

Mở `http://localhost:3001/menu` hoặc các route trong bảng trên bằng cổng API `3001`. Express phục vụ frontend đã build và API cùng origin.

## Chạy lại hoặc cập nhật

Để chạy lại, mở Docker rồi chạy `docker compose up -d --wait` và `npm.cmd run dev`.

Sau khi nhận mã mới, dừng `dev` bằng **Ctrl+C** và chạy `npm.cmd ci`, `npm.cmd run db:generate`, `npm.cmd run db:deploy`, rồi `npm.cmd run dev`.

Nếu muốn dừng PostgreSQL và Redis, dùng `docker compose stop`. Dữ liệu PostgreSQL được lưu trong Docker volume.

## Khi gặp lỗi

- Docker chưa kết nối được. Mở Docker Desktop, đợi Docker sẵn sàng rồi thử lại. Kiểm tra hai dịch vụ bằng `docker compose ps`.
- Cổng PostgreSQL `5432` đang được dùng. Trong `.env`, đổi cả `POSTGRES_PORT` và cổng trong `DATABASE_URL` sang cùng một giá trị, ví dụ `5433`. Với Redis, cập nhật tương tự `REDIS_PORT` và `REDIS_URL`.
- Web mở được nhưng không tải thực đơn hoặc không đăng nhập được. Kiểm tra log API, trạng thái PostgreSQL/Redis và kiểm tra API tại [localhost:3001/api/health](http://localhost:3001/api/health). Với cơ sở dữ liệu mới, xác nhận đã chạy migration và seed thành công.
- Vite báo cổng `5173` đang được dùng. Dùng địa chỉ `Local` in trong terminal, hoặc dừng tiến trình cũ để dùng lại cổng `5173`.
