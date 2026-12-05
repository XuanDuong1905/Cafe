import { useEffect, useState } from 'react';

import { Admin } from './areas/admin/Admin';
import { Menu } from './areas/customer/Menu';
import { KDS } from './areas/kds/KDS';
import { POS } from './areas/pos/POS';

type AreaPath = '/menu' | '/pos' | '/kds' | '/admin';

interface AreaItem {
  path: AreaPath;
  label: string;
}

const AREAS: AreaItem[] = [
  { path: '/menu', label: 'Khách hàng' },
  { path: '/pos', label: 'Phục vụ POS' },
  { path: '/kds', label: 'Pha chế KDS' },
  { path: '/admin', label: 'Quản lý' },
];

function normalizePath(pathname: string): AreaPath {
  const cleaned = pathname.replace(/\/$/, '') || '/menu';
  const match = AREAS.find((a) => a.path === cleaned);
  return match ? match.path : '/menu';
}

export function App() {
  const [currentPath, setCurrentPath] = useState<AreaPath>(() => normalizePath(window.location.pathname));

  useEffect(() => {
    const onPopState = () => setCurrentPath(normalizePath(window.location.pathname));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = (path: AreaPath) => {
    window.history.pushState({}, '', path);
    setCurrentPath(path);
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
          {AREAS.map((area) => (
            <button
              key={area.path}
              type="button"
              className={`nav-tab${currentPath === area.path ? ' active' : ''}`}
              onClick={() => navigate(area.path)}
            >
              {area.label}
            </button>
          ))}
        </nav>
      </header>

      <main className="workspace">
        {currentPath === '/admin' ? (
          <Admin />
        ) : (
          <div className="page-wrap">
            {currentPath === '/menu' && <Menu />}
            {currentPath === '/pos' && <POS />}
            {currentPath === '/kds' && <KDS />}
          </div>
        )}
      </main>
    </div>
  );
}
