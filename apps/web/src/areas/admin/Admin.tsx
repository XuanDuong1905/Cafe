import { useState } from 'react';

type AdminScreen = 'menu' | 'tables' | 'accounts' | 'orders' | 'revenue' | 'login';

type DishStatus = 'CON_MON' | 'TAM_HET' | 'NGUNG_BAN';

interface AdminDish {
  id: number;
  category: string;
  name: string;
  price: number;
  status: DishStatus;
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

interface AdminOrderRow {
  code: string;
  table: string;
  created: string;
  status: 'DA_THANH_TOAN' | 'DANG_MO' | 'DA_HUY';
  total: number;
  paid: number;
  invoices: number;
}

const INITIAL_DISHES: AdminDish[] = [
  { id: 12, category: 'Cà phê', name: 'Cà phê muối', price: 30000, status: 'CON_MON', hasTx: true },
  { id: 14, category: 'Cà phê', name: 'Cà phê sữa đá', price: 30000, status: 'CON_MON', hasTx: true },
  { id: 18, category: 'Cà phê', name: 'Bạc xỉu', price: 35000, status: 'TAM_HET', hasTx: true },
  { id: 27, category: 'Trà', name: 'Trà đào cam sả', price: 35000, status: 'CON_MON', hasTx: true },
  { id: 31, category: 'Đá xay', name: 'Matcha latte', price: 42000, status: 'NGUNG_BAN', hasTx: false },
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
  { code: 'DH-20261202-01', table: 'Bàn 04', created: '2026-12-02 09:15', status: 'DA_THANH_TOAN', total: 95000, paid: 95000, invoices: 2 },
  { code: 'DH-20261202-02', table: 'Bàn 07', created: '2026-12-02 10:05', status: 'DANG_MO', total: 70000, paid: 35000, invoices: 1 },
  { code: 'DH-20261203-01', table: 'Bàn 01', created: '2026-12-03 14:20', status: 'DA_HUY', total: 0, paid: 0, invoices: 0 },
];

const NAV_ITEMS: Array<{ id: AdminScreen; label: string }> = [
  { id: 'menu', label: 'Thực đơn & Giá bán' },
  { id: 'tables', label: 'Bàn & Mã QR' },
  { id: 'accounts', label: 'Tài khoản nhân viên' },
  { id: 'orders', label: 'Tra cứu đơn hàng' },
  { id: 'revenue', label: 'Thống kê doanh thu' },
  { id: 'login', label: 'Đăng nhập' },
];

function fmtVnd(amount: number): string {
  return `${amount.toLocaleString('vi-VN')}đ`;
}

export function Admin() {
  const [screen, setScreen] = useState<AdminScreen>('menu');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [dishes, setDishes] = useState<AdminDish[]>(INITIAL_DISHES);
  const [tables, setTables] = useState<AdminTable[]>(INITIAL_TABLES);
  const [accounts, setAccounts] = useState<AdminAccount[]>(INITIAL_ACCOUNTS);
  const [revFrom, setRevFrom] = useState('2026-12-02');
  const [revTo, setRevTo] = useState('2026-12-03');
  const [appliedFrom, setAppliedFrom] = useState('2026-12-02');
  const [appliedTo, setAppliedTo] = useState('2026-12-03');

  const switchScreen = (next: AdminScreen) => {
    setScreen(next);
    setNotice('');
    setError('');
  };

  const bumpPrice = (idx: number) => {
    setDishes((prev) => {
      const next = prev.map((d, i) => (i === idx ? { ...d, price: d.price + 5000 } : d));
      const updated = next[idx];
      if (updated) {
        setError('');
        setNotice(`Đã cập nhật giá "${updated.name}" thành ${fmtVnd(updated.price)}.`);
      }
      return next;
    });
  };

  const cycleDishStatus = (idx: number) => {
    const cycle: DishStatus[] = ['CON_MON', 'TAM_HET', 'NGUNG_BAN'];
    setDishes((prev) => {
      const next = prev.map((d, i) => {
        if (i !== idx) return d;
        const nextStatus = cycle[(cycle.indexOf(d.status) + 1) % cycle.length] ?? 'CON_MON';
        return { ...d, status: nextStatus };
      });
      const updated = next[idx];
      if (updated) {
        setError('');
        setNotice(`Đã cập nhật tình trạng món "${updated.name}".`);
      }
      return next;
    });
  };

  const deleteDish = (idx: number) => {
    const target = dishes[idx];
    if (!target) return;
    if (target.hasTx) {
      setNotice('');
      setError(`Không thể xóa "${target.name}" vì món đã có giao dịch. Vui lòng chuyển sang Ngừng bán.`);
      return;
    }
    setDishes((prev) => prev.filter((_, i) => i !== idx));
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
    setNotice(`Đã cập nhật ${target.code} sang trạng thái ${nextActive ? 'Đang dùng' : 'Ngừng dùng'}.`);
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

  const invalidRange = appliedFrom > appliedTo;
  const emptyRange = appliedFrom > '2026-12-03' || appliedTo < '2026-12-02';
  const revTotal = invalidRange || emptyRange ? 0 : 130000;
  const completedCount = invalidRange || emptyRange ? 0 : 1;
  const txCount = invalidRange || emptyRange ? 0 : 3;

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <h4>Quản trị</h4>
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`admin-nav-btn${screen === item.id ? ' active' : ''}`}
            onClick={() => switchScreen(item.id)}
          >
            {item.label}
          </button>
        ))}
      </aside>

      <div className="admin-main">
        {notice && <div className="notice-box">{notice}</div>}
        {error && <div className="notice-box error">{error}</div>}

        {screen === 'menu' && (
          <>
            <div className="admin-header">
              <h2>Thực đơn & Giá bán</h2>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Nhóm</th>
                    <th>Tên món</th>
                    <th>Giá bán</th>
                    <th>Tình trạng</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {dishes.map((d, idx) => (
                    <tr key={d.id}>
                      <td>{d.category}</td>
                      <td>
                        <strong>{d.name}</strong>
                      </td>
                      <td>{fmtVnd(d.price)}</td>
                      <td>
                        <span
                          className={`tag${d.status === 'CON_MON' ? '' : d.status === 'TAM_HET' ? ' amber' : ' red'}`}
                        >
                          {d.status === 'CON_MON'
                            ? 'Còn món'
                            : d.status === 'TAM_HET'
                              ? 'Tạm hết'
                              : 'Ngừng bán'}
                        </span>
                      </td>
                      <td className="action-cell">
                        <button type="button" className="btn" onClick={() => bumpPrice(idx)}>
                          +5.000đ
                        </button>
                        <button type="button" className="btn" onClick={() => cycleDishStatus(idx)}>
                          Đổi tình trạng
                        </button>
                        <button type="button" className="btn danger" onClick={() => deleteDish(idx)}>
                          Xóa
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {screen === 'tables' && (
          <>
            <div className="admin-header">
              <h2>Bàn & Mã QR</h2>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Bàn</th>
                    <th>Khu vực</th>
                    <th>Mã QR</th>
                    <th>Lượt hiện tại</th>
                    <th>Trạng thái</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {tables.map((t, idx) => (
                    <tr key={t.id}>
                      <td>
                        <strong>{t.code}</strong>
                      </td>
                      <td>{t.area}</td>
                      <td>
                        <code>{t.qr}</code>
                      </td>
                      <td>
                        {t.openSession ? (
                          <span className="tag amber">Đang có khách</span>
                        ) : (
                          <span className="muted-inline">Trống</span>
                        )}
                      </td>
                      <td>
                        <span className={`tag${t.active ? '' : ' red'}`}>
                          {t.active ? 'Đang dùng' : 'Ngừng dùng'}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className={`btn ${t.active ? 'danger' : 'primary'}`}
                          onClick={() => toggleTable(idx)}
                        >
                          {t.active ? 'Ngừng dùng' : 'Kích hoạt lại'}
                        </button>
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
            <div className="admin-header">
              <h2>Tài khoản nhân viên</h2>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Tên đăng nhập</th>
                    <th>Họ tên</th>
                    <th>Vai trò</th>
                    <th>Trạng thái</th>
                    <th>Thao tác</th>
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
                      <td>
                        <span className="tag blue">
                          {a.role === 'QUAN_LY'
                            ? 'Quản lý'
                            : a.role === 'PHUC_VU'
                              ? 'Phục vụ'
                              : 'Pha chế'}
                        </span>
                      </td>
                      <td>
                        <span className={`tag${a.active ? '' : ' red'}`}>
                          {a.active ? 'Hoạt động' : 'Bị khóa'}
                        </span>
                      </td>
                      <td>
                        <button
                          type="button"
                          className={`btn ${a.active ? 'danger' : 'primary'}`}
                          onClick={() => toggleAccount(idx)}
                        >
                          {a.active ? 'Khóa tài khoản' : 'Mở khóa'}
                        </button>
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
            <div className="admin-header">
              <h2>Tra cứu đơn hàng</h2>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Mã đơn</th>
                    <th>Bàn</th>
                    <th>Thời điểm tạo</th>
                    <th>Trạng thái</th>
                    <th>Tổng đơn</th>
                    <th>Đã thu</th>
                    <th>Số hóa đơn</th>
                  </tr>
                </thead>
                <tbody>
                  {INITIAL_ORDERS.map((o) => (
                    <tr key={o.code}>
                      <td>
                        <code>{o.code}</code>
                      </td>
                      <td>{o.table}</td>
                      <td>{o.created}</td>
                      <td>
                        <span
                          className={`tag${o.status === 'DA_THANH_TOAN' ? '' : o.status === 'DANG_MO' ? ' amber' : ' red'}`}
                        >
                          {o.status === 'DA_THANH_TOAN'
                            ? 'Đã thanh toán'
                            : o.status === 'DANG_MO'
                              ? 'Đang mở'
                              : 'Đã hủy'}
                        </span>
                      </td>
                      <td>{fmtVnd(o.total)}</td>
                      <td>{fmtVnd(o.paid)}</td>
                      <td>{o.invoices}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}

        {screen === 'revenue' && (
          <>
            <div className="admin-header">
              <h2>Thống kê doanh thu</h2>
            </div>
            <div className="filter-bar">
              <label>
                Từ ngày:{' '}
                <input type="date" value={revFrom} onChange={(e) => setRevFrom(e.target.value)} />
              </label>
              <label>
                Đến ngày:{' '}
                <input type="date" value={revTo} onChange={(e) => setRevTo(e.target.value)} />
              </label>
              <button
                type="button"
                className="btn primary"
                onClick={() => {
                  setAppliedFrom(revFrom);
                  setAppliedTo(revTo);
                }}
              >
                Xem thống kê
              </button>
            </div>
            {invalidRange && (
              <div className="notice-box error">
                Khoảng ngày không hợp lệ: Ngày bắt đầu không được lớn hơn ngày kết thúc.
              </div>
            )}
            <div className="kpi-row">
              <div className="kpi">
                <div className="label">Tổng doanh thu đã thu</div>
                <div className="value">{fmtVnd(revTotal)}</div>
              </div>
              <div className="kpi">
                <div className="label">Số đơn hoàn tất</div>
                <div className="value">{completedCount}</div>
              </div>
              <div className="kpi">
                <div className="label">Số giao dịch thu tiền</div>
                <div className="value">{txCount}</div>
              </div>
            </div>
          </>
        )}

        {screen === 'login' && (
          <>
            <div className="admin-header">
              <h2>Đăng nhập nội bộ</h2>
            </div>
            <div className="proto-card login-card">
              <h3>G18 Coffee</h3>
              <label className="form-field">
                Tên đăng nhập
                <input defaultValue="admin.duong" />
              </label>
              <label className="form-field">
                Mật khẩu
                <input type="password" defaultValue="••••••••" />
              </label>
              <button
                type="button"
                className="btn primary"
                onClick={() => {
                  setError('');
                  setNotice('Đăng nhập thành công.');
                  setScreen('menu');
                }}
              >
                Đăng nhập
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
