# Quản lý quán cà phê

Nền mã cho đồ án PA03. Bản khởi tạo có một luồng đọc thực đơn từ
PostgreSQL qua API để nhóm kiểm tra kết nối từ giao diện đến dữ liệu.

## Chạy trên máy

Cần Node.js 22.12 trở lên, npm và Docker Compose. Trong PowerShell, từ
thư mục gốc của repo, chạy lần lượt:

```powershell
Copy-Item .env.example .env
npm ci
docker compose up -d --wait
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

Trên macOS/Linux, dùng `cp .env.example .env` ở bước đầu. Nếu PostgreSQL
hoặc Redis đã chạy trên máy, có thể cấu hình `DATABASE_URL` và `REDIS_URL`
trong `.env` theo dịch vụ đang dùng. Khi đổi cổng trong Compose, cập nhật
URL tương ứng.

- Web tại [http://localhost:5173](http://localhost:5173).
- API qua Vite tại [/api/health](http://localhost:5173/api/health) và
  [/api/menu](http://localhost:5173/api/menu).
- Socket.IO có sự kiện thử kết nối `health:ready`.
- Khởi động lại `npm run dev` sau khi sửa code API.
- Dừng dịch vụ local bằng `docker compose down`.

Để chạy web và API trong lúc dựng giao diện, chạy `npm ci`,
`npm run db:generate` và `npm run dev`. API health và Socket.IO hoạt động
độc lập với dữ liệu thực đơn. Trang thực đơn cần PostgreSQL và dữ liệu seed.

## Cấu trúc repo và phân công

| Đường dẫn | Nội dung |
| --- | --- |
| `apps/web/src/areas/` | React + TypeScript + Tailwind. Bốn khu vực `customer`, `pos`, `kds` và `admin`. |
| `apps/api/src/modules/` | Express. Các mô-đun `auth`, `catalog`, `service`, `billing` và `reports`. |
| `apps/api/prisma/` | Schema, migration đầu tiên và seed thực đơn mẫu. |
| `packages/contracts/` | Kiểu TypeScript dùng chung giữa web và API. |
| `docs/pa03/tham-chieu/` | Đề PA03, proposal, phân công báo cáo và kế hoạch triển khai. |

| Thành viên | Khu vực code chính |
| --- | --- |
| Xuân Dương | `service`, Socket.IO, hợp đồng dùng chung và tích hợp. |
| Quang Tiến | `prisma`, `billing` và `reports`. |
| Quốc Nghĩa | `auth`, `catalog` và khu vực `admin`. |
| Hùng Thắng | Khu vực `customer`, `pos` và `kds`. |

Xem [kế hoạch triển khai](docs/pa03/tham-chieu/Ke-hoach-trien-khai-PA03.md)
để biết đầu ra của từng người và mốc tích hợp. Dùng
[`project-proposal.md`](docs/pa03/tham-chieu/project-proposal.md) khi cần
đối chiếu nghiệp vụ.

## Kiểm tra trước khi mở PR

```sh
npm run db:generate
npm run typecheck
npm run build
```

Migration hiện có tạo bảng thực đơn mẫu. Các mô-đun đăng nhập, QR bàn,
đặt món, pha chế và thanh toán là các phần nhóm sẽ triển khai tiếp.
Compose đã cấu hình Redis cho phần yêu cầu chờ duyệt.
