import { useCallback, useEffect, useState } from 'react';
import type { StaffAccountDto, StaffRole } from '@cafe/contracts';

import { Admin } from './areas/admin/Admin';
import {
  ApiClientError,
  canAccessPath,
  clearStoredToken,
  fetchAuthMe,
  getStoredToken,
  logoutStaff,
  onSessionInvalidated,
  PATH_REQUIRED_ROLE,
  ROLE_HOME_PATH,
  ROLE_LABELS,
  type AreaPath,
} from './areas/admin/auth-store';
import { LoginView } from './areas/admin/LoginView';
import './areas/admin/admin.css';
import { Menu } from './areas/customer/Menu';
import { KDS } from './areas/kds/KDS';
import { POS } from './areas/pos/POS';

type AppRoute = AreaPath | '/login';

interface AreaItem {
  path: AreaPath;
  label: string;
  requiredRole?: StaffRole;
}

const AREAS: AreaItem[] = [
  { path: '/menu', label: 'Khách hàng' },
  { path: '/pos', label: 'Phục vụ POS', requiredRole: 'SERVER' },
  { path: '/kds', label: 'Pha chế KDS', requiredRole: 'BARISTA' },
  { path: '/admin', label: 'Quản lý', requiredRole: 'MANAGER' },
];

function normalizeRoute(pathname: string): AppRoute {
  const cleaned = pathname.replace(/\/$/, '') || '/menu';
  if (cleaned === '/login') return '/login';
  const match = AREAS.find((a) => a.path === cleaned);
  return match ? match.path : '/menu';
}

export function App() {
  const [currentRoute, setCurrentRoute] = useState<AppRoute>(() =>
    normalizeRoute(window.location.pathname),
  );
  const [authStatus, setAuthStatus] = useState<'checking' | 'anonymous' | 'authenticated'>(() =>
    getStoredToken() ? 'checking' : 'anonymous',
  );
  const [authUser, setAuthUser] = useState<StaffAccountDto | null>(null);
  const [sessionMessage, setSessionMessage] = useState('');
  const [logoutError, setLogoutError] = useState('');

  const navigate = useCallback((route: AppRoute) => {
    const search = route === '/menu' ? window.location.search : '';
    window.history.pushState({}, '', `${route}${search}`);
    setCurrentRoute(route);
  }, []);

  useEffect(() => {
    const onPopState = () => setCurrentRoute(normalizeRoute(window.location.pathname));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  useEffect(() => {
    const unsubscribe = onSessionInvalidated((reason) => {
      setAuthUser(null);
      setAuthStatus('anonymous');
      setSessionMessage(reason);
    });
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!getStoredToken()) {
      setAuthStatus('anonymous');
      setAuthUser(null);
      return;
    }

    let cancelled = false;
    void fetchAuthMe()
      .then((res) => {
        if (!cancelled) {
          setAuthUser(res.user);
          setAuthStatus('authenticated');
          setSessionMessage('');
        }
      })
      .catch(() => {
        if (!cancelled) {
          clearStoredToken();
          setAuthUser(null);
          setAuthStatus('anonymous');
        }
      });

    return () => {
      cancelled = true;
    };
  }, []);

  const handleLoggedIn = (user: StaffAccountDto) => {
    setAuthUser(user);
    setAuthStatus('authenticated');
    setSessionMessage('');

    if (currentRoute === '/login' || currentRoute === '/menu') {
      navigate(ROLE_HOME_PATH[user.role]);
      return;
    }

    if (!canAccessPath(user, currentRoute)) {
      navigate(ROLE_HOME_PATH[user.role]);
    }
  };

  const handleLogout = async () => {
    setLogoutError('');
    try {
      const result = await logoutStaff();
      setAuthUser(null);
      setAuthStatus('anonymous');
      setSessionMessage(result.message);
      if (currentRoute !== '/menu') {
        navigate('/login');
      }
    } catch (err: unknown) {
      const detail =
        err instanceof ApiClientError
          ? err.message
          : 'Không thể kết nối máy chủ để thu hồi phiên đăng nhập. Vui lòng thử lại.';
      setLogoutError(`Chưa thể xác nhận đăng xuất phía máy chủ: ${detail}`);
    }
  };

  const renderMainContent = () => {
    if (currentRoute === '/menu') {
      return (
        <div className="page-wrap">
          <Menu />
        </div>
      );
    }

    if (authStatus === 'checking') {
      return (
        <div className="auth-gate-wrap">
          <div className="auth-gate-card">
            <h2>Đang kiểm tra phiên đăng nhập…</h2>
            <p className="auth-gate-subtitle">Vui lòng chờ hệ thống xác thực quyền truy cập.</p>
          </div>
        </div>
      );
    }

    if (currentRoute === '/login' || !authUser) {
      const targetArea = AREAS.find((a) => a.path === currentRoute);
      return (
        <LoginView
          requiredRole={targetArea?.requiredRole}
          targetLabel={targetArea?.label}
          sessionMessage={sessionMessage}
          onLoggedIn={handleLoggedIn}
        />
      );
    }

    const requiredRole = PATH_REQUIRED_ROLE[currentRoute];
    if (authUser.role !== requiredRole) {
      const homePath = ROLE_HOME_PATH[authUser.role];
      const homeArea = AREAS.find((a) => a.path === homePath);
      return (
        <div className="auth-gate-wrap">
          <div className="auth-gate-card">
            <span className="eyebrow">403 · KHÔNG ĐỦ QUYỀN TRUY CẬP</span>
            <h2>Vai trò hiện tại không được phép vào khu vực này</h2>
            <p className="auth-gate-subtitle">
              Bạn đang đăng nhập bằng tài khoản <strong>{authUser.fullName}</strong> (
              <code>{authUser.username}</code> — vai trò <strong>{ROLE_LABELS[authUser.role]}</strong>).
              Khu vực này chỉ dành cho vai trò <strong>{ROLE_LABELS[requiredRole]}</strong>.
            </p>
            <div className="guard-actions">
              <button type="button" className="btn primary" onClick={() => navigate(homePath)}>
                Đi tới {homeArea?.label ?? homePath}
              </button>
              <button type="button" className="btn danger" onClick={() => void handleLogout()}>
                Đăng xuất & đổi tài khoản
              </button>
            </div>
          </div>
        </div>
      );
    }

    if (currentRoute === '/admin') {
      return <Admin currentUser={authUser} onLogout={() => void handleLogout()} />;
    }

    return (
      <div className="page-wrap">
        {currentRoute === '/pos' && <POS />}
        {currentRoute === '/kds' && <KDS />}
      </div>
    );
  };

  return (
    <div className="app-root">
      <header className="topbar">
        <a
          className="brand"
          href="/menu"
          onClick={(e) => {
            e.preventDefault();
            navigate('/menu');
          }}
        >
          <span>G18 COFFEE</span>
        </a>

        <nav className="nav-tabs" aria-label="Khu vực làm việc">
          {AREAS.map((area) => {
            const locked = Boolean(area.requiredRole && authUser?.role !== area.requiredRole);
            return (
              <button
                key={area.path}
                type="button"
                className={`nav-tab${currentRoute === area.path ? ' active' : ''}`}
                onClick={() => navigate(area.path)}
              >
                {area.label}
                {locked && <span className="nav-tab-lock" aria-hidden="true">🔒</span>}
              </button>
            );
          })}
        </nav>

        <div className="topbar-right">
          {authUser ? (
            <>
              <span className="staff-pill">
                <span>{authUser.fullName}</span>
                <span className="staff-pill-role">{ROLE_LABELS[authUser.role]}</span>
              </span>
              <button
                type="button"
                className="topbar-auth-btn"
                onClick={() => void handleLogout()}
              >
                Đăng xuất
              </button>
            </>
          ) : (
            <button
              type="button"
              className="topbar-auth-btn"
              onClick={() => navigate('/login')}
            >
              Đăng nhập nhân viên
            </button>
          )}
        </div>
      </header>

      <main className="workspace">
        {logoutError && (
          <div className="notice-box error app-global-alert">
            <span>{logoutError}</span>
            <button type="button" className="btn" onClick={() => setLogoutError('')}>
              Đóng
            </button>
          </div>
        )}
        {renderMainContent()}
      </main>
    </div>
  );
}
