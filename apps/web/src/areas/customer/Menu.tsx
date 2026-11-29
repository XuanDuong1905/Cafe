import type { MenuItem, MenuResponse } from '@cafe/contracts';
import { useEffect, useState } from 'react';

const priceFormat = new Intl.NumberFormat('vi-VN', {
  style: 'currency',
  currency: 'VND',
});

type MenuState =
  | { status: 'loading' }
  | { status: 'failed' }
  | { status: 'loaded'; items: MenuItem[] };

export function Menu() {
  const [state, setState] = useState<MenuState>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/menu', { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) {
          throw new Error('Could not load the menu');
        }
        const menu: MenuResponse = await response.json();
        setState({ status: 'loaded', items: menu.items });
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setState({ status: 'failed' });
        }
      });

    return () => controller.abort();
  }, [attempt]);

  if (state.status === 'loading') {
    return <p role="status">Đang tải thực đơn…</p>;
  }

  if (state.status === 'failed') {
    return (
      <div>
        <p role="alert">Chưa tải được thực đơn.</p>
        <button
          className="mt-3 rounded-lg bg-amber-950 px-4 py-2 text-white"
          onClick={() => {
            setState({ status: 'loading' });
            setAttempt((previous) => previous + 1);
          }}
        >
          Thử lại
        </button>
      </div>
    );
  }

  if (state.items.length === 0) {
    return <p>Chưa có món đang phục vụ.</p>;
  }

  return (
    <ul className="divide-y divide-stone-200">
      {state.items.map((item) => (
        <li key={item.id} className="flex items-baseline justify-between gap-4 py-4">
          <span className="font-medium">{item.name}</span>
          <span className="whitespace-nowrap text-stone-600">{priceFormat.format(item.priceVnd)}</span>
        </li>
      ))}
    </ul>
  );
}
