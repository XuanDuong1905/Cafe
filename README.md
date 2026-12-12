# G18 Coffee — Quản lý quán cà phê

Ứng dụng React + Express + Socket.IO, dùng PostgreSQL/Prisma lưu đơn, lượt phục vụ, hóa đơn, tài khoản; Redis lưu yêu cầu chờ duyệt và khóa thao tác. Gồm thực đơn QR cho khách, POS cho phục vụ, KDS cho pha chế và Admin cho quản lý.

## Chạy ứng dụng đầy đủ

Yêu cầu Node.js >= 22.12, npm và Docker Compose, hoặc PostgreSQL + Redis có sẵn. Trên Windows dùng `npm.cmd` nếu PowerShell chặn `npm.ps1`.

```powershell
npm ci
Copy-Item .env.example .env
docker compose up -d --wait
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

Trên macOS/Linux dùng `cp .env.example .env`. Nếu dùng cơ sở dữ liệu có sẵn, đặt `DATABASE_URL` và `REDIS_URL` trong `.env`, bỏ bước Docker. Không chạy seed trên dữ liệu vận hành: seed cập nhật lại món và ba tài khoản mẫu.

| Khu vực | Địa chỉ | Tài khoản mẫu / mật khẩu |
| --- | --- | --- |
| Khách | http://localhost:5173/menu?qr=QR-B01 | Không cần đăng nhập |
| Phục vụ POS | http://localhost:5173/pos | `server` / `Server@123` |
| Pha chế KDS | http://localhost:5173/kds | `barista` / `Barista@123` |
| Quản lý | http://localhost:5173/admin | `manager` / `Manager@123` |

Dùng các tab riêng và để tắt ghi nhớ nếu đăng nhập nhiều vai trò. Token nhân viên mặc định lưu trong `sessionStorage` theo tab; bật ghi nhớ lưu token/user trong `localStorage` và dùng chung giữa các tab. Khách lưu thông tin sở hữu yêu cầu/lượt theo mã QR trong `localStorage` để khôi phục sau khi tải lại trang. `/menu` hỗ trợ xem thực đơn và chọn bàn; quét QR mở trực tiếp đúng bàn.

Đặt `JWT_SECRET` thành chuỗi ngẫu nhiên ổn định; có thể tạo bằng `node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"`. Phiên đăng nhập có hạn 12 giờ, hoặc 7 ngày khi bật ghi nhớ, và được kiểm tra lại trong cơ sở dữ liệu trên mỗi request. Đăng xuất, khóa tài khoản, đổi vai trò hoặc mật khẩu sẽ thu hồi phiên. Không cấu hình secret trong development sẽ tạo secret tạm, làm token cũ mất hiệu lực sau khi khởi động lại API.

Nếu không có `DATABASE_URL`, API `service` vẫn có thể chạy trong bộ nhớ cho phát triển riêng mô-đun. Để sử dụng giao diện, đăng nhập, quản trị và thanh toán đầy đủ phải cấu hình PostgreSQL và chạy migration/seed. Khi đã cấu hình PostgreSQL, lỗi kết nối được trả về; API không tự chuyển dữ liệu đơn sang bộ nhớ.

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

QR tải xuống trỏ đến origin đang mở Admin. Khi demo bằng điện thoại, chạy Vite với `npm run dev -w @cafe/web -- --host 0.0.0.0`, mở Admin bằng địa chỉ LAN mà điện thoại truy cập được rồi tải QR. API vẫn có thể chỉ lắng nghe loopback vì Vite proxy chuyển tiếp REST/Socket.IO.

## Kiểm tra

```powershell
npm run db:generate
npm run typecheck
npm run build
npm test
npm run test:integration
```

`test:integration` dựng PostgreSQL 16 riêng bằng `embedded-postgres`, áp dụng toàn bộ migration và seed rồi kiểm tra API/Socket.IO thật. Không dùng hay xóa cơ sở dữ liệu trong `.env`. Dữ liệu test nằm trong `.test-data/`, các tiến trình test được dừng khi hoàn tất. Mặc định yêu cầu chờ duyệt dùng bộ nhớ trong kiểm thử; để kiểm tra Redis thật, đặt `REDIS_TEST_BINARY` đến executable `redis-server` trước khi chạy. Runner tạo cổng Redis riêng và tắt persistence.

```powershell
# Nếu có executable Redis tại máy:
$env:REDIS_TEST_BINARY = 'C:/tools/redis/redis-server.exe'
npm run test:integration

# Cài trình duyệt kiểm thử một lần:
$env:PLAYWRIGHT_BROWSERS_PATH = Join-Path $pwd '.test-data/browsers'
npx playwright install chromium
npm run test:e2e
```

`test:e2e` dựng database riêng, chạy bộ integration rồi mở Chromium headless để kiểm tra khách/POS/KDS/Admin, mất kết nối, thanh toán toàn bộ, QR, phân quyền, biểu mẫu và báo món không phục vụ được. Bộ frontend integration kiểm tra thêm tìm/chọn bàn, tách ly/ghi chú, gửi lại sau lỗi mạng, đăng nhập ghi nhớ, bàn phím trong hộp thoại và chiều rộng 320/768/1024/1440px. Screenshot và trace khi lỗi nằm trong `test-results/`; ảnh giao diện tích hợp có tiền tố `integrated-`. Trên Linux, chạy embedded PostgreSQL bằng tài khoản thường.

## Chạy bản build

```powershell
npm run build
$env:NODE_ENV = 'production'
npm start
```

Production yêu cầu `DATABASE_URL`, `REDIS_URL`, `JWT_SECRET` ít nhất 32 ký tự và `WEB_ORIGIN` đúng origin công khai. API phục vụ cả frontend trong `apps/web/dist`, hỗ trợ các đường dẫn `/menu`, `/login`, `/pos`, `/kds`, `/admin`. `API_HOST` mặc định `127.0.0.1`; đặt phù hợp nếu chạy trong container hoặc qua reverse proxy. Dùng HTTPS khi triển khai trên Internet và thay mật khẩu tài khoản mẫu. Không bật header nhân viên development trên môi trường vận hành: production luôn bỏ qua `x-staff-role`.

## Tài liệu

- [Phân công và checklist hoàn thiện](docs/PHAN-CONG-HOAN-THIEN-APP.md)
- [Báo cáo PA03](docs/pa03/BAO-CAO-PA03.md)
- [API và quy tắc tích hợp](docs/API.md)
- [Backend handoff và chuyển đổi quy tắc thanh toán](docs/BACKEND-HANDOFF.md)
- [Kết quả kiểm tra](docs/KIEM-THU-HOAN-THIEN.md)
