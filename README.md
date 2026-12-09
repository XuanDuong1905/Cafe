# Quản lý quán cà phê (G18 Coffee)

Ứng dụng web quản lý quán cà phê theo mô hình O2O tại bàn qua mã QR, gồm 4 khu vực vai trò (`Khách hàng`, `Phục vụ POS`, `Pha chế KDS`, `Quản lý`) trên một nền mã monorepo (`@cafe/contracts`, `@cafe/api`, `@cafe/web`).

---

## 1. Hướng dẫn chạy web nhanh (không cần Docker / PostgreSQL / Redis)

Phù hợp để chạy thử giao diện 4 khu vực và kiểm thử luồng API `service` ngay trên máy cá nhân (API tự động dùng kho lưu tạm `InMemory` khi chưa có `.env`).

**Yêu cầu:** Node.js `>= 22.12` và `npm`.

Từ thư mục gốc của repo, chạy lần lượt:

```powershell
npm install
npm run db:generate
npm run dev
```

> **Lưu ý trên Windows PowerShell:** Nếu PowerShell báo lỗi chặn script `npm.ps1` (`Execution_Policies`), hãy thay `npm` bằng `npm.cmd`:
> ```powershell
> npm.cmd install
> npm.cmd run db:generate
> npm.cmd run dev
> ```

Sau khi khởi động thành công, mở trình duyệt tại:
- **Khách hàng (mặc định):** http://localhost:5173/menu
- **Phục vụ POS:** http://localhost:5173/pos
- **Pha chế KDS:** http://localhost:5173/kds
- **Quản lý (Admin):** http://localhost:5173/admin
- **Kiểm tra API:** http://127.0.0.1:3001/api/health và http://127.0.0.1:3001/api/tables/QR-B01/access

---

## 2. Chạy đầy đủ với PostgreSQL & Redis (Docker Compose)

Khi cần kết nối cơ sở dữ liệu thật (PostgreSQL + Redis):

```powershell
Copy-Item .env.example .env
npm ci
docker compose up -d --wait
npm run db:generate
npm run db:migrate
npm run db:seed
npm run dev
```

- Trên macOS/Linux, dùng `cp .env.example .env` ở bước đầu.
- Nếu đã có PostgreSQL/Redis sẵn trên máy, cập nhật `DATABASE_URL` và `REDIS_URL` trong `.env`.
- Dừng container local bằng `docker compose down`.
- Khởi động lại `npm run dev` sau khi sửa code backend API.

---

## 3. Lệnh kiểm tra (Typecheck, Build & Test)

```powershell
npm run db:generate
npm run typecheck
npm run build
npm test -w @cafe/api
```

---

## 4. Cấu trúc repo và phân công

| Đường dẫn | Nội dung |
| --- | --- |
| `apps/web/src/areas/` | React + TypeScript + Tailwind CSS (`customer`, `pos`, `kds`, `admin`). |
| `apps/api/src/modules/` | Express REST API (`auth`, `catalog`, `service`, `billing`, `reports`). |
| `apps/api/src/realtime/` | Socket.IO Gateway phân phòng theo vai trò/phiên (`room:pos`, `room:kds`, `room:session:<id>`). |
| `apps/api/prisma/` | Prisma schema, migration và seed dữ liệu mẫu. |
| `packages/contracts/` | Kiểu TypeScript dùng chung (DTO, trạng thái, mã lỗi, sự kiện Socket.IO). |
| `docs/pa03/BAO-CAO-PA03.md` | Báo cáo tổng hợp PA03 của nhóm. |
| `docs/PHAN-CONG-HOAN-THIEN-APP.md` | Phân công chi tiết & hướng dẫn làm việc độc lập để hoàn thiện ứng dụng. |

| Thành viên | Khu vực phụ trách chính |
| --- | --- |
| Cao Xuân Dương (TV1) | `service`, Socket.IO, `packages/contracts` và tích hợp. |
| Nguyễn Hồ Quang Tiến (TV2) | `prisma`, `billing` và `reports`. |
| Từ Quốc Nghĩa (TV3) | `auth`, `catalog` và khu vực `admin`. |
| Lê Hùng Thắng (TV4) | Khu vực `customer`, `pos` và `kds`. |
