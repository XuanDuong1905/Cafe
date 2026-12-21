"""Nguồn dữ liệu duy nhất cho lược đồ PostgreSQL của PA03 (Mục 4.1 và 4.2.1).

Sơ đồ, file .mmd và từ điển dữ liệu trong 04-thiet-ke-du-lieu.md đều được sinh
từ file này bằng generate_diagrams.py. Sửa lược đồ tại đây rồi chạy lại script.
"""

NOW = "now()"
ID = "GENERATED ALWAYS AS IDENTITY"


def C(name, tag, dtype, null, default, meaning, valid, cons):
    return dict(name=name, tag=tag, dtype=dtype, null=null, default=default,
                meaning=meaning, valid=valid, cons=cons)


TABLES = [
    dict(
        key="roles", title="Vai trò", group="auth",
        desc="Danh mục vai trò nhân viên (QD-02). Phục vụ bao gồm cả công việc thu ngân. "
             "Mã vai trò là đề xuất vì PA02 chưa chốt enum.",
        cols=[
            C("role_id", "PK", "SMALLINT", False, ID, "Mã vai trò", "Số nguyên dương", "PK"),
            C("role_code", "UK", "VARCHAR(20)", False, "—", "Mã vai trò kỹ thuật", "BARISTA, WAITER, ADMIN",
              "UNIQUE; CHECK (role_code IN ('BARISTA','WAITER','ADMIN'))"),
            C("role_name", "", "VARCHAR(100)", False, "—", "Tên hiển thị (Pha chế, Phục vụ, Quản lý)", "Khác rỗng",
              "CHECK (length(trim(role_name)) > 0)"),
        ],
        extra=[],
    ),
    dict(
        key="users", title="Tài khoản nhân viên và quản lý", group="auth",
        desc="Tài khoản đăng nhập của pha chế, phục vụ, quản lý (CN-10, CN-13). Khách đặt món qua QR không có bản ghi ở đây.",
        cols=[
            C("user_id", "PK", "BIGINT", False, ID, "Mã tài khoản", "Số nguyên dương", "PK"),
            C("username", "", "VARCHAR(50)", False, "—", "Tên đăng nhập", "Từ 3 ký tự, không phân biệt hoa thường",
              "CHECK (length(trim(username)) >= 3); duy nhất theo lower(username), xem 4.2.1.15"),
            C("password_hash", "", "VARCHAR(255)", False, "—", "Mật khẩu đã băm (Argon2id hoặc bcrypt)", "Chuỗi băm", "—"),
            C("full_name", "", "VARCHAR(100)", False, "—", "Họ tên nhân viên", "Khác rỗng", "CHECK (length(trim(full_name)) > 0)"),
            C("role_id", "FK", "SMALLINT", False, "—", "Vai trò duy nhất của tài khoản", "Có trong roles", "FK → roles(role_id)"),
            C("is_active", "", "BOOLEAN", False, "TRUE", "FALSE là tài khoản bị khóa", "TRUE, FALSE", "—"),
            C("token_version", "", "INTEGER", False, "1", "Tăng khi đăng xuất hoặc khóa để vô hiệu phiên cũ (TC-13)", "≥ 1",
              "CHECK (token_version >= 1)"),
            C("created_at", "", "TIMESTAMPTZ", False, NOW, "Thời điểm tạo", "Thời điểm hợp lệ", "—"),
            C("updated_at", "", "TIMESTAMPTZ", False, NOW, "Thời điểm cập nhật gần nhất", "Thời điểm hợp lệ", "—"),
        ],
        extra=[],
    ),
    dict(
        key="tables", title="Bàn và mã QR", group="space",
        desc="Danh mục bàn. Trạng thái Trống/Đang phục vụ không lưu ở đây mà suy ra từ lượt đang mở trong table_sessions (CN-12, QD-01).",
        cols=[
            C("table_id", "PK", "BIGINT", False, ID, "Mã bàn", "Số nguyên dương", "PK"),
            C("area", "", "VARCHAR(80)", False, "'Mặc định'", "Khu vực", "Khác rỗng", "CHECK (length(trim(area)) > 0)"),
            C("table_name", "", "VARCHAR(50)", False, "—", "Tên hoặc số bàn", "Khác rỗng", "CHECK (length(trim(table_name)) > 0)"),
            C("qr_token", "UK", "VARCHAR(64)", False, "—", "Mã ngẫu nhiên trong URL của QR. Chỉ xác định bàn, không cấp quyền xem đơn",
              "Chuỗi ngẫu nhiên", "UNIQUE"),
            C("is_active", "", "BOOLEAN", False, "TRUE", "FALSE là bàn ngừng sử dụng",
              "TRUE, FALSE", "Không được đặt FALSE khi bàn còn lượt OPEN (kiểm tra trong transaction)"),
            C("created_at", "", "TIMESTAMPTZ", False, NOW, "Thời điểm tạo", "Thời điểm hợp lệ", "—"),
            C("updated_at", "", "TIMESTAMPTZ", False, NOW, "Thời điểm cập nhật gần nhất", "Thời điểm hợp lệ", "—"),
        ],
        extra=["UNIQUE (area, table_name): tên bàn không trùng trong cùng khu vực."],
    ),
    dict(
        key="table_sessions", title="Lượt phục vụ", group="space",
        desc="Một lần đón và phục vụ khách tại một bàn (QD-01). Chỉ được tạo khi phục vụ duyệt yêu cầu đầu.",
        cols=[
            C("session_id", "PK", "BIGINT", False, ID, "Mã lượt phục vụ", "Số nguyên dương", "PK"),
            C("table_id", "FK", "BIGINT", False, "—", "Bàn diễn ra lượt", "Có trong tables", "FK → tables(table_id)"),
            C("status", "", "VARCHAR(10)", False, "'OPEN'", "Trạng thái lượt", "OPEN, CLOSED", "CHECK (status IN ('OPEN','CLOSED'))"),
            C("opened_by", "FK", "BIGINT", False, "—", "Phục vụ duyệt mở lượt", "Có trong users", "FK → users(user_id)"),
            C("opened_at", "", "TIMESTAMPTZ", False, NOW, "Thời điểm mở lượt", "Thời điểm hợp lệ", "—"),
            C("closed_by", "FK", "BIGINT", True, "NULL", "Phục vụ kết thúc lượt", "Có trong users", "FK → users(user_id)"),
            C("closed_at", "", "TIMESTAMPTZ", True, "NULL", "Thời điểm kết thúc lượt", "≥ opened_at", "Xem CHECK ở dưới"),
            C("close_reason", "", "VARCHAR(10)", True, "NULL", "PAID: đã trả đủ. NO_CHARGE: lượt rỗng hoặc toàn món hủy (QD-10)",
              "PAID, NO_CHARGE", "Xem CHECK ở dưới"),
        ],
        extra=["CHECK ((status = 'OPEN' AND closed_at IS NULL AND closed_by IS NULL AND close_reason IS NULL) "
               "OR (status = 'CLOSED' AND closed_at IS NOT NULL AND closed_by IS NOT NULL AND close_reason IN ('PAID','NO_CHARGE') "
               "AND closed_at >= opened_at))",
               "Mỗi bàn tối đa một lượt OPEN: partial unique index uq_open_session_per_table, xem 4.2.1.15."],
    ),
    dict(
        key="session_tokens", title="Token truy cập của khách theo lượt", group="space",
        desc="Mỗi trình duyệt của khách trong một lượt có một token riêng. Token giải quyết việc nhiều khách cùng bàn và "
             "việc trang của lượt cũ không truy cập được lượt mới (TC-11). Cách cấp token cho khách vào sau là đề xuất, chưa chốt (Q-C01).",
        cols=[
            C("token_id", "PK", "BIGINT", False, ID, "Mã token", "Số nguyên dương", "PK"),
            C("session_id", "FK", "BIGINT", False, "—", "Lượt mà token có quyền truy cập", "Có trong table_sessions",
              "FK → table_sessions(session_id)"),
            C("token_hash", "UK", "VARCHAR(64)", False, "—", "SHA-256 (hex) của token. Token gốc chỉ nằm ở trình duyệt khách",
              "Chuỗi hex 64 ký tự", "UNIQUE; CHECK (length(token_hash) = 64)"),
            C("issued_at", "", "TIMESTAMPTZ", False, NOW, "Thời điểm cấp", "Thời điểm hợp lệ", "—"),
            C("revoked_at", "", "TIMESTAMPTZ", True, "NULL", "Thời điểm thu hồi. Khi lượt đóng, mọi token của lượt bị thu hồi",
              "≥ issued_at", "—"),
        ],
        extra=["Token hợp lệ khi revoked_at IS NULL và lượt tương ứng còn OPEN."],
    ),
    dict(
        key="categories", title="Nhóm món", group="menu",
        desc="Nhóm món trên thực đơn (CN-11, QD-03).",
        cols=[
            C("category_id", "PK", "BIGINT", False, ID, "Mã nhóm món", "Số nguyên dương", "PK"),
            C("name", "UK", "VARCHAR(100)", False, "—", "Tên nhóm", "Khác rỗng", "UNIQUE; CHECK (length(trim(name)) > 0)"),
            C("display_order", "", "INTEGER", False, "0", "Thứ tự hiển thị", "≥ 0", "CHECK (display_order >= 0)"),
            C("is_active", "", "BOOLEAN", False, "TRUE", "Nhóm còn hiển thị hay không", "TRUE, FALSE", "—"),
        ],
        extra=[],
    ),
    dict(
        key="dishes", title="Món trong thực đơn", group="menu",
        desc="Món, giá hiện hành và tình trạng phục vụ (CN-01, CN-11, QD-03). Món đã có giao dịch không bị xóa mà chuyển DISCONTINUED. "
             "Bản đầu không có bảng tùy chọn (size, topping); yêu cầu riêng của khách ghi ở order_items.note.",
        cols=[
            C("dish_id", "PK", "BIGINT", False, ID, "Mã món", "Số nguyên dương", "PK"),
            C("category_id", "FK", "BIGINT", False, "—", "Nhóm của món", "Có trong categories", "FK → categories(category_id)"),
            C("name", "", "VARCHAR(150)", False, "—", "Tên món", "Khác rỗng",
              "CHECK (length(trim(name)) > 0); duy nhất theo lower(name) với món chưa DISCONTINUED, xem 4.2.1.15"),
            C("description", "", "TEXT", True, "NULL", "Mô tả món", "Chuỗi bất kỳ", "—"),
            C("price", "", "INTEGER", False, "—", "Đơn giá hiện hành (VND)", "Số nguyên dương", "CHECK (price > 0)"),
            C("status", "", "VARCHAR(15)", False, "'AVAILABLE'", "Tình trạng phục vụ", "AVAILABLE, OUT_OF_STOCK, DISCONTINUED",
              "CHECK (status IN ('AVAILABLE','OUT_OF_STOCK','DISCONTINUED'))"),
            C("created_at", "", "TIMESTAMPTZ", False, NOW, "Thời điểm tạo", "Thời điểm hợp lệ", "—"),
            C("updated_at", "", "TIMESTAMPTZ", False, NOW, "Thời điểm đổi giá hoặc tình trạng gần nhất", "Thời điểm hợp lệ", "—"),
        ],
        extra=[],
    ),
    dict(
        key="orders", title="Đơn hàng", group="order",
        desc="Đơn của một lượt, gồm cả món gọi thêm (QD-01, QD-10). Tạo cùng lượt trong transaction duyệt yêu cầu đầu. "
             "Lượt có thể kết thúc mà chưa có đơn, nên quan hệ lượt – đơn là 1 : 0..1.",
        cols=[
            C("order_id", "PK", "BIGINT", False, ID, "Mã đơn", "Số nguyên dương", "PK"),
            C("session_id", "FK,UK", "BIGINT", False, "—", "Lượt sở hữu đơn", "Có trong table_sessions",
              "FK → table_sessions(session_id); UNIQUE"),
            C("order_code", "UK", "VARCHAR(30)", False, "—", "Mã đơn dùng để tra cứu (CN-14)", "Khác rỗng", "UNIQUE"),
            C("status", "", "VARCHAR(20)", False, "'OPEN'", "Trạng thái đơn", "OPEN, PENDING_PAYMENT, PAID, CANCELLED",
              "CHECK (status IN ('OPEN','PENDING_PAYMENT','PAID','CANCELLED'))"),
            C("version", "", "INTEGER", False, "1", "Số phiên bản để phát hiện cập nhật đồng thời (QD-12)", "≥ 1", "CHECK (version >= 1)"),
            C("created_at", "", "TIMESTAMPTZ", False, NOW, "Thời điểm tạo đơn (mốc tra cứu theo ngày tạo)", "Thời điểm hợp lệ", "—"),
            C("updated_at", "", "TIMESTAMPTZ", False, NOW, "Thời điểm cập nhật gần nhất", "Thời điểm hợp lệ", "—"),
            C("closed_at", "", "TIMESTAMPTZ", True, "NULL", "Thời điểm đơn được trả hết hoặc bị hủy (mốc đếm đơn hoàn tất)",
              "≥ created_at", "CHECK ((status IN ('PAID','CANCELLED')) = (closed_at IS NOT NULL))"),
        ],
        extra=[],
    ),
    dict(
        key="order_batches", title="Lần ghi nhận món vào đơn", group="order",
        desc="Mỗi lần món được ghi vào đơn: yêu cầu đầu sau khi duyệt hoặc một lần gọi thêm. Giữ khóa chống ghi trùng (QD-12, TC-05, TC-19).",
        cols=[
            C("batch_id", "PK", "BIGINT", False, ID, "Mã lần ghi nhận", "Số nguyên dương", "PK"),
            C("order_id", "FK", "BIGINT", False, "—", "Đơn nhận món", "Có trong orders", "FK → orders(order_id)"),
            C("source_type", "", "VARCHAR(20)", False, "—", "APPROVED_REQUEST: yêu cầu tạm đã được phục vụ duyệt. ADD_ON: gọi thêm trong lượt đang mở",
              "APPROVED_REQUEST, ADD_ON", "CHECK (source_type IN ('APPROVED_REQUEST','ADD_ON'))"),
            C("idempotency_key", "UK", "VARCHAR(100)", False, "—", "Mã yêu cầu do client sinh (request_id). Gửi lại cùng mã không tạo bản ghi mới",
              "Chuỗi khác rỗng", "UNIQUE"),
            C("approved_by", "FK", "BIGINT", True, "NULL", "Phục vụ duyệt. Chỉ có với APPROVED_REQUEST", "Có trong users",
              "FK → users(user_id); xem CHECK ở dưới"),
            C("created_at", "", "TIMESTAMPTZ", False, NOW, "Thời điểm ghi nhận chính thức (sau commit)", "Thời điểm hợp lệ", "—"),
        ],
        extra=["CHECK ((source_type = 'APPROVED_REQUEST' AND approved_by IS NOT NULL) OR (source_type = 'ADD_ON' AND approved_by IS NULL))"],
    ),
    dict(
        key="order_items", title="Dòng món", group="order",
        desc="Dòng món chính thức của đơn. Lưu giá đã chốt và tiến độ riêng từng dòng (QD-05, QD-06, QD-08). "
             "Món gọi thêm khác giá tạo dòng mới. Trạng thái PENDING_ACTION (Chờ xử lý) và CANCELLED (Đã hủy) là mã đề xuất; "
             "CONFIRMED, PREPARING, READY, SERVED lấy từ proposal.",
        cols=[
            C("order_item_id", "PK", "BIGINT", False, ID, "Mã dòng món", "Số nguyên dương", "PK"),
            C("order_id", "FK", "BIGINT", False, "—", "Đơn chứa dòng món", "Có trong orders", "FK → orders(order_id)"),
            C("batch_id", "FK", "BIGINT", False, "—", "Lần ghi nhận tạo ra dòng", "Có trong order_batches", "FK → order_batches(batch_id)"),
            C("dish_id", "FK", "BIGINT", False, "—", "Món trong thực đơn", "Có trong dishes", "FK → dishes(dish_id)"),
            C("dish_name", "", "VARCHAR(150)", False, "—", "Tên món tại lúc đặt", "Khác rỗng", "CHECK (length(trim(dish_name)) > 0)"),
            C("unit_price", "", "INTEGER", False, "—", "Đơn giá đã chốt (VND). Không đổi khi dishes.price đổi (QD-05)", "Số nguyên dương",
              "CHECK (unit_price > 0)"),
            C("quantity", "", "INTEGER", False, "—", "Số lượng hiện hành", "Số nguyên dương", "CHECK (quantity > 0)"),
            C("note", "", "VARCHAR(300)", True, "NULL", "Ghi chú của khách", "Chuỗi bất kỳ", "—"),
            C("status", "", "VARCHAR(15)", False, "'CONFIRMED'", "Tiến độ dòng món (QD-06, QD-08)",
              "CONFIRMED, PREPARING, READY, SERVED, PENDING_ACTION, CANCELLED",
              "CHECK (status IN ('CONFIRMED','PREPARING','READY','SERVED','PENDING_ACTION','CANCELLED'))"),
            C("unavailable_reason", "", "VARCHAR(255)", True, "NULL", "Lý do pha chế báo không thể phục vụ", "Khác rỗng khi PENDING_ACTION",
              "CHECK (status <> 'PENDING_ACTION' OR length(trim(unavailable_reason)) > 0)"),
            C("started_by", "FK", "BIGINT", True, "NULL", "Pha chế bắt đầu pha", "Có trong users", "FK → users(user_id)"),
            C("started_at", "", "TIMESTAMPTZ", True, "NULL", "Thời điểm bắt đầu pha (PREPARING)", "Thời điểm hợp lệ", "—"),
            C("ready_at", "", "TIMESTAMPTZ", True, "NULL", "Thời điểm pha xong (READY)", "≥ started_at", "—"),
            C("served_by", "FK", "BIGINT", True, "NULL", "Phục vụ xác nhận đã giao", "Có trong users", "FK → users(user_id)"),
            C("served_at", "", "TIMESTAMPTZ", True, "NULL", "Thời điểm giao (SERVED)", "≥ ready_at", "—"),
            C("version", "", "INTEGER", False, "1", "Số phiên bản để phát hiện cập nhật đồng thời (TC-07, TC-17)", "≥ 1", "CHECK (version >= 1)"),
            C("created_at", "", "TIMESTAMPTZ", False, NOW, "Thời điểm tạo", "Thời điểm hợp lệ", "—"),
            C("updated_at", "", "TIMESTAMPTZ", False, NOW, "Thời điểm cập nhật gần nhất", "Thời điểm hợp lệ", "—"),
        ],
        extra=["CHECK (status <> 'SERVED' OR (served_by IS NOT NULL AND served_at IS NOT NULL))",
               "CHECK ((started_at IS NULL OR ready_at IS NULL OR started_at <= ready_at) "
               "AND (ready_at IS NULL OR served_at IS NULL OR ready_at <= served_at))"],
    ),
    dict(
        key="order_item_logs", title="Nhật ký sửa, hủy dòng món", group="order",
        desc="Dấu vết thay đổi dòng món chính thức: người thực hiện, thời điểm, lý do (QD-07, QD-08, TC-07, TC-08). Chỉ ghi thêm.",
        cols=[
            C("log_id", "PK", "BIGINT", False, ID, "Mã bản ghi", "Số nguyên dương", "PK"),
            C("order_item_id", "FK", "BIGINT", False, "—", "Dòng món bị tác động", "Có trong order_items", "FK → order_items(order_item_id)"),
            C("action", "", "VARCHAR(20)", False, "—", "Loại thay đổi", "UPDATE_QUANTITY, UPDATE_NOTE, CANCEL, MARK_UNAVAILABLE, CONFIRM_CANCEL",
              "CHECK (action IN ('UPDATE_QUANTITY','UPDATE_NOTE','CANCEL','MARK_UNAVAILABLE','CONFIRM_CANCEL'))"),
            C("old_quantity", "", "INTEGER", True, "NULL", "Số lượng trước khi đổi", "Số nguyên dương", "CHECK (old_quantity > 0)"),
            C("new_quantity", "", "INTEGER", True, "NULL", "Số lượng sau khi đổi", "Số nguyên dương", "CHECK (new_quantity > 0)"),
            C("old_note", "", "VARCHAR(300)", True, "NULL", "Ghi chú trước khi đổi", "Chuỗi bất kỳ", "—"),
            C("new_note", "", "VARCHAR(300)", True, "NULL", "Ghi chú sau khi đổi", "Chuỗi bất kỳ", "—"),
            C("reason", "", "VARCHAR(255)", True, "NULL", "Lý do hủy hoặc không thể phục vụ", "Khác rỗng với CANCEL, MARK_UNAVAILABLE, CONFIRM_CANCEL",
              "CHECK (action IN ('UPDATE_QUANTITY','UPDATE_NOTE') OR length(trim(reason)) > 0)"),
            C("actor_type", "", "VARCHAR(10)", False, "—", "Người thực hiện là khách hay nhân viên", "CUSTOMER, STAFF",
              "CHECK (actor_type IN ('CUSTOMER','STAFF'))"),
            C("actor_user_id", "FK", "BIGINT", True, "NULL", "Nhân viên thực hiện", "Có trong users", "FK → users(user_id); xem CHECK ở dưới"),
            C("actor_token_id", "FK", "BIGINT", True, "NULL", "Token của khách thực hiện (cách định danh khách không đăng nhập, Q-C06)",
              "Có trong session_tokens", "FK → session_tokens(token_id); xem CHECK ở dưới"),
            C("created_at", "", "TIMESTAMPTZ", False, NOW, "Thời điểm thực hiện", "Thời điểm hợp lệ", "—"),
        ],
        extra=["CHECK ((actor_type = 'STAFF' AND actor_user_id IS NOT NULL AND actor_token_id IS NULL) "
               "OR (actor_type = 'CUSTOMER' AND actor_token_id IS NOT NULL AND actor_user_id IS NULL))"],
    ),
    dict(
        key="invoices", title="Hóa đơn", group="bill",
        desc="Hóa đơn toàn bộ hoặc hóa đơn riêng do phục vụ chốt trước khi thu (QD-09, QD-10). Hủy hóa đơn chờ đổi trạng thái sang VOID, không xóa.",
        cols=[
            C("invoice_id", "PK", "BIGINT", False, ID, "Mã hóa đơn", "Số nguyên dương", "PK"),
            C("invoice_code", "UK", "VARCHAR(30)", False, "—", "Mã hóa đơn hiển thị", "Khác rỗng", "UNIQUE"),
            C("order_id", "FK", "BIGINT", False, "—", "Đơn nguồn", "Có trong orders", "FK → orders(order_id)"),
            C("invoice_type", "", "VARCHAR(10)", False, "—", "FULL: toàn bộ phần chưa trả. SPLIT: hóa đơn riêng theo món và số lượng",
              "FULL, SPLIT", "CHECK (invoice_type IN ('FULL','SPLIT'))"),
            C("total_amount", "", "INTEGER", False, "—", "Tổng tiền (VND), bằng tổng line_amount của invoice_items", "Số nguyên dương",
              "CHECK (total_amount > 0); bằng tổng line_amount được bảo đảm trong transaction"),
            C("status", "", "VARCHAR(10)", False, "'WAITING'", "Trạng thái hóa đơn", "WAITING (chờ thu), COLLECTED (đã thu), VOID (hủy trước thu)",
              "CHECK (status IN ('WAITING','COLLECTED','VOID'))"),
            C("created_by", "FK", "BIGINT", False, "—", "Phục vụ chốt hóa đơn", "Có trong users", "FK → users(user_id)"),
            C("created_at", "", "TIMESTAMPTZ", False, NOW, "Thời điểm chốt", "Thời điểm hợp lệ", "—"),
            C("voided_by", "FK", "BIGINT", True, "NULL", "Phục vụ hủy hóa đơn chờ", "Có trong users", "FK → users(user_id)"),
            C("voided_at", "", "TIMESTAMPTZ", True, "NULL", "Thời điểm hủy", "≥ created_at", "—"),
            C("void_reason", "", "VARCHAR(255)", True, "NULL", "Lý do hủy", "Chuỗi bất kỳ", "—"),
        ],
        extra=["CHECK ((status = 'VOID') = (voided_by IS NOT NULL AND voided_at IS NOT NULL))"],
    ),
    dict(
        key="invoice_items", title="Mục thanh toán của hóa đơn", group="bill",
        desc="Số lượng của từng dòng món được tính vào hóa đơn. Cho phép trả riêng một phần số lượng của một dòng (QD-09, TC-18).",
        cols=[
            C("invoice_item_id", "PK", "BIGINT", False, ID, "Mã mục thanh toán", "Số nguyên dương", "PK"),
            C("invoice_id", "FK", "BIGINT", False, "—", "Hóa đơn chứa mục", "Có trong invoices", "FK → invoices(invoice_id)"),
            C("order_item_id", "FK", "BIGINT", False, "—", "Dòng món được tính tiền", "Có trong order_items", "FK → order_items(order_item_id)"),
            C("quantity", "", "INTEGER", False, "—", "Số lượng tính vào hóa đơn này", "Số nguyên dương",
              "CHECK (quantity > 0); không vượt phần chưa phân bổ của dòng, xem 4.2.3"),
            C("unit_price", "", "INTEGER", False, "—", "Bản sao order_items.unit_price tại lúc chốt", "Số nguyên dương", "CHECK (unit_price > 0)"),
            C("line_amount", "", "INTEGER", False, "—", "Thành tiền của mục", "= quantity × unit_price", "CHECK (line_amount = quantity * unit_price)"),
        ],
        extra=["UNIQUE (invoice_id, order_item_id): mỗi dòng món xuất hiện tối đa một lần trong một hóa đơn."],
    ),
    dict(
        key="payments", title="Khoản thu", group="bill",
        desc="Khoản tiền phục vụ đã kiểm tra và xác nhận thu cho một hóa đơn (QD-10, QD-11, TC-10). Doanh thu tính theo paid_at.",
        cols=[
            C("payment_id", "PK", "BIGINT", False, ID, "Mã khoản thu", "Số nguyên dương", "PK"),
            C("invoice_id", "FK,UK", "BIGINT", False, "—", "Hóa đơn được thu", "Có trong invoices", "FK → invoices(invoice_id); UNIQUE"),
            C("idempotency_key", "UK", "VARCHAR(100)", False, "—", "Mã yêu cầu xác nhận thu. Gửi lại cùng mã không tạo khoản thu mới",
              "Chuỗi khác rỗng", "UNIQUE"),
            C("amount", "", "INTEGER", False, "—", "Số tiền thực thu (VND), bằng invoices.total_amount", "Số nguyên dương", "CHECK (amount > 0)"),
            C("method", "", "VARCHAR(15)", False, "—", "Phương thức thu", "CASH, BANK_TRANSFER", "CHECK (method IN ('CASH','BANK_TRANSFER'))"),
            C("collected_by", "FK", "BIGINT", False, "—", "Phục vụ xác nhận đã nhận tiền", "Có trong users", "FK → users(user_id)"),
            C("paid_at", "", "TIMESTAMPTZ", False, NOW, "Thời điểm xác nhận thu", "Thời điểm hợp lệ", "—"),
        ],
        extra=[],
    ),
]

# Quan hệ cấu trúc vẽ trên ERD: (cha, con, nhãn bội số cha:con, ghi chú)
RELATIONS = [
    ("tables", "table_sessions", "1 : 0..*"),
    ("table_sessions", "session_tokens", "1 : 1..*"),
    ("table_sessions", "orders", "1 : 0..1"),
    ("orders", "order_batches", "1 : 1..*"),
    ("orders", "order_items", "1 : 1..*"),
    ("order_batches", "order_items", "1 : 1..*"),
    ("categories", "dishes", "1 : 0..*"),
    ("dishes", "order_items", "1 : 0..*"),
    ("order_items", "order_item_logs", "1 : 0..*"),
    ("orders", "invoices", "1 : 0..*"),
    ("invoices", "invoice_items", "1 : 1..*"),
    ("order_items", "invoice_items", "1 : 0..*"),
    ("invoices", "payments", "1 : 0..1"),
    ("roles", "users", "1 : 0..*"),
]

INDEXES = [
    ("uq_users_username_ci", "users", "UNIQUE (lower(username))", "Tên đăng nhập không trùng, không phân biệt hoa thường (TC-14)"),
    ("uq_open_session_per_table", "table_sessions", "UNIQUE (table_id) WHERE status = 'OPEN'", "Mỗi bàn tối đa một lượt mở (QD-01, TC-19)"),
    ("uq_dishes_name_active", "dishes", "UNIQUE (lower(name)) WHERE status <> 'DISCONTINUED'", "Không trùng tên món đang bán, vẫn cho tạo lại tên của món đã ngừng"),
    ("ix_order_items_order_status", "order_items", "(order_id, status)", "Danh sách món theo đơn và tiến độ; hàng chờ KDS và hàng chờ giao"),
    ("ix_order_items_status_created", "order_items", "(status, created_at)", "Hàng đợi KDS theo thứ tự thời gian"),
    ("ix_orders_created_at", "orders", "(created_at)", "Tra cứu đơn theo ngày tạo (CN-14, QD-11)"),
    ("ix_orders_closed_at", "orders", "(closed_at) WHERE status = 'PAID'", "Đếm đơn hoàn tất theo ngày (QD-11)"),
    ("uq_waiting_invoice_per_order", "invoices", "UNIQUE (order_id) WHERE status = 'WAITING'", "Mỗi đơn tối đa một hóa đơn chờ thu tại một thời điểm (QD-10)"),
    ("ix_invoice_items_order_item", "invoice_items", "(order_item_id)", "Tính phần đã phân bổ của một dòng món"),
    ("ix_payments_paid_at", "payments", "(paid_at)", "Doanh thu theo ngày thu (QD-11, TC-16)"),
]
