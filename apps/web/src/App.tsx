import { useEffect, useState } from 'react';
import type { MeResponse, StaffRole } from '@cafe/contracts';
import { Admin } from './areas/admin/Admin';
import { Menu } from './areas/customer/Menu';
import { KDS } from './areas/kds/KDS';
import { POS } from './areas/pos/POS';
import { Login } from './areas/auth/Login';
import { IconLogin } from './components/Icons';
import { apiRequest, clearLogin, getStaff, getToken } from './lib/api';

const areas = [
  { path: '/menu', label: 'Thực đơn' },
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
    window.location.pathname.replace(/\/$/, '') || '/menu',
  );
  const [staff, setStaff] = useState(getStaff);
  const [checking, setChecking] = useState(Boolean(getToken()));
  useEffect(() => {
    const onAuth = () => setStaff(getStaff());
    const onPop = () =>
      setPath(window.location.pathname.replace(/\/$/, '') || '/menu');
    window.addEventListener('cafe:auth', onAuth);
    window.addEventListener('storage', onAuth);
    window.addEventListener('popstate', onPop);
    if (getToken())
      void apiRequest<MeResponse>('/api/auth/me')
        .then((result) => setStaff(result.user))
        .catch(() => {}) // apiRequest clears the session only for a confirmed 401.
        .finally(() => setChecking(false));
    const poll = window.setInterval(() => {
      if (getToken()) void apiRequest('/api/auth/me').catch(() => {});
    }, 30_000);
    return () => {
      window.removeEventListener('cafe:auth', onAuth);
      window.removeEventListener('storage', onAuth);
      window.removeEventListener('popstate', onPop);
      clearInterval(poll);
    };
  }, []);
  const navigate = (next: string) => {
    if (next === path) return;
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
  else if (path === '/login')
    content = (
      <Login
        onSuccess={(role) =>
          navigate(Object.keys(roles).find((key) => roles[key] === role)!)
        }
        onGoHome={() => navigate('/menu')}
      />
    );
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
        <div className="topbar-inner">
          <div className="topbar-left">
            <a
              className="brand"
              href="/menu"
              onClick={(event) => {
                event.preventDefault();
                navigate('/menu');
              }}
            >
              <img
                src="/logos/logo_2.jpg"
                alt=""
                className="brand-logo-circle"
              />
              <span className="brand-title">G18. CAFÉ</span>
            </a>
            <nav className="nav-tabs" aria-label="Khu vực làm việc">
              {areas.map((area) => (
                <button
                  type="button"
                  key={area.path}
                  className={`nav-tab${path === area.path ? ' active' : ''}`}
                  aria-current={path === area.path ? 'page' : undefined}
                  onClick={() => navigate(area.path)}
                >
                  {area.label}
                </button>
              ))}
            </nav>
          </div>
          <div className="topbar-right">
            {staff ? (
              <div className="staff-info">
                <span>{staff.fullName}</span>
                <button
                  className="topbar-login-btn"
                  onClick={() => void logout()}
                >
                  Đăng xuất
                </button>
              </div>
            ) : (
              <button
                className="topbar-login-btn"
                onClick={() => navigate('/login')}
              >
                <IconLogin size={15} /> Đăng nhập nhân viên
              </button>
            )}
          </div>
        </div>
      </header>
      <main className="workspace">
        <div
          className={
            path === '/menu' ||
            path === '/admin' ||
            path === '/login' ||
            (!staff && Boolean(roles[path]))
              ? 'full-workspace'
              : 'page-wrap'
          }
        >
          {content}
        </div>
      </main>
    </div>
  );
}
