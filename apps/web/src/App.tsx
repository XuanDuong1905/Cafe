import { useState } from 'react';
import { Menu } from './areas/customer/Menu';
import { POS } from './areas/pos/POS';
import { KDS } from './areas/kds/KDS';

const areas = [ { path: '/menu', title: 'Khách hàng', sub: 'CUSTOMER' }, { path: '/pos', title: 'Phục vụ POS', sub: 'SERVICE' }, { path: '/kds', title: 'Pha chế KDS', sub: 'KITCHEN' }, { path: '/admin', title: 'Quản lý', sub: 'ADMIN' } ];
export function App() {
  const [currentPath, setCurrentPath] = useState(window.location.pathname.replace(/\/$/, '') || '/menu');
  const current = areas.find(a => a.path === currentPath);
  const navigate = (path: string) => { window.history.pushState({}, '', path); setCurrentPath(path); };
  window.onpopstate = () => setCurrentPath(window.location.pathname.replace(/\/$/, '') || '/menu');
  return <main className="app-shell"><header className="app-header"><a className="brand" href="/menu" onClick={e => {e.preventDefault();navigate('/menu')}}><span className="brand-mark">dc.</span><span>dailycup<small>COFFEE MANAGEMENT</small></span></a><nav className="main-nav" aria-label="Khu vực">{areas.map(a => <a href={a.path} key={a.path} className={currentPath === a.path ? 'active' : ''} onClick={e => {e.preventDefault();navigate(a.path)}}><small>{a.sub}</small>{a.title}</a>)}</nav><div className="header-user"><span className="avatar">HT</span><span>Workspace<small>Demo environment</small></span></div></header>
    <div className="page-wrap">{currentPath === '/menu' ? <Menu/> : currentPath === '/pos' ? <POS/> : currentPath === '/kds' ? <KDS/> : <div className="coming-soon"><span className="eyebrow">ADMIN WORKSPACE</span><h1>Khu vực quản lý</h1><p>Phần quản trị thực đơn, bàn/QR, tài khoản và báo cáo thuộc mô-đun TV3.</p></div>}</div>
    <footer className="app-footer"><span>DAILYCUP © 2026</span><span>Giao diện TV4 · Dữ liệu minh họa</span><span>PA03 · COFFEE MANAGEMENT SYSTEM</span></footer></main>;
}
