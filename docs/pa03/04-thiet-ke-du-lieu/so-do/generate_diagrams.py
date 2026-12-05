"""Sinh sơ đồ và từ điển dữ liệu PA03 (Mục 4.1, 4.2.1) từ schema_data.py.

Chạy:  python generate_diagrams.py
Kết quả:
  erd-postgresql.mmd / .svg / .png
  redis-postgresql-boundary.svg / .png
  Cập nhật phần từ điển dữ liệu giữa hai dấu <!-- DICT:START --> và <!-- DICT:END -->
  trong ../04-thiet-ke-du-lieu.md
Cần Microsoft Edge hoặc Google Chrome để xuất PNG.
"""
import re
import subprocess
import tempfile
from html import escape
from pathlib import Path

from schema_data import TABLES, RELATIONS, INDEXES

HERE = Path(__file__).resolve().parent
DOC = HERE.parent / "04-thiet-ke-du-lieu.md"

SHORT = {
    "roles": "Vai trò", "users": "Tài khoản", "tables": "Bàn", "table_sessions": "Lượt phục vụ",
    "session_tokens": "Token khách", "categories": "Nhóm món", "dishes": "Món", "orders": "Đơn hàng",
    "order_batches": "Lần ghi nhận", "order_items": "Dòng món", "order_item_logs": "Nhật ký sửa/hủy",
    "invoices": "Hóa đơn", "invoice_items": "Mục thanh toán", "payments": "Khoản thu",
}

INK = "#1f2937"
MUTED = "#6b7280"
LINE = "#374151"
BOX_STROKE = "#6b7280"
HEAD_FILL = "#e5e7eb"
ROW_H = 18
HEAD_H = 30
FONT_MONO = "Consolas, 'Cascadia Mono', 'Courier New', monospace"
FONT_UI = "'Segoe UI', Arial, sans-serif"

DEFS = f"""<defs>
  <marker id="one" viewBox="0 0 12 14" refX="0" refY="7" markerWidth="10" markerHeight="12" orient="auto">
    <path d="M 4 2 L 4 12 M 7 2 L 7 12" fill="none" stroke="{LINE}" stroke-width="1.5"/></marker>
  <marker id="zero-one" viewBox="0 0 16 14" refX="15" refY="7" markerWidth="13" markerHeight="12" orient="auto">
    <circle cx="4" cy="7" r="3" fill="#fff" stroke="{LINE}" stroke-width="1.3"/>
    <path d="M 11 2 L 11 12" fill="none" stroke="{LINE}" stroke-width="1.5"/></marker>
  <marker id="many" viewBox="0 0 14 14" refX="13" refY="7" markerWidth="11" markerHeight="12" orient="auto">
    <path d="M 1 7 L 13 2 M 1 7 L 13 7 M 1 7 L 13 12 M 4 2 L 4 12" fill="none" stroke="{LINE}" stroke-width="1.4"/></marker>
  <marker id="zero-many" viewBox="0 0 18 14" refX="17" refY="7" markerWidth="14" markerHeight="12" orient="auto">
    <circle cx="4" cy="7" r="3" fill="#fff" stroke="{LINE}" stroke-width="1.3"/>
    <path d="M 7 7 L 17 2 M 7 7 L 17 7 M 7 7 L 17 12" fill="none" stroke="{LINE}" stroke-width="1.4"/></marker>
  <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto">
    <path d="M 0 1 L 9 5 L 0 9 z" fill="{LINE}"/></marker>
</defs>"""

STYLE = f"""<style>
  text {{ font-family: {FONT_UI}; fill: {INK}; }}
  .title {{ font-size: 20px; font-weight: 700; }}
  .sub {{ font-size: 12.5px; fill: {MUTED}; }}
  .mono {{ font-family: {FONT_MONO}; font-size: 12px; }}
  .head {{ font-family: {FONT_MONO}; font-size: 12.5px; font-weight: 700; }}
  .short {{ font-size: 11px; fill: {MUTED}; }}
  .tag {{ font-family: {FONT_MONO}; font-size: 10px; font-weight: 700; fill: #1d4ed8; }}
  .typ {{ font-family: {FONT_MONO}; font-size: 11.5px; fill: {MUTED}; }}
  .card {{ font-size: 11px; font-weight: 600; }}
  .note {{ font-size: 12px; }}
  .zone {{ font-size: 13px; font-weight: 700; }}
  .small {{ font-size: 11.5px; }}
</style>"""


class Svg:
    def __init__(self, w, h, title, subtitle=""):
        self.w, self.h = w, h
        self.p = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{w}" height="{h}" viewBox="0 0 {w} {h}">',
                  DEFS, STYLE, f'<rect width="{w}" height="{h}" fill="#ffffff"/>',
                  f'<text x="{w/2}" y="34" text-anchor="middle" class="title">{escape(title)}</text>']
        if subtitle:
            self.p.append(f'<text x="{w/2}" y="55" text-anchor="middle" class="sub">{escape(subtitle)}</text>')

    def rect(self, x, y, w, h, fill="#fff", stroke=BOX_STROKE, sw=1.2, rx=4, dash=""):
        d = f' stroke-dasharray="{dash}"' if dash else ""
        self.p.append(f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{rx}" fill="{fill}" stroke="{stroke}" stroke-width="{sw}"{d}/>')

    def text(self, x, y, s, cls="note", anchor="start", fill=None):
        st = f' style="fill:{fill}"' if fill else ""
        self.p.append(f'<text x="{x}" y="{y}" text-anchor="{anchor}" class="{cls}"{st}>{escape(s)}</text>')

    def line(self, pts, start="", end="", dash="", color=LINE, sw=1.4):
        pp = " ".join(f"{x},{y}" for x, y in pts)
        d = f' stroke-dasharray="{dash}"' if dash else ""
        ms = f' marker-start="url(#{start})"' if start else ""
        me = f' marker-end="url(#{end})"' if end else ""
        self.p.append(f'<polyline points="{pp}" fill="none" stroke="{color}" stroke-width="{sw}"{d}{ms}{me}/>')

    def save(self, path):
        Path(path).write_text("\n".join(self.p) + "\n</svg>\n", encoding="utf-8")


# ---------------------------------------------------------------- ERD
def layout():
    by = {t["key"]: t for t in TABLES}
    H = {k: HEAD_H + len(t["cols"]) * ROW_H + 10 for k, t in by.items()}
    c1, c2, c3, c4 = 40, 420, 800, 1220
    w1, w2, w3, w4 = 290, 290, 330, 290
    pos = {}
    pos["tables"] = (c1, 100, w1)
    pos["table_sessions"] = (c1, 100 + H["tables"] + 60, w1)
    pos["session_tokens"] = (c1, pos["table_sessions"][1] + H["table_sessions"] + 60, w1)
    pos["users"] = (c1, pos["session_tokens"][1] + H["session_tokens"] + 70, w1)
    pos["roles"] = (c1, pos["users"][1] + H["users"] + 60, w1)
    pos["order_batches"] = (c2, 100, w2)
    pos["orders"] = (c2, pos["table_sessions"][1], w2)
    pos["invoices"] = (c2, pos["orders"][1] + H["orders"] + 70, w2)
    pos["payments"] = (c2, pos["invoices"][1] + H["invoices"] + 60, w2)
    pos["order_items"] = (c3, 200, w3)
    pos["invoice_items"] = (c3, 200 + H["order_items"] + 60, w3)
    pos["categories"] = (c4, 100, w4)
    pos["dishes"] = (c4, 100 + H["categories"] + 60, w4)
    pos["order_item_logs"] = (c4, pos["dishes"][1] + H["dishes"] + 60, w4)
    return by, H, pos


def build_erd():
    by, H, pos = layout()
    box = {k: dict(x=pos[k][0], y=pos[k][1], w=pos[k][2], h=H[k]) for k in by}
    bottom = max(b["y"] + b["h"] for b in box.values())
    s = Svg(1550, bottom + 130, "Sơ đồ dữ liệu PostgreSQL — Hệ thống quản lý quán cà phê",
            "14 bảng. PK, FK, UK, NULL theo đúng từ điển dữ liệu tại Mục 4.2.1")
    for k, t in by.items():
        b = box[k]
        s.rect(b["x"], b["y"], b["w"], b["h"])
        s.p.append(f'<path d="M {b["x"]} {b["y"]+HEAD_H} L {b["x"]} {b["y"]+4} Q {b["x"]} {b["y"]} {b["x"]+4} {b["y"]} '
                   f'L {b["x"]+b["w"]-4} {b["y"]} Q {b["x"]+b["w"]} {b["y"]} {b["x"]+b["w"]} {b["y"]+4} '
                   f'L {b["x"]+b["w"]} {b["y"]+HEAD_H} Z" fill="{HEAD_FILL}" stroke="{BOX_STROKE}" stroke-width="1.2"/>')
        s.text(b["x"] + 10, b["y"] + 20, k, "head")
        s.text(b["x"] + b["w"] - 10, b["y"] + 20, SHORT[k], "short", "end")
        y = b["y"] + HEAD_H + 14
        for c in t["cols"]:
            if c["tag"]:
                s.text(b["x"] + 8, y, c["tag"], "tag")
            s.text(b["x"] + 52, y, c["name"], "mono")
            s.text(b["x"] + b["w"] - 8, y, c["dtype"] + (" NULL" if c["null"] else ""), "typ", "end")
            y += ROW_H

    def cx(k): return box[k]["x"] + box[k]["w"] / 2
    def top(k): return box[k]["y"]
    def bot(k): return box[k]["y"] + box[k]["h"]
    def left(k): return box[k]["x"]
    def right(k): return box[k]["x"] + box[k]["w"]
    mk = {"1 : 0..*": "zero-many", "1 : 1..*": "many", "1 : 0..1": "zero-one"}
    lab = {r[:2]: r[2] for r in RELATIONS}

    def vertical(a, b, up=False):
        x = cx(a)
        y1, y2 = (top(a), bot(b)) if up else (bot(a), top(b))
        s.line([(x, y1), (x, y2)], start="one", end=mk[lab[(a, b)]])
        s.text(x + 8, (y1 + y2) / 2 + 4, lab[(a, b)], "card")

    def horizontal(a, b, y, a_left=False):
        x1, x2 = (left(a), right(b)) if a_left else (right(a), left(b))
        s.line([(x1, y), (x2, y)], start="one", end=mk[lab[(a, b)]])
        s.text((x1 + x2) / 2, y - 7, lab[(a, b)], "card", "middle")

    vertical("tables", "table_sessions")
    vertical("table_sessions", "session_tokens")
    horizontal("table_sessions", "orders", 400)
    vertical("orders", "order_batches", up=True)
    horizontal("orders", "order_items", 400)
    horizontal("order_batches", "order_items", 224)
    vertical("categories", "dishes")
    horizontal("dishes", "order_items", 360, a_left=True)
    horizontal("order_items", "order_item_logs", 540)
    vertical("orders", "invoices")
    horizontal("invoices", "invoice_items", 700)
    vertical("order_items", "invoice_items")
    vertical("invoices", "payments")
    vertical("roles", "users", up=True)

    ly = bottom + 40
    s.rect(40, ly, 1470, 74, fill="#f9fafb", stroke="#d1d5db")
    s.text(54, ly + 21, "PK khóa chính · FK khóa ngoại · UK duy nhất · NULL cho phép rỗng; cột không ghi NULL là NOT NULL. "
                        "Nhãn trên đường nối là bội số cha : con, ví dụ 1 : 0..* là một bản ghi cha có không hoặc nhiều bản ghi con.", "small")
    s.text(54, ly + 41, "Khóa ngoại tới users (opened_by, closed_by, approved_by, started_by, served_by, created_by, voided_by, "
                        "collected_by, actor_user_id) không vẽ đường nối để tránh rối; xem cột FK.", "small")
    s.text(54, ly + 61, "Ràng buộc nhiều cột, CHECK và partial index: xem Mục 4.2.1. Tiền tính bằng VND, kiểu INTEGER.", "small")
    s.save(HERE / "erd-postgresql.svg")
    return 1550, bottom + 130


def build_erd_mmd():
    card = {"1 : 0..*": "||--o{", "1 : 1..*": "||--|{", "1 : 0..1": "||--o|"}
    out = ["erDiagram"]
    for t in TABLES:
        out.append(f"    {t['key']} {{")
        for c in t["cols"]:
            tags = f" {c['tag'].replace(',', ', ')}" if c["tag"] else ""
            note = ' "NULL"' if c["null"] else ""
            out.append(f"        {c['dtype'].replace(' ', '')} {c['name']}{tags}{note}")
        out.append("    }")
    for a, b, c in RELATIONS:
        out.append(f'    {a} {card[c]} {b} : "{c}"')
    (HERE / "erd-postgresql.mmd").write_text("\n".join(out) + "\n", encoding="utf-8")


# ---------------------------------------------------------------- Redis / PostgreSQL
def build_boundary():
    W, Hh = 1300, 700
    s = Svg(W, Hh, "Ranh giới dữ liệu tạm (Redis) và dữ liệu chính thức (PostgreSQL)",
            "Yêu cầu đầu ở trạng thái PENDING chỉ nằm trong Redis cho đến khi phục vụ duyệt và PostgreSQL commit thành công")
    s.rect(30, 80, W - 60, 46, fill="#f3f4f6")
    s.text(W / 2, 108, "Backend API: kiểm tra quyền, lượt, trạng thái; điều phối Redis và PostgreSQL; phát sự kiện WebSocket", "note", "middle")

    zy, zh = 190, 330
    s.rect(30, zy, 540, zh, fill="#ffffff", stroke="#9ca3af", dash="6 4")
    s.text(48, zy + 24, "REDIS — dữ liệu tạm, có TTL (TTL là đề xuất)", "zone")
    keys = [
        ("pending_req:{request_id}", "String (JSON)", "900 s", "Yêu cầu đặt món đầu đang chờ duyệt"),
        ("pending_table:{table_id}", "Set", "900 s", "Danh sách request_id chờ duyệt theo bàn"),
        ("lock:approve:{table_id}", "String (SET NX PX)", "5 s", "Khóa chống hai phục vụ duyệt cùng lúc"),
        ("idem:{scope}:{key}", "String (JSON)", "1 giờ", "Bản sao kết quả để kiểm tra lại khi mất kết nối"),
        ("menu:catalog", "String (JSON)", "5 phút", "Cache thực đơn và tình trạng món"),
        ("ratelimit:{ip}:{route}", "String (counter)", "60 s", "Giới hạn tần suất gửi yêu cầu"),
    ]
    y = zy + 44
    for k, typ, ttl, why in keys:
        s.rect(46, y, 508, 40, fill="#fafafa", stroke="#d1d5db")
        s.text(56, y + 17, k, "mono")
        s.text(544, y + 17, f"{typ} · TTL {ttl}", "typ", "end")
        s.text(56, y + 33, why, "small", fill=MUTED)
        y += 46

    s.rect(730, zy, 540, zh, fill="#ffffff", stroke=BOX_STROKE)
    s.text(748, zy + 24, "POSTGRESQL — dữ liệu chính thức", "zone")
    groups = [
        ("Danh mục", "roles, users, tables, categories, dishes"),
        ("Lượt và đơn", "table_sessions, session_tokens, orders"),
        ("Món và tiến độ", "order_batches, order_items, order_item_logs"),
        ("Hóa đơn và thu tiền", "invoices, invoice_items, payments"),
    ]
    y = zy + 44
    for g, tb in groups:
        s.rect(746, y, 508, 62, fill="#fafafa", stroke="#d1d5db")
        s.text(756, y + 22, g, "note")
        s.text(756, y + 44, tb, "mono")
        y += 72

    def num(x, y, n):
        s.p.append(f'<circle cx="{x}" cy="{y}" r="10" fill="#fff" stroke="{LINE}" stroke-width="1.3"/>')
        s.text(x, y + 4, str(n), "card", "middle")

    s.line([(200, 126), (200, zy)], end="arrow")
    num(186, 158, 1)
    s.text(214, 162, "Gửi yêu cầu đầu: lưu pending_req, chưa ghi PostgreSQL", "small")
    s.line([(1000, 126), (1000, zy)], end="arrow")
    num(986, 158, 4)
    s.text(970, 162, "Gọi thêm khi lượt đang mở: ghi thẳng", "small", "end")
    s.line([(570, 300), (730, 300)], end="arrow")
    num(650, 286, 2)
    s.text(650, 322, "Duyệt: đọc pending_req", "small", "middle")
    s.text(650, 337, "rồi BEGIN … COMMIT", "small", "middle")
    s.line([(730, 410), (570, 410)], end="arrow", dash="5 4")
    num(650, 396, 3)
    s.text(650, 432, "Sau COMMIT: xóa", "small", "middle")
    s.text(650, 447, "pending_req", "small", "middle")
    s.line([(1240, zy), (1240, 126)], end="arrow", dash="5 4")
    num(1226, 158, 5)
    s.text(1214, 150, "Phát KDS", "small", "end")

    s.rect(30, 550, W - 60, 120, fill="#f9fafb", stroke="#d1d5db")
    steps = [
        "1. Bàn chưa có lượt mở: yêu cầu đầu chỉ lưu ở Redis. Khách thấy 'chờ xác nhận', KDS chưa nhận gì.",
        "2. Phục vụ duyệt: lấy khóa lock:approve, kiểm tra lại món/bàn, ghi table_sessions, orders, order_batches, order_items trong một transaction.",
        "3. Chỉ sau COMMIT mới xóa pending_req, ghi idem và phát sự kiện sang KDS. Nếu COMMIT lỗi, pending_req còn nguyên và KDS không nhận gì.",
        "4. Gọi thêm hợp lệ trong lượt đang mở không qua Redis và không cần duyệt lại.",
        "Nguồn chuẩn để chống ghi trùng là các khóa UNIQUE trong PostgreSQL; bản sao trong Redis chỉ giúp tra cứu nhanh.",
    ]
    yy = 574
    for t in steps:
        s.text(46, yy, t, "small")
        yy += 22
    s.save(HERE / "redis-postgresql-boundary.svg")
    return W, Hh


# ---------------------------------------------------------------- PNG
def svg_to_png(svg: Path, png: Path, w, h):
    for exe in (r"C:\Program Files (x86)\Microsoft\Edge\Application\msedge.exe",
                r"C:\Program Files\Google\Chrome\Application\chrome.exe"):
        if Path(exe).exists():
            break
    else:
        raise SystemExit("Không tìm thấy Edge hoặc Chrome để xuất PNG")
    with tempfile.TemporaryDirectory() as tmp:
        html = Path(tmp) / "r.html"
        html.write_text('<!DOCTYPE html><html><head><meta charset="utf-8"><style>html,body{margin:0;background:#fff;overflow:hidden}</style></head><body>'
                        + svg.read_text(encoding="utf-8") + "</body></html>", encoding="utf-8")
        subprocess.run([exe, "--headless", "--disable-gpu", "--no-sandbox", "--hide-scrollbars",
                        f"--window-size={w},{h}", "--force-device-scale-factor=1", f"--screenshot={png}", html.as_uri()],
                       check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


# ---------------------------------------------------------------- từ điển
def esc(s):
    return s.replace("|", "\\|").replace("*", "\\*")


def build_dictionary():
    out = []
    for i, t in enumerate(TABLES, 1):
        out.append(f"#### 4.2.1.{i}. `{t['key']}` — {t['title']}\n")
        out.append(t["desc"] + "\n")
        out.append("| Cột | Ý nghĩa | Kiểu dữ liệu | Giá trị hợp lệ | NULL | Mặc định | Khóa/ràng buộc |")
        out.append("| --- | --- | --- | --- | --- | --- | --- |")
        for c in t["cols"]:
            default = f"`{esc(c['default'])}`" if c["default"] != "—" else "—"
            out.append(f"| `{c['name']}` | {esc(c['meaning'])} | `{c['dtype']}` | {esc(c['valid'])} | "
                       f"{'Có' if c['null'] else 'Không'} | {default} | {esc(c['cons'])} |")
        out.append("")
        for e in t["extra"]:
            out.append(f"- {esc(e)}")
        if t["extra"]:
            out.append("")
    n = len(TABLES) + 1
    out.append(f"#### 4.2.1.{n}. Chỉ mục và ràng buộc nhiều cột\n")
    out.append("| Tên | Bảng | Định nghĩa | Mục đích |")
    out.append("| --- | --- | --- | --- |")
    for name, tb, d, why in INDEXES:
        out.append(f"| `{name}` | `{tb}` | `{d}` | {why} |")
    out.append("")
    return "\n".join(out)


def inject_doc():
    text = DOC.read_text(encoding="utf-8")
    pat = re.compile(r"(<!-- DICT:START -->\n).*?(<!-- DICT:END -->)", re.S)
    if not pat.search(text):
        raise SystemExit("Thiếu dấu <!-- DICT:START --> / <!-- DICT:END --> trong tài liệu")
    DOC.write_text(pat.sub(lambda m: m.group(1) + build_dictionary() + "\n" + m.group(2), text), encoding="utf-8")


if __name__ == "__main__":
    w, h = build_erd()
    build_erd_mmd()
    svg_to_png(HERE / "erd-postgresql.svg", HERE / "erd-postgresql.png", w, h)
    w, h = build_boundary()
    svg_to_png(HERE / "redis-postgresql-boundary.svg", HERE / "redis-postgresql-boundary.png", w, h)
    inject_doc()
    print("OK: erd-postgresql, redis-postgresql-boundary, từ điển dữ liệu")
