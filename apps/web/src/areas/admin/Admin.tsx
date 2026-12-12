import { useMemo, useState, type FormEvent, type ReactNode } from 'react';
import { QRCodeSVG } from 'qrcode.react';
import {
  IconCoffee,
  IconPlus,
  IconQr,
  IconReceipt,
  IconSearch,
  IconTrending,
  IconUsers,
  IconX,
} from '../../components/Icons';

type AdminScreen = 'menu' | 'tables' | 'accounts' | 'orders' | 'revenue';
type DishStatus = 'CON_MON' | 'TAM_HET' | 'NGUNG_BAN';

const DISH_CATEGORIES = ['Cà phê', 'Trà', 'Đá xay', 'Khác'];

interface AdminDish {
  id: number;
  category: string;
  name: string;
  price: number;
  status: DishStatus;
  description: string;
  hasTx: boolean;
}

interface AdminTable {
  id: number;
  code: string;
  area: string;
  qr: string;
  active: boolean;
  openSession: boolean;
}

interface AdminAccount {
  id: number;
  username: string;
  name: string;
  role: 'QUAN_LY' | 'PHUC_VU' | 'PHA_CHE';
  active: boolean;
}

interface AdminOrderLine {
  name: string;
  qty: number;
  price: number;
  note?: string;
}

interface AdminOrderRow {
  code: string;
  table: string;
  date: string;
  created: string;
  status: 'DA_THANH_TOAN' | 'DANG_MO' | 'DA_HUY';
  total: number;
  paid: number;
  invoices: number;
  cashier: string;
  method: string;
  lines: AdminOrderLine[];
}

const INITIAL_DISHES: AdminDish[] = [
  { id: 12, category: 'Cà phê', name: 'Cà phê muối', price: 30000, status: 'CON_MON', description: 'Cà phê phin đậm vị phủ kem muối béo nhẹ.', hasTx: true },
  { id: 14, category: 'Cà phê', name: 'Cà phê sữa đá', price: 30000, status: 'CON_MON', description: 'Robusta rang mộc kết hợp sữa đặc truyền thống.', hasTx: true },
  { id: 18, category: 'Cà phê', name: 'Bạc xỉu', price: 35000, status: 'TAM_HET', description: 'Sữa tươi, sữa đặc và một lớp cà phê thơm dịu.', hasTx: true },
  { id: 27, category: 'Trà', name: 'Trà đào cam sả', price: 35000, status: 'CON_MON', description: 'Trà đen ủ lạnh cùng đào ngâm, cam tươi và sả.', hasTx: true },
  { id: 31, category: 'Đá xay', name: 'Matcha latte', price: 42000, status: 'NGUNG_BAN', description: 'Bột trà xanh Nhật Bản đánh mịn với sữa tươi.', hasTx: false },
];

const INITIAL_TABLES: AdminTable[] = [
  { id: 1, code: 'Bàn 01', area: 'Tầng trệt', qr: 'QR-B01', active: true, openSession: false },
  { id: 4, code: 'Bàn 04', area: 'Tầng trệt', qr: 'QR-B04', active: true, openSession: true },
  { id: 7, code: 'Bàn 07', area: 'Ban công', qr: 'QR-B07', active: true, openSession: true },
  { id: 9, code: 'Bàn 09', area: 'Ban công', qr: 'QR-B09', active: false, openSession: false },
];

const INITIAL_ACCOUNTS: AdminAccount[] = [
  { id: 1, username: 'admin.duong', name: 'Cao Xuân Dương', role: 'QUAN_LY', active: true },
  { id: 2, username: 'pos.nghia', name: 'Từ Quốc Nghĩa', role: 'PHUC_VU', active: true },
  { id: 3, username: 'kds.tien', name: 'Nguyễn Hồ Quang Tiến', role: 'PHA_CHE', active: true },
  { id: 4, username: 'pos.thang', name: 'Lê Hùng Thắng', role: 'PHUC_VU', active: false },
];

const INITIAL_ORDERS: AdminOrderRow[] = [
  {
    code: 'DH-20261202-01',
    table: 'Bàn 04',
    date: '2026-12-02',
    created: '2026-12-02 09:15',
    status: 'DA_THANH_TOAN',
    total: 95000,
    paid: 95000,
    invoices: 1,
    cashier: 'Từ Quốc Nghĩa',
    method: 'Chuyển khoản',
    lines: [
      { name: 'Cà phê muối', qty: 2, price: 30000, note: 'Ít đá' },
      { name: 'Trà đào cam sả', qty: 1, price: 35000 },
    ],
  },
  {
    code: 'DH-20261202-02',
    table: 'Bàn 07',
    date: '2026-12-02',
    created: '2026-12-02 10:05',
    status: 'DANG_MO',
    total: 70000,
    paid: 35000,
    invoices: 1,
    cashier: 'Từ Quốc Nghĩa',
    method: 'Tiền mặt',
    lines: [
      { name: 'Bạc xỉu', qty: 1, price: 35000, note: 'Ít ngọt' },
      { name: 'Trà đào cam sả', qty: 1, price: 35000 },
    ],
  },
  {
    code: 'DH-20261203-01',
    table: 'Bàn 01',
    date: '2026-12-03',
    created: '2026-12-03 14:20',
    status: 'DA_HUY',
    total: 0,
    paid: 0,
    invoices: 0,
    cashier: 'Từ Quốc Nghĩa',
    method: '—',
    lines: [{ name: 'Matcha latte', qty: 1, price: 42000, note: 'Khách đổi ý trước khi pha' }],
  },
];

const NAV_ITEMS: Array<{ id: AdminScreen; label: string; icon: ReactNode }> = [
  { id: 'menu', label: 'Thực đơn & Giá bán', icon: <IconCoffee size={16} /> },
  { id: 'tables', label: 'Bàn & Mã QR', icon: <IconQr size={16} /> },
  { id: 'accounts', label: 'Tài khoản nhân viên', icon: <IconUsers size={16} /> },
  { id: 'orders', label: 'Tra cứu đơn hàng', icon: <IconReceipt size={16} /> },
  { id: 'revenue', label: 'Thống kê doanh thu', icon: <IconTrending size={16} /> },
];

function fmtVnd(amount: number): string {
  return `${amount.toLocaleString('vi-VN')} ₫`;
}

export function Admin() {
  const [screen, setScreen] = useState<AdminScreen>('menu');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [search, setSearch] = useState('');
  const [dishes, setDishes] = useState<AdminDish[]>(INITIAL_DISHES);
  const [editingDish, setEditingDish] = useState<AdminDish | null>(null);
  const [isNewDish, setIsNewDish] = useState(false);
  const [viewingOrder, setViewingOrder] = useState<AdminOrderRow | null>(null);
  const [tables, setTables] = useState<AdminTable[]>(INITIAL_TABLES);
  const [accounts, setAccounts] = useState<AdminAccount[]>(INITIAL_ACCOUNTS);
  const [qrModalTable, setQrModalTable] = useState<AdminTable | null>(null);
  const [revFrom, setRevFrom] = useState('2026-12-02');
  const [revTo, setRevTo] = useState('2026-12-03');
  const [appliedFrom, setAppliedFrom] = useState('2026-12-02');
  const [appliedTo, setAppliedTo] = useState('2026-12-03');

  const switchScreen = (next: AdminScreen) => {
    setScreen(next);
    setSearch('');
    setEditingDish(null);
    setIsNewDish(false);
    setViewingOrder(null);
    setNotice('');
    setError('');
  };

  const openEditDish = (dish: AdminDish) => {
    setIsNewDish(false);
    setEditingDish({ ...dish });
  };

  const openCreateDish = () => {
    const nextId = Math.max(0, ...dishes.map((d) => d.id)) + 1;
    setIsNewDish(true);
    setEditingDish({
      id: nextId,
      category: 'Cà phê',
      name: '',
      price: 35000,
      status: 'CON_MON',
      description: '',
      hasTx: false,
    });
  };

  const saveDish = (e: FormEvent) => {
    e.preventDefault();
    if (!editingDish) return;
    const trimmedName = editingDish.name.trim();
    if (!trimmedName) {
      setError('Tên món không được để trống.');
      return;
    }
    if (!Number.isFinite(editingDish.price) || editingDish.price < 0) {
      setError('Giá bán phải là số không âm.');
      return;
    }
    const cleanDish: AdminDish = {
      ...editingDish,
      name: trimmedName,
      description: editingDish.description.trim(),
      price: Math.round(editingDish.price),
    };
    if (isNewDish) {
      setDishes((prev) => [cleanDish, ...prev]);
      setNotice(`Đã thêm món "${cleanDish.name}" (${fmtVnd(cleanDish.price)}).`);
    } else {
      setDishes((prev) => prev.map((d) => (d.id === cleanDish.id ? cleanDish : d)));
      setNotice(`Đã lưu thay đổi cho món "${cleanDish.name}".`);
    }
    setError('');
    setEditingDish(null);
    setIsNewDish(false);
  };

  const deleteDish = (id: number) => {
    const target = dishes.find((d) => d.id === id);
    if (!target) return;
    if (target.hasTx) {
      setNotice('');
      setError(`Không thể xóa "${target.name}" vì món đã có giao dịch. Chuyển sang Ngừng bán thay thế.`);
      return;
    }
    setDishes((prev) => prev.filter((d) => d.id !== id));
    setEditingDish(null);
    setIsNewDish(false);
    setError('');
    setNotice(`Đã xóa món "${target.name}".`);
  };

  const toggleTable = (idx: number) => {
    const target = tables[idx];
    if (!target) return;
    if (target.active && target.openSession) {
      setNotice('');
      setError(`Không thể ngừng sử dụng ${target.code} khi đang có lượt phục vụ mở.`);
      return;
    }
    const nextActive = !target.active;
    setTables((prev) => prev.map((t, i) => (i === idx ? { ...t, active: nextActive } : t)));
    setError('');
    setNotice(`Đã chuyển ${target.code} sang trạng thái ${nextActive ? 'Đang dùng' : 'Ngừng dùng'}.`);
  };

  const toggleAccount = (idx: number) => {
    const target = accounts[idx];
    if (!target) return;
    const nextActive = !target.active;
    setAccounts((prev) => prev.map((a, i) => (i === idx ? { ...a, active: nextActive } : a)));
    setError('');
    setNotice(
      nextActive
        ? `Đã mở khóa tài khoản ${target.username}.`
        : `Đã khóa tài khoản ${target.username} và thu hồi các phiên đang hoạt động.`,
    );
  };

  const filteredDishes = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return dishes;
    return dishes.filter((d) => d.name.toLowerCase().includes(q) || d.category.toLowerCase().includes(q));
  }, [dishes, search]);

  const filteredOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return INITIAL_ORDERS;
    return INITIAL_ORDERS.filter((o) => o.code.toLowerCase().includes(q) || o.table.toLowerCase().includes(q));
  }, [search]);

  const invalidRange = appliedFrom > appliedTo;
  const revOrders = useMemo(() => {
    if (invalidRange) return [];
    return INITIAL_ORDERS.filter((o) => o.date >= appliedFrom && o.date <= appliedTo);
  }, [appliedFrom, appliedTo, invalidRange]);

  const revTotal = revOrders.reduce((s, o) => s + o.paid, 0);
  const completedCount = revOrders.filter((o) => o.status === 'DA_THANH_TOAN').length;
  const txCount = revOrders.reduce((s, o) => s + o.invoices, 0);

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar" aria-label="Danh mục quản trị">
        <div className="admin-sidebar-head">
          <span>Quản trị quán</span>
        </div>
        <nav className="admin-nav">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`admin-nav-btn${screen === item.id ? ' active' : ''}`}
              onClick={() => switchScreen(item.id)}
            >
              <span className="admin-nav-icon">{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
        <div className="admin-sidebar-foot">G18. CAFÉ · Quản lý</div>
      </aside>

      <div className="admin-main">
        {notice && (
          <div className="pos-toast admin-toast" role="status">
            <span>{notice}</span>
            <button type="button" className="pos-toast-close" onClick={() => setNotice('')} aria-label="Đóng thông báo">
              <IconX size={15} />
            </button>
          </div>
        )}
        {error && (
          <div className="pos-toast admin-toast error" role="alert">
            <span>{error}</span>
            <button type="button" className="pos-toast-close" onClick={() => setError('')} aria-label="Đóng lỗi">
              <IconX size={15} />
            </button>
          </div>
        )}

        {screen === 'menu' && (
          <>
            <div className="admin-top">
              <div className="admin-top-title">
                <h2>Thực đơn & Giá bán</h2>
                <span className="pos-bar-count">{filteredDishes.length} món</span>
              </div>
              <div className="admin-top-controls">
                <div className="admin-search">
                  <IconSearch size={15} />
                  <input
                    type="search"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    placeholder="Tìm món hoặc nhóm…"
                    aria-label="Tìm món"
                  />
                </div>
                <button type="button" className="pos-btn primary" onClick={openCreateDish}>
                  <IconPlus size={15} /> Thêm món
                </button>
              </div>
            </div>

            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Nhóm</th>
                    <th>Tên món</th>
                    <th className="num">Giá bán</th>
                    <th>Tình trạng</th>
                    <th className="actions-col">Chi tiết</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDishes.map((d) => {
                    const isSelected = editingDish?.id === d.id && !isNewDish;
                    return (
                      <tr
                        key={d.id}
                        className={`clickable-row${isSelected ? ' selected' : ''}`}
                        onClick={() => openEditDish(d)}
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            openEditDish(d);
                          }
                        }}
                      >
                        <td className="muted-cell">{d.category}</td>
                        <td>
                          <strong>{d.name}</strong>
                          {d.description && <div className="dish-row-desc">{d.description}</div>}
                        </td>
                        <td className="num tabular">{fmtVnd(d.price)}</td>
                        <td>
                          <span className="admin-status">
                            <span
                              className={`pos-dot ${
                                d.status === 'CON_MON' ? 'green' : d.status === 'TAM_HET' ? 'amber' : 'red'
                              }`}
                            />
                            {d.status === 'CON_MON' ? 'Còn món' : d.status === 'TAM_HET' ? 'Tạm hết' : 'Ngừng bán'}
                          </span>
                        </td>
                        <td className="actions-col">
                          <span className="row-edit-hint">Sửa</span>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredDishes.length === 0 && (
                    <tr>
                      <td colSpan={5} className="empty-cell">
                        Không tìm thấy món phù hợp.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        {screen === 'tables' && (
          <>
            <div className="admin-top">
              <div className="admin-top-title">
                <h2>Bàn & Mã QR</h2>
                <span className="pos-bar-count">{tables.length} bàn</span>
              </div>
            </div>

            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Bàn</th>
                    <th>Khu vực</th>
                    <th>Mã QR</th>
                    <th>Lượt hiện tại</th>
                    <th>Trạng thái</th>
                    <th className="actions-col">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {tables.map((t, idx) => (
                    <tr key={t.id}>
                      <td>
                        <strong>{t.code}</strong>
                      </td>
                      <td className="muted-cell">{t.area}</td>
                      <td>
                        <code>{t.qr}</code>
                      </td>
                      <td>
                        {t.openSession ? (
                          <span className="admin-status">
                            <span className="pos-dot amber" /> Đang có khách
                          </span>
                        ) : (
                          <span className="muted-cell">Trống</span>
                        )}
                      </td>
                      <td>
                        <span className="admin-status">
                          <span className={`pos-dot ${t.active ? 'green' : 'red'}`} />
                          {t.active ? 'Đang dùng' : 'Ngừng dùng'}
                        </span>
                      </td>
                      <td className="actions-col">
                        <div className="admin-actions">
                          <button type="button" className="admin-btn" onClick={() => setQrModalTable(t)}>
                            <IconQr size={14} /> Xem QR
                          </button>
                          <button
                            type="button"
                            className={`admin-btn${t.active ? ' danger' : ' primary'}`}
                            onClick={() => toggleTable(idx)}
                          >
                            {t.active ? 'Ngừng dùng' : 'Kích hoạt'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {screen === 'accounts' && (
          <>
            <div className="admin-top">
              <div className="admin-top-title">
                <h2>Tài khoản nhân viên</h2>
                <span className="pos-bar-count">{accounts.length} tài khoản</span>
              </div>
            </div>

            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Tên đăng nhập</th>
                    <th>Họ tên</th>
                    <th>Vai trò</th>
                    <th>Trạng thái</th>
                    <th className="actions-col">Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {accounts.map((a, idx) => (
                    <tr key={a.id}>
                      <td>
                        <code>{a.username}</code>
                      </td>
                      <td>
                        <strong>{a.name}</strong>
                      </td>
                      <td className="muted-cell">
                        {a.role === 'QUAN_LY' ? 'Quản lý' : a.role === 'PHUC_VU' ? 'Phục vụ' : 'Pha chế'}
                      </td>
                      <td>
                        <span className="admin-status">
                          <span className={`pos-dot ${a.active ? 'green' : 'red'}`} />
                          {a.active ? 'Hoạt động' : 'Bị khóa'}
                        </span>
                      </td>
                      <td className="actions-col">
                        <div className="admin-actions">
                          <button
                            type="button"
                            className={`admin-btn${a.active ? ' danger' : ' primary'}`}
                            onClick={() => toggleAccount(idx)}
                          >
                            {a.active ? 'Khóa tài khoản' : 'Mở khóa'}
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {screen === 'orders' && (
          <>
            <div className="admin-top">
              <div className="admin-top-title">
                <h2>Tra cứu đơn hàng</h2>
                <span className="pos-bar-count">{filteredOrders.length} đơn</span>
              </div>
              <div className="admin-search">
                <IconSearch size={15} />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm mã đơn hoặc bàn…"
                  aria-label="Tìm đơn hàng"
                />
              </div>
            </div>

            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Mã đơn</th>
                    <th>Bàn</th>
                    <th>Thời điểm tạo</th>
                    <th>Trạng thái</th>
                    <th className="num">Tổng đơn</th>
                    <th className="num">Đã thu</th>
                    <th className="num">Hóa đơn</th>
                    <th className="actions-col">Chi tiết</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredOrders.map((o) => (
                    <tr
                      key={o.code}
                      className={`clickable-row${viewingOrder?.code === o.code ? ' selected' : ''}`}
                      onClick={() => setViewingOrder(o)}
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setViewingOrder(o);
                        }
                      }}
                    >
                      <td>
                        <code>{o.code}</code>
                      </td>
                      <td>{o.table}</td>
                      <td className="muted-cell tabular">{o.created}</td>
                      <td>
                        <span className="admin-status">
                          <span
                            className={`pos-dot ${
                              o.status === 'DA_THANH_TOAN' ? 'green' : o.status === 'DANG_MO' ? 'amber' : 'red'
                            }`}
                          />
                          {o.status === 'DA_THANH_TOAN'
                            ? 'Đã thanh toán'
                            : o.status === 'DANG_MO'
                              ? 'Đang mở'
                              : 'Đã hủy'}
                        </span>
                      </td>
                      <td className="num tabular">{fmtVnd(o.total)}</td>
                      <td className="num tabular">{fmtVnd(o.paid)}</td>
                      <td className="num tabular">{o.invoices}</td>
                      <td className="actions-col">
                        <span className="row-edit-hint">Xem</span>
                      </td>
                    </tr>
                  ))}
                  {filteredOrders.length === 0 && (
                    <tr>
                      <td colSpan={8} className="empty-cell">
                        Không có đơn hàng phù hợp.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        {screen === 'revenue' && (
          <>
            <div className="admin-top">
              <div className="admin-top-title">
                <h2>Thống kê doanh thu</h2>
              </div>
              <div className="admin-date-filter">
                <label>
                  <span>Từ</span>
                  <input type="date" value={revFrom} onChange={(e) => setRevFrom(e.target.value)} />
                </label>
                <label>
                  <span>Đến</span>
                  <input type="date" value={revTo} onChange={(e) => setRevTo(e.target.value)} />
                </label>
                <button
                  type="button"
                  className="pos-btn primary"
                  onClick={() => {
                    setAppliedFrom(revFrom);
                    setAppliedTo(revTo);
                  }}
                >
                  Áp dụng
                </button>
              </div>
            </div>

            {invalidRange && (
              <div className="pos-toast admin-toast error" role="alert">
                <span>Khoảng ngày không hợp lệ: ngày bắt đầu không được lớn hơn ngày kết thúc.</span>
              </div>
            )}

            <div className="admin-ledger">
              <div className="admin-ledger-cell primary">
                <span>Tổng doanh thu đã thu</span>
                <strong className="tabular">{fmtVnd(revTotal)}</strong>
                <small>
                  {appliedFrom} đến {appliedTo}
                </small>
              </div>
              <div className="admin-ledger-cell">
                <span>Đơn hoàn tất</span>
                <strong className="tabular">{completedCount}</strong>
                <small>Đã thanh toán đủ</small>
              </div>
              <div className="admin-ledger-cell">
                <span>Giao dịch thu tiền</span>
                <strong className="tabular">{txCount}</strong>
                <small>Tiền mặt & chuyển khoản</small>
              </div>
            </div>

            <div className="admin-subhead">
              <h3>Chi tiết đơn trong kỳ</h3>
              <span className="pos-bar-count">{revOrders.length} đơn</span>
            </div>

            <div className="admin-table-wrap">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Mã đơn</th>
                    <th>Bàn</th>
                    <th>Thời điểm</th>
                    <th>Trạng thái</th>
                    <th className="num">Thực thu</th>
                  </tr>
                </thead>
                <tbody>
                  {revOrders.map((o) => (
                    <tr
                      key={o.code}
                      className={`clickable-row${viewingOrder?.code === o.code ? ' selected' : ''}`}
                      onClick={() => setViewingOrder(o)}
                    >
                      <td>
                        <code>{o.code}</code>
                      </td>
                      <td>{o.table}</td>
                      <td className="muted-cell tabular">{o.created}</td>
                      <td>
                        <span className="admin-status">
                          <span
                            className={`pos-dot ${
                              o.status === 'DA_THANH_TOAN' ? 'green' : o.status === 'DANG_MO' ? 'amber' : 'red'
                            }`}
                          />
                          {o.status === 'DA_THANH_TOAN'
                            ? 'Đã thanh toán'
                            : o.status === 'DANG_MO'
                              ? 'Đang mở'
                              : 'Đã hủy'}
                        </span>
                      </td>
                      <td className="num tabular">{fmtVnd(o.paid)}</td>
                    </tr>
                  ))}
                  {revOrders.length === 0 && (
                    <tr>
                      <td colSpan={5} className="empty-cell">
                        Không có giao dịch nào trong khoảng ngày đã chọn.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {editingDish && (
        <div
          className="drawer-backdrop"
          role="presentation"
          onClick={() => {
            setEditingDish(null);
            setIsNewDish(false);
          }}
        >
          <form
            className="admin-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="dish-drawer-title"
            onClick={(e) => e.stopPropagation()}
            onSubmit={saveDish}
          >
            <div className="admin-drawer-head">
              <div>
                <h2 id="dish-drawer-title">{isNewDish ? 'Thêm món mới' : 'Chi tiết món'}</h2>
                {!isNewDish && <code>ID #{editingDish.id}</code>}
              </div>
              <button
                type="button"
                className="pos-toast-close"
                onClick={() => {
                  setEditingDish(null);
                  setIsNewDish(false);
                }}
                aria-label="Đóng bảng chi tiết"
              >
                <IconX size={17} />
              </button>
            </div>

            <div className="admin-drawer-body">
              <label className="drawer-field">
                <span>Tên món</span>
                <input
                  type="text"
                  value={editingDish.name}
                  onChange={(e) => setEditingDish({ ...editingDish, name: e.target.value })}
                  placeholder="Ví dụ: Cà phê muối"
                  required
                  autoFocus
                />
              </label>

              <div className="drawer-grid-2">
                <label className="drawer-field">
                  <span>Nhóm đồ uống</span>
                  <select
                    value={editingDish.category}
                    onChange={(e) => setEditingDish({ ...editingDish, category: e.target.value })}
                  >
                    {DISH_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="drawer-field">
                  <span>Giá bán (VNĐ)</span>
                  <input
                    type="number"
                    min={0}
                    step={1000}
                    value={editingDish.price}
                    onChange={(e) => setEditingDish({ ...editingDish, price: Number(e.target.value) })}
                    className="tabular"
                  />
                </label>
              </div>

              <div className="drawer-field">
                <span>Tình trạng phục vụ</span>
                <div className="drawer-status-group" role="group" aria-label="Tình trạng món">
                  {(
                    [
                      { id: 'CON_MON', label: 'Còn món', dot: 'green' },
                      { id: 'TAM_HET', label: 'Tạm hết', dot: 'amber' },
                      { id: 'NGUNG_BAN', label: 'Ngừng bán', dot: 'red' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={editingDish.status === opt.id ? 'active' : ''}
                      onClick={() => setEditingDish({ ...editingDish, status: opt.id })}
                    >
                      <span className={`pos-dot ${opt.dot}`} />
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <label className="drawer-field">
                <span>Mô tả ngắn</span>
                <textarea
                  rows={3}
                  value={editingDish.description}
                  onChange={(e) => setEditingDish({ ...editingDish, description: e.target.value })}
                  placeholder="Thành phần hoặc ghi chú hiển thị cho khách…"
                />
              </label>

              {!isNewDish && (
                <div className="drawer-meta-note">
                  {editingDish.hasTx
                    ? 'Món này đã có giao dịch nên không thể xóa; chuyển sang Ngừng bán nếu muốn ẩn khỏi thực đơn.'
                    : 'Món chưa phát sinh giao dịch, có thể xóa vĩnh viễn nếu không dùng nữa.'}
                </div>
              )}
            </div>

            <div className="admin-drawer-foot">
              {!isNewDish ? (
                <button
                  type="button"
                  className="kds-danger-link"
                  disabled={editingDish.hasTx}
                  onClick={() => deleteDish(editingDish.id)}
                >
                  Xóa món
                </button>
              ) : (
                <span />
              )}
              <div className="admin-actions">
                <button
                  type="button"
                  className="pos-btn secondary"
                  onClick={() => {
                    setEditingDish(null);
                    setIsNewDish(false);
                  }}
                >
                  Hủy
                </button>
                <button type="submit" className="pos-btn primary">
                  {isNewDish ? 'Thêm món' : 'Lưu thay đổi'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {viewingOrder && (
        <div className="drawer-backdrop" role="presentation" onClick={() => setViewingOrder(null)}>
          <div
            className="admin-drawer"
            role="dialog"
            aria-modal="true"
            aria-labelledby="order-drawer-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="admin-drawer-head">
              <div>
                <h2 id="order-drawer-title">Chi tiết đơn hàng</h2>
                <code>{viewingOrder.code}</code>
              </div>
              <button
                type="button"
                className="pos-toast-close"
                onClick={() => setViewingOrder(null)}
                aria-label="Đóng chi tiết đơn hàng"
              >
                <IconX size={17} />
              </button>
            </div>

            <div className="admin-drawer-body">
              <div className="order-drawer-meta">
                <div>
                  <span>Bàn</span>
                  <strong>{viewingOrder.table}</strong>
                </div>
                <div>
                  <span>Trạng thái</span>
                  <span className="admin-status">
                    <span
                      className={`pos-dot ${
                        viewingOrder.status === 'DA_THANH_TOAN'
                          ? 'green'
                          : viewingOrder.status === 'DANG_MO'
                            ? 'amber'
                            : 'red'
                      }`}
                    />
                    {viewingOrder.status === 'DA_THANH_TOAN'
                      ? 'Đã thanh toán'
                      : viewingOrder.status === 'DANG_MO'
                        ? 'Đang mở'
                        : 'Đã hủy'}
                  </span>
                </div>
                <div>
                  <span>Thời điểm tạo</span>
                  <strong className="tabular">{viewingOrder.created}</strong>
                </div>
                <div>
                  <span>Thu ngân</span>
                  <strong>{viewingOrder.cashier}</strong>
                </div>
                <div>
                  <span>Phương thức</span>
                  <strong>{viewingOrder.method}</strong>
                </div>
                <div>
                  <span>Số hóa đơn</span>
                  <strong className="tabular">{viewingOrder.invoices}</strong>
                </div>
              </div>

              <div className="order-drawer-section">
                <h3>Danh sách món</h3>
                <div className="order-drawer-lines">
                  {viewingOrder.lines.map((line, idx) => (
                    <div className="pos-slip-line" key={`${line.name}-${idx}`}>
                      <span className="pos-slip-qty">{line.qty}×</span>
                      <div className="pos-slip-desc">
                        <div className={`pos-slip-name${viewingOrder.status === 'DA_HUY' ? ' struck' : ''}`}>
                          {line.name}
                        </div>
                        {line.note && <div className="pos-slip-note">{line.note}</div>}
                      </div>
                      <span className={`pos-slip-price${viewingOrder.status === 'DA_HUY' ? ' struck' : ''}`}>
                        {fmtVnd(line.price * line.qty)}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="pos-slip-totals order-drawer-totals">
                <div>
                  <span>Tổng đơn</span>
                  <span className="tabular">{fmtVnd(viewingOrder.total)}</span>
                </div>
                <div>
                  <span>Đã thu</span>
                  <span className="tabular">{fmtVnd(viewingOrder.paid)}</span>
                </div>
                <div className="pos-slip-due">
                  <span>Còn phải thu</span>
                  <strong className="tabular">{fmtVnd(Math.max(0, viewingOrder.total - viewingOrder.paid))}</strong>
                </div>
              </div>
            </div>

            <div className="admin-drawer-foot">
              <span />
              <button type="button" className="pos-btn primary" onClick={() => setViewingOrder(null)}>
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {qrModalTable && (
        <div className="modal-backdrop" role="presentation" onClick={() => setQrModalTable(null)}>
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="qr-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close"
              onClick={() => setQrModalTable(null)}
              aria-label="Đóng mã QR"
            >
              <IconX size={17} />
            </button>
            <h2 id="qr-modal-title">
              {qrModalTable.code} · {qrModalTable.area}
            </h2>
            <p>Khách quét mã này tại bàn để mở trực tiếp thực đơn và theo dõi đơn hàng.</p>
            <div className="qr-preview-box">
              <img src="/logos/logo_1.jpg" alt="G18. CAFÉ" className="qr-brand-logo" />
              <QRCodeSVG
                value={`${window.location.origin}/menu?table=${qrModalTable.code.replace(/[^0-9]/g, '') || qrModalTable.id}`}
                size={188}
                bgColor="#f2eee5"
                fgColor="#022164"
              />
              <code>{qrModalTable.qr}</code>
            </div>
            <div className="modal-actions">
              <button type="button" className="pos-btn primary" onClick={() => setQrModalTable(null)}>
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
