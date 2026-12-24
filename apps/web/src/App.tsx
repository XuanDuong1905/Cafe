import { useEffect, useState } from 'react';
import type { MeResponse, StaffRole } from '@cafe/contracts';
import { Admin } from './areas/admin/Admin';
import { Menu } from './areas/customer/Menu';
import { KDS } from './areas/kds/KDS';
import { POS } from './areas/pos/POS';
import { Login } from './areas/auth/Login';
import { IconLogin } from './components/Icons';
import {
  apiRequest,
  clearLogin,
  getStaff,
  getToken,
  syncStaff,
} from './lib/api';
import { formatRole } from './lib/format';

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

function readLocation() {
  return {
    pathname: window.location.pathname.replace(/\/$/, '') || '/menu',
    search: window.location.search,
  };
}

export function App() {
  const [location, setLocation] = useState(readLocation);
  const path = location.pathname;
  const [staff, setStaff] = useState(getStaff);
  const [checking, setChecking] = useState(Boolean(getToken()));
  const [logoutError, setLogoutError] = useState('');

  useEffect(() => {
    const syncMe = () =>
      apiRequest<MeResponse>('/api/auth/me')
        .then((result) => {
          syncStaff(result.user);
          setStaff(result.user);
        })
        .catch(() => {});
    const onAuth = () => setStaff(getStaff());
    const onPop = () => setLocation(readLocation());
    const onVisibility = () => {
      if (document.visibilityState === 'visible' && getToken()) void syncMe();
    };
    window.addEventListener('cafe:auth', onAuth);
    window.addEventListener('storage', onAuth);
    window.addEventListener('popstate', onPop);
    document.addEventListener('visibilitychange', onVisibility);
    if (getToken()) void syncMe().finally(() => setChecking(false));
    const poll = window.setInterval(() => {
      if (getToken() && document.visibilityState !== 'hidden') void syncMe();
    }, 30_000);
    return () => {
      window.removeEventListener('cafe:auth', onAuth);
      window.removeEventListener('storage', onAuth);
      window.removeEventListener('popstate', onPop);
      document.removeEventListener('visibilitychange', onVisibility);
      clearInterval(poll);
    };
  }, []);

  const navigate = (next: string) => {
    const url = new URL(next, window.location.origin);
    const normalizedPath = url.pathname.replace(/\/$/, '') || '/menu';
    const nextHref = `${normalizedPath}${url.search}`;
    if (
      normalizedPath === location.pathname &&
      url.search === location.search
    )
      return;
    window.history.pushState({}, '', nextHref);
    setLocation({ pathname: normalizedPath, search: url.search });
  };

  const handleLoginSuccess = (role: StaffRole) => {
    const home =
      Object.keys(roles).find((key) => roles[key] === role) || '/menu';
    navigate(home);
  };

  const logout = async () => {
    setLogoutError('');
    try {
      await apiRequest('/api/auth/logout', { method: 'POST', body: '{}' });
    } catch (error) {
      setLogoutError(
        error instanceof Error
          ? `${error.message} (đã xóa phiên trên thiết bị này)`
          : 'Không kết nối được máy chủ; đã xóa phiên trên thiết bị này.',
      );
    } finally {
      clearLogin();
    }
  };

  const isStandaloneLogin =
    path === '/login' || (!checking && !staff && Boolean(roles[path]));

  if (isStandaloneLogin) {
    return (
      <Login
        onSuccess={handleLoginSuccess}
        onGoHome={() => navigate('/menu')}
      />
    );
  }

  let content;
  if (path === '/menu')
    content = <Menu search={location.search} onNavigate={navigate} />;
  else if (!roles[path])
    content = (
      <section className="state-card">
        <h1>Không tìm thấy trang</h1>
        <p>Đường dẫn bạn mở không tồn tại hoặc đã thay đổi.</p>
        <a
          className="btn primary pill"
          href="/menu"
          onClick={(event) => {
            event.preventDefault();
            navigate('/menu');
          }}
        >
          Về thực đơn
        </a>
      </section>
    );
  else if (checking)
    content = (
      <p className="session-checking" role="status">
        Đang kiểm tra phiên…
      </p>
    );
  else if (staff && staff.role !== 'MANAGER' && staff.role !== roles[path])
    content = (
      <section className="state-card">
        <h1>Không có quyền truy cập</h1>
        <p>
          Tài khoản hiện tại thuộc vai trò {formatRole(staff.role)}, không thể
          mở khu vực này.
        </p>
        <button
          type="button"
          className="btn primary pill"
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

  const visibleAreas = staff ? areas : [areas[0]];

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
                if (path !== '/menu') navigate('/menu');
              }}
            >
              <img
                src="/logos/logo_2.jpg"
                alt=""
                width={40}
                height={40}
                className="brand-logo-circle"
              />
              <span className="brand-title">G18. CAFÉ</span>
            </a>
            <nav
              className={`nav-tabs${visibleAreas.length === 1 ? ' single-tab' : ''}`}
              aria-label="Khu vực làm việc"
            >
              {visibleAreas.map((area) => {
                const requiredRole = roles[area.path];
                const restricted = Boolean(
                  staff &&
                    staff.role !== 'MANAGER' &&
                    requiredRole &&
                    requiredRole !== staff.role,
                );
                return (
                  <button
                    type="button"
                    key={area.path}
                    className={`nav-tab${path === area.path ? ' active' : ''}${restricted ? ' restricted' : ''}`}
                    aria-current={path === area.path ? 'page' : undefined}
                    title={
                      restricted
                        ? `Khu vực dành cho ${formatRole(requiredRole)}`
                        : undefined
                    }
                    onClick={() => {
                      if (area.path !== path) navigate(area.path);
                    }}
                  >
                    {area.label}
                  </button>
                );
              })}
            </nav>
          </div>
          <div className="topbar-right">
            {staff ? (
              <div className="staff-info">
                <div className="staff-identity">
                  <span className="staff-name" title={staff.fullName}>
                    {staff.fullName}
                  </span>
                  <span className="staff-role">{formatRole(staff.role)}</span>
                </div>
                <button
                  type="button"
                  className="topbar-login-btn"
                  onClick={() => void logout()}
                >
                  Đăng xuất
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="topbar-login-btn"
                onClick={() => navigate('/login')}
              >
                <IconLogin size={15} /> Đăng nhập nhân viên
              </button>
            )}
          </div>
        </div>
      </header>
      {logoutError && (
        <div className="shell-toast-wrap">
          <div className="pos-toast error" role="status">
            <span>{logoutError}</span>
            <button
              type="button"
              className="pos-toast-close"
              onClick={() => setLogoutError('')}
              aria-label="Đóng thông báo"
            >
              ×
            </button>
          </div>
        </div>
      )}
      <main className="workspace">
        <div className="full-workspace">{content}</div>
      </main>
    </div>
  );
}
