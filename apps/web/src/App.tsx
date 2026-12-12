import { useEffect, useState } from 'react';
import type { StaffDto, StaffRole } from '@cafe/contracts';
import { Admin } from './areas/admin/Admin';
import { Menu } from './areas/customer/Menu';
import { KDS } from './areas/kds/KDS';
import { POS } from './areas/pos/POS';
import { Login } from './areas/Login';
import { apiRequest, clearLogin, getStaff, getToken } from './lib/api';

const areas = [
  { path: '/menu', label: 'Khách hàng' },
  { path: '/pos', label: 'Phục vụ POS' },
  { path: '/kds', label: 'Pha chế KDS' },
  { path: '/admin', label: 'Quản lý' },
];
const roles: Record<string, StaffRole> = {
  '/pos': 'SERVER',
  '/kds': 'BARISTA',
  '/admin': 'MANAGER',
};
export function App() {
  const [path, setPath] = useState(
    window.location.pathname === '/' ? '/menu' : window.location.pathname,
  );
  const [staff, setStaff] = useState(getStaff);
  const [checking, setChecking] = useState(Boolean(getToken()));
  useEffect(() => {
    const onAuth = () => setStaff(getStaff());
    const onPop = () => setPath(window.location.pathname);
    window.addEventListener('cafe:auth', onAuth);
    window.addEventListener('popstate', onPop);
    if (getToken())
      void apiRequest<StaffDto>('/api/auth/me')
        .then(setStaff)
        .catch(() => {}) // apiRequest clears the session only for a confirmed 401.
        .finally(() => setChecking(false));
    const poll = window.setInterval(() => {
      if (getToken()) void apiRequest('/api/auth/me').catch(() => {});
    }, 30_000);
    return () => {
      window.removeEventListener('cafe:auth', onAuth);
      window.removeEventListener('popstate', onPop);
      clearInterval(poll);
    };
  }, []);
  const navigate = (next: string) => {
    window.history.pushState({}, '', next);
    setPath(next);
  };
  const logout = async () => {
    try {
      await apiRequest('/api/auth/logout', { method: 'POST', body: '{}' });
      clearLogin();
    } catch (error) {
      window.alert(
        error instanceof Error ? error.message : 'Đăng xuất chưa thành công.',
      );
    }
  };
  let content;
  if (path === '/menu') content = <Menu />;
  else if (!roles[path])
    content = (
      <section className="panel">
        <h1>Không tìm thấy trang</h1>
        <a href="/menu">Về thực đơn</a>
      </section>
    );
  else if (checking) content = <p role="status">Đang kiểm tra phiên…</p>;
  else if (!staff) content = <Login />;
  else if (staff.role !== roles[path])
    content = (
      <section className="panel">
        <h1>Không có quyền truy cập</h1>
        <p>Tài khoản của bạn có vai trò {staff.role}.</p>
        <button
          onClick={() =>
            navigate(
              Object.keys(roles).find((key) => roles[key] === staff.role)!,
            )
          }
        >
          Mở khu vực của tôi
        </button>
      </section>
    );
  else
    content = path === '/pos' ? <POS /> : path === '/kds' ? <KDS /> : <Admin />;
  return (
    <div className="app-root">
      <header className="topbar">
        <a
          className="brand"
          href="/menu"
          onClick={(event) => {
            event.preventDefault();
            navigate('/menu');
          }}
        >
          <span>G18 COFFEE</span>
        </a>
        <nav className="nav-tabs" aria-label="Khu vực làm việc">
          {areas.map((area) => (
            <button
              type="button"
              key={area.path}
              className={`nav-tab${path === area.path ? ' active' : ''}`}
              onClick={() => navigate(area.path)}
            >
              {area.label}
            </button>
          ))}
        </nav>
        {staff && (
          <div className="staff-info">
            <span>{staff.fullName}</span>
            <button onClick={() => void logout()}>Đăng xuất</button>
          </div>
        )}
      </header>
      <main className="workspace">
        <div className="page-wrap">{content}</div>
      </main>
    </div>
  );
}
