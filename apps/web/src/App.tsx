import { Menu } from './areas/customer/Menu';

const areas = [
  { path: '/menu', title: 'Thực đơn' },
  { path: '/pos', title: 'Phục vụ' },
  { path: '/kds', title: 'Pha chế' },
  { path: '/admin', title: 'Quản lý' },
];

export function App() {
  const currentPath = window.location.pathname.replace(/\/$/, '') || '/menu';
  const area = areas.find(({ path }) => path === currentPath);

  return (
    <main className="min-h-screen bg-stone-100 px-5 py-10 text-stone-950">
      <div className="mx-auto max-w-3xl">
        <h1 className="mb-6 text-3xl font-semibold tracking-tight">Quản lý quán cà phê</h1>
        <nav aria-label="Khu vực" className="mb-8 flex flex-wrap gap-2">
          {areas.map(({ path, title }) => (
            <a
              key={path}
              href={path}
              aria-current={currentPath === path ? 'page' : undefined}
              className="rounded-lg border border-stone-300 px-4 py-2 aria-[current=page]:border-amber-950 aria-[current=page]:bg-amber-950 aria-[current=page]:text-white"
            >
              {title}
            </a>
          ))}
        </nav>
        <section className="rounded-2xl border border-stone-200 bg-white p-6">
          <h2 className="mb-4 text-xl font-semibold">{area?.title ?? 'Không tìm thấy trang'}</h2>
          {currentPath === '/menu' && <Menu />}
          {area && currentPath !== '/menu' && <p>Khu vực này đang được phát triển.</p>}
        </section>
      </div>
    </main>
  );
}
