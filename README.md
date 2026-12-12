# G18 Coffee — Quản lý quán cà phê

Ứng dụng React + Express + Socket.IO, dùng PostgreSQL/Prisma lưu đơn, lượt phục vụ, hóa đơn, tài khoản; Redis lưu yêu cầu chờ duyệt và khóa thao tác. Gồm thực đơn QR cho khách, POS cho phục vụ, KDS cho pha chế và Admin cho quản lý.

## Chạy web trên máy đang dùng

Mở **Docker Desktop**, chờ Docker hoạt động. Trong VS Code, chọn **Terminal → New Terminal**, dùng PowerShell rồi chạy:

```powershell
Set-Location 'D:\my-projects\Cafe\cafe-management'
docker compose up -d --wait
npm.cmd run dev
```

Giữ terminal này mở trong lúc sử dụng web. Lệnh cuối chạy **cả API và frontend**; không cần mở hai terminal để khởi động từng phần.

Mở **http://localhost:5173/menu** để xem thực đơn, hoặc **http://localhost:5173/login** để đăng nhập nhân viên. Khi terminal hiện `Local: http://localhost:5173/` và `API: http://127.0.0.1:3001/api/health`, hai tiến trình đã khởi động.

Máy phát triển hiện tại đã có `.env`, dependencies, database và migration. Cấu hình đã kiểm tra ngày 12/12/2026: PostgreSQL ở `localhost:5433`, Redis ở `localhost:6379`, API ở cổng `3001`, web ở cổng `5173`. **Giữ nguyên `.env`; không cần chạy lại seed mỗi lần mở web.** Máy mới dùng quy trình cài lần đầu bên dưới.

## Cài và chạy lần đầu trên máy mới

Yêu cầu Node.js **>= 22.12**, npm, Docker Desktop đang chạy và Docker Compose. Các ví dụ dùng Windows/PowerShell; `npm.cmd` tránh lỗi PowerShell chặn `npm.ps1`.

**1. Mở terminal tại thư mục gốc repo**, nơi có `package.json` và `compose.yaml`:

```powershell
Set-Location 'D:\my-projects\Cafe\cafe-management'
node --version
npm.cmd --version
docker compose version
npm.cmd ci
```

Thay đường dẫn nếu bạn lưu repo ở nơi khác. `npm.cmd ci` cài dependencies cho cả frontend, API và contracts.

**2. Tạo cấu hình nếu chưa có:**

```powershell
if (-not (Test-Path -LiteralPath '.env')) {
    Copy-Item -LiteralPath '.env.example' -Destination '.env'
}
```

Mở `.env` trong editor. Mặc định PostgreSQL dùng cổng `5432`, Redis dùng `6379`. Nếu cổng `5432` đang được chương trình khác sử dụng, đổi **cả hai dòng** sau để dùng cổng `5433`:

```dotenv
POSTGRES_PORT=5433
DATABASE_URL=postgresql://cafe:cafe_local@localhost:5433/cafe_management?schema=public
```

Ví dụ trên dùng tài khoản database mẫu của `.env.example`; nếu thay tài khoản/mật khẩu thì cập nhật `DATABASE_URL` tương ứng. Tương tự, nếu đổi `REDIS_PORT` thì đổi cả cổng trong `REDIS_URL`.

Thay `JWT_SECRET` bằng một chuỗi ngẫu nhiên ổn định. Có thể tạo chuỗi để dán vào `.env` bằng:

```powershell
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

**3. Khởi động database và áp dụng các migration có sẵn:**

```powershell
docker compose up -d --wait
docker compose ps
npm.cmd run db:generate
node --env-file-if-exists=.env node_modules/prisma/build/index.js migrate deploy --schema apps/api/prisma/schema.prisma
```

Hai dịch vụ `postgres` và `redis` cần ở trạng thái `healthy`. `db:generate` tạo Prisma Client; `migrate deploy` áp dụng các migration đã lưu trong repo, gồm dữ liệu phiếu in. Chỉ dùng `npm.cmd run db:migrate` khi phát triển thay đổi schema và cần tạo migration mới.

**4. Tạo dữ liệu demo, chỉ khi thiết lập database mới:**

```powershell
npm.cmd run db:seed
```

Seed tạo/cập nhật nhóm món, món, bàn và ba tài khoản mẫu bên dưới. Không chạy lại seed trên dữ liệu đang sử dụng nếu muốn giữ các thay đổi thực đơn và tài khoản.

**5. Chạy web:**

```powershell
npm.cmd run dev
```

Sau đó mở http://localhost:5173/menu. Trên macOS/Linux dùng `npm` thay `npm.cmd`, dùng đường dẫn repo của bạn và `cp .env.example .env` khi chưa có `.env`. Nếu đã có PostgreSQL/Redis riêng, cấu hình hai URL tương ứng trong `.env` và bỏ bước Docker.

## Địa chỉ và tài khoản demo

| Khu vực | Địa chỉ | Tài khoản mẫu / mật khẩu |
| --- | --- | --- |
| Khách | http://localhost:5173/menu?qr=QR-B01 | Không cần đăng nhập |
| Đăng nhập nhân viên | http://localhost:5173/login | Chuyển đến khu vực đúng vai trò sau đăng nhập |
| Phục vụ POS | http://localhost:5173/pos | `server` / `Server@123` |
| Pha chế KDS | http://localhost:5173/kds | `barista` / `Barista@123` |
| Quản lý | http://localhost:5173/admin | `manager` / `Manager@123` |

Dùng các tab riêng và để tắt ghi nhớ nếu đăng nhập nhiều vai trò. Token nhân viên mặc định lưu trong `sessionStorage` theo tab; bật ghi nhớ lưu token/user trong `localStorage` và dùng chung giữa các tab. Khách lưu thông tin sở hữu yêu cầu/lượt theo mã QR trong `localStorage` để khôi phục sau khi tải lại trang. `/menu` hỗ trợ xem thực đơn và chọn bàn; quét QR mở trực tiếp đúng bàn.

Đặt `JWT_SECRET` thành chuỗi ngẫu nhiên ổn định; có thể tạo bằng `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. Phiên đăng nhập có hạn 12 giờ, hoặc 7 ngày khi bật ghi nhớ, và được kiểm tra lại trong cơ sở dữ liệu trên mỗi request. Đăng xuất, khóa tài khoản, đổi vai trò hoặc mật khẩu sẽ thu hồi phiên. Không cấu hình secret trong development sẽ tạo secret tạm, làm token cũ mất hiệu lực sau khi khởi động lại API.

Nếu không có `DATABASE_URL`, API `service` vẫn có thể chạy trong bộ nhớ cho phát triển riêng mô-đun. Để sử dụng giao diện, đăng nhập, quản trị và thanh toán đầy đủ phải cấu hình PostgreSQL và chạy migration/seed. Khi đã cấu hình PostgreSQL, lỗi kết nối được trả về; API không tự chuyển dữ liệu đơn sang bộ nhớ.

## Khi cập nhật code và khi dừng ứng dụng

Sau khi nhận code mới, dừng dev server bằng **Ctrl+C** rồi chạy tại thư mục gốc:

```powershell
npm.cmd ci
npm.cmd run db:generate
node --env-file-if-exists=.env node_modules/prisma/build/index.js migrate deploy --schema apps/api/prisma/schema.prisma
npm.cmd run dev
```

Giữ Docker và database hoạt động trong quá trình cập nhật. Giữ nguyên `.env` và dữ liệu hiện có; không cần seed lại.

Để dừng API và web, nhấn **Ctrl+C** tại terminal đang chạy `dev`. Nếu có câu hỏi kết thúc batch job, nhập `Y`. Muốn dừng thêm database/Redis:

```powershell
docker compose stop
```

Lần sau chạy lại `docker compose up -d --wait` và `npm.cmd run dev`. Dữ liệu PostgreSQL được giữ trong Docker volume.

## Xử lý lỗi thường gặp khi chạy

| Hiện tượng | Cách xử lý |
| --- | --- |
| `npm.ps1 cannot be loaded` | Dùng `npm.cmd` như các lệnh trong hướng dẫn; không cần đổi Execution Policy. |
| Docker báo không kết nối được engine | Mở Docker Desktop, chờ engine sẵn sàng, chạy lại `docker compose ps`. |
| `port is already allocated` khi mở PostgreSQL | Đổi `POSTGRES_PORT` và cổng trong `DATABASE_URL` cùng một giá trị, ví dụ `5433`, rồi chạy lại Compose. |
| Prisma `P1001` / không kết nối database | Kiểm tra Docker, trạng thái `postgres` và cổng/tài khoản trong `DATABASE_URL` khớp cấu hình Compose. |
| Thiếu bảng hoặc cột, ví dụ `Invoice.receipt` | Chạy `db:generate` và lệnh `migrate deploy` phía trên, sau đó khởi động lại dev server. |
| Web hiện nhưng đăng nhập/thực đơn báo lỗi hoặc Vite báo proxy error | Kiểm tra log `[API]` trong terminal; API phải chạy và `.env` phải trỏ đúng PostgreSQL/Redis. |
| `EADDRINUSE` cổng `3001`, hoặc Vite tự chuyển sang `5174` | Dừng phiên API/web cũ đang chạy ở terminal khác rồi khởi động lại. Dùng địa chỉ `Local` Vite in ra; cấu hình mặc định trong hướng dẫn là `5173`. |
| Tài khoản mẫu không đăng nhập được | Tài khoản chỉ có sau seed trên database mới. Nếu tài khoản đã bị đổi mật khẩu hoặc khóa, dùng tài khoản quản lý hiện có để cập nhật. |

Có thể kiểm tra API từ **một terminal khác**:

```powershell
Invoke-RestMethod 'http://127.0.0.1:3001/api/health'
```

Phản hồi `status: ok` cho biết API đang chạy; `persistence: postgresql` cho biết API được cấu hình dùng PostgreSQL. Đăng nhập và tải thực đơn thành công mới xác nhận được luồng truy cập dữ liệu.

## Luồng nghiệm thu

1. Khách mở QR bàn, chọn hai ly và gửi yêu cầu. POS nhận yêu cầu; KDS chưa thấy món.
2. Phục vụ duyệt. Khách nhận quyền truy cập đúng lượt; KDS nhận món đã lưu PostgreSQL.
3. Pha chế chọn **Bắt đầu pha** → **Pha xong**. POS chọn **Xác nhận giao**.
4. Khi mọi món tính tiền đã giao, POS chọn **Thanh toán toàn bộ**. Một hóa đơn thu đủ, đóng lượt và trả bàn về `EMPTY`. Không thu từng phần.
5. Quản lý xem tra cứu đơn, hóa đơn và doanh thu theo ngày Việt Nam. Tổng doanh thu tính theo thời điểm thu từng hóa đơn, số đơn hoàn tất theo thời điểm trả hết.
6. Thử **Không thể phục vụ** kèm lý do: món `UNAVAILABLE` hết tính tiền ngay. Khách có thể hủy/chọn món thay thế trước khi lượt đóng. Nếu không còn món tính tiền, POS dùng **Đóng lượt không có món tính tiền**.

POS chỉ xác nhận thành công sau khi API trả kết quả. Thu tiền dùng `Idempotency-Key`, giữ đơn giá trên dòng món và kiểm tra số lượng chưa trả. Không đóng lượt khi bàn còn yêu cầu chờ duyệt. Biên nhận duyệt/gọi thêm được lưu cùng giao dịch để chống tạo trùng sau khi khởi động lại API. Khách lượt cũ không xem được đơn lượt mới.

Socket.IO kiểm tra JWT và phiên nhân viên khi kết nối, tham gia phòng và định kỳ trong kết nối đang mở. Khóa tài khoản/đăng xuất ngắt kết nối nhân viên; đóng lượt loại khách khỏi phòng của lượt đó. Client tham gia lại phòng và tải lại dữ liệu khi kết nối lại, đồng thời tải định kỳ khi mất realtime.

Client chỉ lưu mã chống gửi trùng cho đặt món, gọi thêm, duyệt và thu tiền; không lưu request chứa mật khẩu. Mã được tạo cả trên HTTP qua mạng LAN. Lỗi mạng hoặc database tạm thời không làm mất phiên đăng nhập; chỉ phản hồi `401` xác nhận phiên không hợp lệ mới xóa phiên phía client.

Khi duyệt gặp lỗi sau khi PostgreSQL đã lưu đơn, phục vụ có thể bấm duyệt lại để hoàn tất dọn yêu cầu chờ và phát cập nhật, không tạo thêm đơn hoặc token lượt. Request dùng UUID đầy đủ, không ghi đè quyền sở hữu khi trùng mã. Redis từ chối ghi sẽ được trả thành lỗi thay vì thông báo đã gửi thành công.

Hóa đơn mới lưu dấu nội dung yêu cầu trong cùng transaction bằng bảng biên nhận hiện có, không cần migration mới. Gửi lại cùng key nhưng đổi nội dung sẽ bị chặn, kể cả sau khi đơn đã trả hết. Hóa đơn tạo trước cơ chế này chưa có dấu nội dung gốc sẽ trả `409` khi dùng lại key; hãy kiểm tra lịch sử hóa đơn để xác nhận khoản đã thu.

## Quản trị và QR

Giao diện G18 dùng nhận diện xanh cobalt và kem cho thực đơn, đăng nhập, POS, KDS và Admin. Khách có thể xem/tìm món tại `/menu`, quét QR hoặc chọn bàn; yêu cầu đầu vẫn cần nhân viên duyệt. Giỏ hàng hỗ trợ tách ly và ghi chú riêng từng ly. Nhân viên đăng nhập tại `/login` được đưa đến khu vực tương ứng với vai trò do API trả về. POS xem/in snapshot phiếu 80mm sau khi lượt đóng. Tổng thu ca POS tính theo nhân viên từ đầu phiên đăng nhập.

Admin hỗ trợ thêm/sửa món, trạng thái bán, giá; cấu hình bàn/QR; cấp tài khoản, đổi vai trò và khóa/mở khóa; lọc đơn theo ngày/bàn/trạng thái; xem hóa đơn và doanh thu. Không xóa món đã có giao dịch, không ngừng dùng bàn đang có lượt mở và không tự khóa/hạ quyền tài khoản quản lý đang dùng.

QR tải xuống trỏ đến địa chỉ đang mở Admin. Muốn thử bằng điện thoại cùng Wi-Fi, thay bước `npm.cmd run dev` bằng ba bước sau:

```powershell
# Terminal 1, tại thư mục gốc:
npm.cmd run build -w @cafe/contracts
npm.cmd run dev -w @cafe/api
```

```powershell
# Terminal 2, cũng tại thư mục gốc:
npm.cmd run dev -w @cafe/web -- --host 0.0.0.0
```

Mở địa chỉ `Network` do Vite in ra trên điện thoại, ví dụ `http://192.168.1.10:5173/menu`. Mở Admin bằng chính địa chỉ LAN đó trên máy tính rồi tải QR để mã trỏ đúng địa chỉ điện thoại truy cập được. Nếu Windows hỏi quyền firewall, cho phép kết nối trên mạng riêng đang dùng. API có thể giữ `127.0.0.1` vì Vite chuyển tiếp REST/Socket.IO. Dừng phiên `dev` cũ trước khi chuyển sang cách chạy hai terminal này để tránh trùng cổng.

## Kiểm tra

```powershell
npm.cmd run db:generate
npm.cmd run typecheck
npm.cmd run build
npm.cmd test
npm.cmd run test:integration
```

`test:integration` dựng PostgreSQL 16 riêng bằng `embedded-postgres`, áp dụng toàn bộ migration và seed rồi kiểm tra API/Socket.IO thật. Không dùng hay xóa cơ sở dữ liệu trong `.env`. Dữ liệu test nằm trong `.test-data/`, các tiến trình test được dừng khi hoàn tất. Mặc định yêu cầu chờ duyệt dùng bộ nhớ trong kiểm thử; để kiểm tra Redis thật, đặt `REDIS_TEST_BINARY` đến executable `redis-server` trước khi chạy. Runner tạo cổng Redis riêng và tắt persistence.

```powershell
# Nếu có executable Redis tại máy:
$env:REDIS_TEST_BINARY = 'C:/tools/redis/redis-server.exe'
npm.cmd run test:integration

# Cài trình duyệt kiểm thử một lần:
$env:PLAYWRIGHT_BROWSERS_PATH = Join-Path $pwd '.test-data/browsers'
npx.cmd playwright install chromium
npm.cmd run test:e2e
```

`test:e2e` dựng database riêng, chạy bộ integration rồi mở Chromium headless để kiểm tra khách/POS/KDS/Admin, mất kết nối, thanh toán toàn bộ, QR, phân quyền, biểu mẫu và báo món không phục vụ được. Bộ frontend integration kiểm tra thêm tìm/chọn bàn, tách ly/ghi chú, gửi lại sau lỗi mạng, đăng nhập ghi nhớ, bàn phím trong hộp thoại và chiều rộng 320/768/1024/1440px. Screenshot và trace khi lỗi nằm trong `test-results/`; ảnh giao diện tích hợp có tiền tố `integrated-`. Trên Linux, chạy embedded PostgreSQL bằng tài khoản thường.

## Chạy bản build

Dùng terminal mới, dừng dev server trước đó và giữ PostgreSQL/Redis hoạt động. Bản này phục vụ API và frontend cùng cổng `3001`, không cần Vite:

```powershell
npm.cmd run build
$env:NODE_ENV = 'production'
$env:WEB_ORIGIN = 'http://localhost:3001'
npm.cmd start
```

Mở **http://localhost:3001/menu** hoặc **http://localhost:3001/login**. Khi quay lại chạy dev, mở terminal mới để không giữ các biến `NODE_ENV`/`WEB_ORIGIN` vừa đặt.

Production yêu cầu `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET` ít nhất 32 ký tự và `WEB_ORIGIN` đúng origin công khai. API phục vụ cả frontend trong `apps/web/dist`, hỗ trợ các đường dẫn `/menu`, `/login`, `/pos`, `/kds`, `/admin`. `API_HOST` mặc định `127.0.0.1`; đặt phù hợp nếu chạy trong container hoặc qua reverse proxy. Dùng HTTPS khi triển khai trên Internet và thay mật khẩu tài khoản mẫu. Không bật header nhân viên development trên môi trường vận hành: production luôn bỏ qua `x-staff-role`.

## Tài liệu

- [Phân công và checklist hoàn thiện](docs/PHAN-CONG-HOAN-THIEN-APP.md)
- [Báo cáo PA03](docs/pa03/BAO-CAO-PA03.md)
- [API và quy tắc tích hợp](docs/API.md)
- [Backend handoff và chuyển đổi quy tắc thanh toán](docs/BACKEND-HANDOFF.md)
- [Kết quả kiểm tra](docs/KIEM-THU-HOAN-THIEN.md)
