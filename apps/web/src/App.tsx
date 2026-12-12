import { useEffect, useState } from 'react';

import { Admin } from './areas/admin/Admin';
import { Login } from './areas/auth/Login';
import { Menu } from './areas/customer/Menu';
import { KDS } from './areas/kds/KDS';
import { POS } from './areas/pos/POS';
import { IconLogin } from './components/Icons';
import { useOrders } from './lib/demo';

type AreaPath = '/menu' | '/pos' | '/kds' | '/admin' | '/login';

interface AreaItem {
  path: Exclude<AreaPath, '/login'>;
  label: string;
}

const AREAS: AreaItem[] = [
  { path: '/menu', label: 'Thực đơn' },
  { path: '/pos', label: 'Phục vụ POS' },
  { path: '/kds', label: 'Pha chế KDS' },
  { path: '/admin', label: 'Quản lý' },
];

function normalizePath(pathname: string): AreaPath {
  const cleaned = pathname.replace(/\/$/, '') || '/menu';
  if (cleaned === '/login') return '/login';
  const match = AREAS.find((a) => a.path === cleaned);
  return match ? match.path : '/menu';
}

export function App() {
  const [currentPath, setCurrentPath] = useState<AreaPath>(() => normalizePath(window.location.pathname));
  const orders = useOrders();

  const posAttentionCount =
    orders.filter((o) => o.status === 'PENDING').length +
    orders.reduce((sum, o) => sum + o.lines.filter((l) => l.status === 'READY').length, 0);
  const kdsQueueCount = orders.reduce(
    (sum, o) => sum + o.lines.filter((l) => l.status === 'CONFIRMED' || l.status === 'PREPARING').length,
    0,
  );

  useEffect(() => {
    const onPopState = () => setCurrentPath(normalizePath(window.location.pathname));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = (path: AreaPath) => {
    window.history.pushState({}, '', path);
    setCurrentPath(path);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (currentPath === '/login') {
    return (
      <Login
        onSuccess={(target) => navigate(target)}
        onGoHome={() => navigate('/menu')}
      />
    );
  }

  return (
    <div className="app-root">
      <header className="topbar">
        <div className="topbar-inner">
          <div className="topbar-left">
            <a
              className="brand"
              href="/menu"
              aria-label="G18. CAFÉ — Trang thực đơn"
              onClick={(e) => {
                e.preventDefault();
                navigate('/menu');
              }}
            >
              <img
                src="/logos/logo_2.jpg"
                alt="G18. CAFÉ"
                className="brand-logo-circle"
              />
              <span className="brand-title">G18. CAFÉ</span>
            </a>

            <nav className="nav-tabs" aria-label="Khu vực làm việc">
              {AREAS.map((area) => {
                const badge =
                  area.path === '/pos' && posAttentionCount > 0
                    ? posAttentionCount
                    : area.path === '/kds' && kdsQueueCount > 0
                      ? kdsQueueCount
                      : null;
                return (
                  <button
                    key={area.path}
                    type="button"
                    className={`nav-tab${currentPath === area.path ? ' active' : ''}`}
                    aria-current={currentPath === area.path ? 'page' : undefined}
                    onClick={() => navigate(area.path)}
                  >
                    <span>{area.label}</span>
                    {badge !== null && <span className="nav-badge">{badge}</span>}
                  </button>
                );
              })}
            </nav>
          </div>

          <div className="topbar-right">
            <button
              type="button"
              className="topbar-login-btn"
              onClick={() => navigate('/login')}
            >
              <IconLogin size={15} /> Đăng nhập
            </button>
          </div>
        </div>
      </header>

      <main className="workspace">
        {currentPath === '/menu' && <Menu />}
        {currentPath === '/pos' && <POS />}
        {currentPath === '/kds' && <KDS />}
        {currentPath === '/admin' && <Admin />}
      </main>
    </div>
  );
}
