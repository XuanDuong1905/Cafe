import { useCallback, useEffect, useState } from 'react';
import type { MeResponse, StaffRole } from '@cafe/contracts';
import { Admin } from './areas/admin/Admin';
import { Menu } from './areas/customer/Menu';
import { KDS } from './areas/kds/KDS';
import { POS } from './areas/pos/POS';
import { Login, type StaffAreaPath } from './areas/auth/Login';
import { IconLogin } from './components/Icons';
import {
  apiRequest,
  clearLogin,
  getStaff,
  getToken,
  hasExpiredSession,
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
    hash: window.location.hash,
  };
}

function staffTarget(value: string | null) {
  if (!value?.startsWith('/') || value.startsWith('//')) return undefined;
  try {
    const url = new URL(value, window.location.origin);
    const area = url.pathname.replace(/\/$/, '') as StaffAreaPath;
    if (url.origin !== window.location.origin || !roles[area]) return undefined;
    return { area, href: `${area}${url.search}${url.hash}` };
  } catch {
    return undefined;
  }
}

export function App() {
  const [location, setLocation] = useState(readLocation);
  const path = location.pathname;
  const [staff, setStaff] = useState(getStaff);
  const [checking, setChecking] = useState(Boolean(getToken()));
  const [expired, setExpired] = useState(hasExpiredSession);
  const [logoutError, setLogoutError] = useState('');

  useEffect(() => {
    let active = true;
    let checkingToken = '';
    const syncMe = async () => {
      const token = getToken();
      if (!token || token === checkingToken) return;
      checkingToken = token;
      try {
        const result = await apiRequest<MeResponse>('/api/auth/me');
        if (active && syncStaff(result.user, token)) setStaff(result.user);
      } catch {
        // Transport errors preserve the cached session; only a confirmed 401 expires it.
      } finally {
        if (checkingToken === token) checkingToken = '';
        if (active && getToken() === token) setChecking(false);
      }
    };
    const onAuth = () => {
      setStaff(getStaff());
      setExpired(hasExpiredSession());
      setChecking(false);
    };
    const onStorage = (event: StorageEvent) => {
      if (event.key !== null && !['cafe:staff-token', 'cafe:staff'].includes(event.key)) return;
      const token = getToken();
      setStaff(getStaff());
      setExpired(hasExpiredSession());
      setChecking(Boolean(token));
      if (token) void syncMe();
    };
    const onPop = () => setLocation(readLocation());
    const onVisibility = () => {
      if (document.visibilityState !== 'visible') return;
      if (getToken()) void syncMe();
      else onAuth();
    };
    const onPageShow = (event: PageTransitionEvent) => {
      if (!event.persisted) return;
      const token = getToken();
      setLocation(readLocation());
      setStaff(getStaff());
      setExpired(hasExpiredSession());
      setChecking(Boolean(token));
      if (token) void syncMe();
    };
    window.addEventListener('cafe:auth', onAuth);
    window.addEventListener('storage', onStorage);
    window.addEventListener('popstate', onPop);
    window.addEventListener('pageshow', onPageShow);
    document.addEventListener('visibilitychange', onVisibility);
    if (getToken()) void syncMe();
    const poll = window.setInterval(() => {
      if (getToken() && document.visibilityState !== 'hidden') void syncMe();
    }, 30_000);
    return () => {
      active = false;
      window.removeEventListener('cafe:auth', onAuth);
      window.removeEventListener('storage', onStorage);
      window.removeEventListener('popstate', onPop);
      window.removeEventListener('pageshow', onPageShow);
      document.removeEventListener('visibilitychange', onVisibility);
      clearInterval(poll);
    };
  }, []);

  const navigate = useCallback((next: string, replace = false) => {
    const url = new URL(next, window.location.origin);
    if (url.origin !== window.location.origin) return;
    const normalizedPath = url.pathname.replace(/\/$/, '') || '/menu';
    const nextHref = `${normalizedPath}${url.search}${url.hash}`;
    const current = readLocation();
    if (
      normalizedPath === current.pathname &&
      url.search === current.search && url.hash === current.hash
    )
      return;
    if (replace) window.history.replaceState({}, '', nextHref);
    else window.history.pushState({}, '', nextHref);
    setLocation(readLocation());
  }, []);

  const requiresLogin = !checking && !staff && Boolean(roles[path]);
  const intendedHref = `${path}${location.search}${location.hash}`;
  const nextValues = new URLSearchParams(location.search).getAll('next');
  const requestedTarget = requiresLogin
    ? staffTarget(intendedHref)
    : path === '/login' && nextValues.length === 1
      ? staffTarget(nextValues[0])
      : undefined;

  useEffect(() => {
    if (requiresLogin)
      navigate(`/login?${new URLSearchParams({ next: intendedHref })}`, true);
  }, [requiresLogin, intendedHref, navigate]);

  const handleLoginSuccess = (role: StaffRole) => {
    setLogoutError('');
    const home = Object.keys(roles).find((key) => roles[key] === role) || '/menu';
    const destination = requestedTarget && roles[requestedTarget.area] === role
      ? requestedTarget.href : home;
    navigate(destination, true);
  };

  const logout = async () => {
    const token = getToken();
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
      clearLogin(token);
    }
  };

  const isStandaloneLogin = path === '/login' || requiresLogin;

  if (isStandaloneLogin) {
    return (
      <Login
        next={requestedTarget?.area}
        sessionNotice={expired ? 'Phiên đăng nhập đã hết hạn hoặc bị thu hồi. Vui lòng đăng nhập lại.' : logoutError}
        currentStaff={path === '/login' ? staff : null}
        onSuccess={handleLoginSuccess}
        onGoHome={() => navigate('/menu')}
        onNavigate={navigate}
        onLogout={logout}
      />
    );
  }

  let content;
  if (path === '/menu')
    content = (
      <Menu
        search={location.search}
        onNavigate={navigate}
        hasStaffTopbar={Boolean(staff)}
      />
    );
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
  else if (staff && staff.role !== roles[path])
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
  else if (staff)
    content = path === '/pos' ? <POS key={staff.id} staff={staff} /> : path === '/kds' ? <KDS key={staff.id} /> : <Admin key={staff.id} />;

  const visibleAreas = staff ? areas : [areas[0]];
  const showGlobalTopbar = path !== '/menu' || Boolean(staff);

  return (
    <div className="app-root">
      {showGlobalTopbar && (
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
      )}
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
