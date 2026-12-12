import { useEffect, useMemo, useState } from 'react';
import type { MenuItem, MenuResponse } from '@cafe/contracts';
import {
  IconArrowRight,
  IconBag,
  IconCheck,
  IconMinus,
  IconPlus,
  IconSearch,
  IconX,
} from '../../components/Icons';
import { apiRequest, money, updateOrders, useOrders, type DemoLine, type Progress } from '../../lib/demo';

const fallback: MenuItem[] = [
  { id: 'm1', name: 'Cà phê sữa đá', priceVnd: 32000 },
  { id: 'm2', name: 'Bạc xỉu', priceVnd: 35000 },
  { id: 'm3', name: 'Americano', priceVnd: 30000 },
  { id: 'm4', name: 'Matcha latte', priceVnd: 45000 },
  { id: 'm5', name: 'Trà đào cam sả', priceVnd: 39000 },
  { id: 'm6', name: 'Trà vải', priceVnd: 36000 },
];

const DRINK_GROUPS = ['Cà phê', 'Trà', 'Đá xay & Matcha'] as const;
type CategoryFilter = 'Tất cả' | (typeof DRINK_GROUPS)[number];

interface CartEntry {
  uid: string;
  itemId: string;
  qty: number;
  note: string;
}

const AVAILABLE_TABLES = [
  { code: '01', label: 'Bàn 01', area: 'Tầng trệt' },
  { code: '02', label: 'Bàn 02', area: 'Tầng trệt' },
  { code: '03', label: 'Bàn 03', area: 'Tầng trệt' },
  { code: '04', label: 'Bàn 04', area: 'Tầng trệt' },
  { code: '05', label: 'Bàn 05', area: 'Ban công' },
  { code: '06', label: 'Bàn 06', area: 'Ban công' },
  { code: '07', label: 'Bàn 07', area: 'Ban công' },
  { code: '08', label: 'Bàn 08', area: 'Ban công' },
];

function getCategory(name: string): (typeof DRINK_GROUPS)[number] {
  if (/cà phê|bạc xỉu|americano/i.test(name)) return 'Cà phê';
  if (/trà/i.test(name)) return 'Trà';
  return 'Đá xay & Matcha';
}

function getDrinkSubtitle(cat: (typeof DRINK_GROUPS)[number]): string {
  if (cat === 'Trà') return 'Thanh mát · Hương trái cây tự nhiên';
  if (cat === 'Đá xay & Matcha') return 'Béo mịn · Trà xanh tuyển chọn';
  return 'Rang xay mỗi ngày · Đậm vị truyền thống';
}

function getLineStatusMeta(status: Progress, reason?: string): { label: string; tone: 'amber' | 'blue' | 'green' | 'muted' | 'red' } {
  switch (status) {
    case 'CONFIRMED':
      return { label: 'Chờ pha chế', tone: 'amber' };
    case 'PREPARING':
      return { label: 'Đang pha chế', tone: 'blue' };
    case 'READY':
      return { label: 'Đã pha xong', tone: 'green' };
    case 'SERVED':
      return { label: 'Đã giao', tone: 'muted' };
    case 'UNAVAILABLE':
      return { label: `Hết món: ${reason || 'Liên hệ nhân viên'}`, tone: 'red' };
    default:
      return { label: 'Đã hủy', tone: 'red' };
  }
}

export function Menu() {
  const orders = useOrders();
  const [items, setItems] = useState<MenuItem[]>(fallback);
  const [mode, setMode] = useState<'loading' | 'live' | 'demo'>('loading');
  const [subTab, setSubTab] = useState<'menu' | 'orders'>('menu');
  const [category, setCategory] = useState<CategoryFilter>('Tất cả');
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState<CartEntry[]>([]);
  const [notes, setNotes] = useState('');
  const [sent, setSent] = useState(false);
  const [table, setTable] = useState(() => {
    const param = new URLSearchParams(window.location.search).get('table')?.padStart(2, '0');
    return AVAILABLE_TABLES.some((t) => t.code === param) ? param! : '03';
  });

  useEffect(() => {
    const controller = new AbortController();
    fetch('/api/menu', { signal: controller.signal })
      .then(async (r) => {
        if (!r.ok) throw new Error();
        const data: MenuResponse = await r.json();
        setItems(data.items);
        setMode('live');
      })
      .catch(() => {
        if (!controller.signal.aborted) setMode('demo');
      });
    return () => controller.abort();
  }, []);

  const filtered = useMemo(
    () =>
      items.filter((item) => {
        const matchCat = category === 'Tất cả' || getCategory(item.name) === category;
        const matchSearch = !search.trim() || item.name.toLowerCase().includes(search.trim().toLowerCase());
        return matchCat && matchSearch;
      }),
    [items, category, search],
  );

  const grouped = useMemo(() => {
    return DRINK_GROUPS.map((group) => ({
      group,
      items: filtered.filter((item) => getCategory(item.name) === group),
    })).filter((g) => g.items.length > 0);
  }, [filtered]);

  const count = cart.reduce((sum, entry) => sum + entry.qty, 0);
  const total = cart.reduce((sum, entry) => {
    const item = items.find((x) => x.id === entry.itemId);
    return sum + (item ? item.priceVnd * entry.qty : 0);
  }, 0);

  const qtyOfItem = (itemId: string) =>
    cart.filter((e) => e.itemId === itemId).reduce((sum, e) => sum + e.qty, 0);

  const selectedTable = AVAILABLE_TABLES.find((t) => t.code === table) ?? AVAILABLE_TABLES[2];

  const add = (itemId: string, delta: number) => {
    setCart((old) => {
      if (delta > 0) {
        // Nếu đã có dòng cùng món CHƯA có ghi chú thì gộp vào; nếu dòng hiện có đã có ghi chú thì tự tách dòng mới
        const plainIndex = old.findIndex((e) => e.itemId === itemId && !e.note.trim());
        if (plainIndex >= 0) {
          return old.map((e, idx) => (idx === plainIndex ? { ...e, qty: e.qty + delta } : e));
        }
        return [...old, { uid: `${itemId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`, itemId, qty: delta, note: '' }];
      }
      // Giảm số lượng: ưu tiên giảm từ dòng cuối cùng của món đó
      const revIdx = [...old].reverse().findIndex((e) => e.itemId === itemId);
      if (revIdx < 0) return old;
      const targetIdx = old.length - 1 - revIdx;
      const target = old[targetIdx];
      if (!target) return old;
      if (target.qty + delta <= 0) return old.filter((_, idx) => idx !== targetIdx);
      return old.map((e, idx) => (idx === targetIdx ? { ...e, qty: e.qty + delta } : e));
    });
  };

  const updateEntryQty = (uid: string, delta: number) => {
    setCart((old) =>
      old
        .map((e) => (e.uid === uid ? { ...e, qty: e.qty + delta } : e))
        .filter((e) => e.qty > 0),
    );
  };

  const updateEntryNote = (uid: string, note: string) => {
    setCart((old) => old.map((e) => (e.uid === uid ? { ...e, note } : e)));
  };

  const splitEntry = (uid: string) => {
    setCart((old) => {
      const idx = old.findIndex((e) => e.uid === uid);
      if (idx < 0 || old[idx].qty < 2) return old;
      const target = old[idx];
      const next = [...old];
      next[idx] = { ...target, qty: target.qty - 1 };
      next.splice(idx + 1, 0, {
        uid: `${target.itemId}-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        itemId: target.itemId,
        qty: 1,
        note: '',
      });
      return next;
    });
  };

  const removeFromCart = (uid: string) => {
    setCart((old) => old.filter((e) => e.uid !== uid));
  };

  const clearCart = () => setCart([]);

  const submit = () => {
    if (!count) return;
    const requestId = `REQ-${Date.now().toString().slice(-6)}`;
    const lines: DemoLine[] = cart
      .filter((entry) => entry.qty > 0)
      .map((entry, index) => {
        const item = items.find((x) => x.id === entry.itemId)!;
        const combinedNote = [entry.note.trim(), notes.trim()].filter(Boolean).join(' · ');
        return {
          id: `${requestId}-${index}`,
          name: item.name,
          qty: entry.qty,
          price: item.priceVnd,
          note: combinedNote,
          status: 'CONFIRMED' as const,
          paidQty: 0,
        };
      });
    const tableLabel = `Bàn ${table.padStart(2, '0')}`;
    const openOrder = orders.find((order) => order.table === tableLabel && order.status === 'OPEN');
    if (openOrder) {
      updateOrders((all) =>
        all.map((order) => (order.id === openOrder.id ? { ...order, lines: [...order.lines, ...lines] } : order)),
      );
      void apiRequest(`/api/orders/${openOrder.id}/items`, {
        method: 'POST',
        body: JSON.stringify({ lines, requestId }),
      }).catch(() => undefined);
    } else {
      updateOrders((all) => [
        { id: requestId, table: tableLabel, createdAt: Date.now(), status: 'PENDING', lines },
        ...all,
      ]);
      void apiRequest('/api/orders', {
        method: 'POST',
        body: JSON.stringify({ table, lines, requestId }),
      }).catch(() => undefined);
    }
    const request = {
      table,
      items: cart.map((entry) => ({ itemId: entry.itemId, quantity: entry.qty, note: entry.note })),
      note: notes,
      requestId,
    };
    sessionStorage.setItem('cafe:last-request', JSON.stringify(request));
    setSent(true);
    setCart([]);
    setNotes('');
  };

  const myOrders = orders.filter((order) => order.table === `Bàn ${table.padStart(2, '0')}`);

  const cancelPending = (id: string) => {
    void apiRequest(`/api/orders/${id}/cancel`, { method: 'POST' }).catch(() => undefined);
    updateOrders((all) =>
      all.map((order) =>
        order.id === id
          ? { ...order, status: 'CANCELLED', lines: order.lines.map((line) => ({ ...line, status: 'CANCELLED' })) }
          : order,
      ),
    );
  };

  const cancelLine = (orderId: string, lineId: string) => {
    void apiRequest(`/api/orders/${orderId}/items/${lineId}`, {
      method: 'PATCH',
      body: JSON.stringify({ status: 'CANCELLED' }),
    }).catch(() => undefined);
    updateOrders((all) =>
      all.map((order) =>
        order.id !== orderId
          ? order
          : {
              ...order,
              lines: order.lines.map((line) => (line.id === lineId ? { ...line, status: 'CANCELLED' } : line)),
            },
      ),
    );
  };

  const changeQty = (orderId: string, lineId: string, delta: number) => {
    const line = orders.find((o) => o.id === orderId)?.lines.find((l) => l.id === lineId);
    if (!line || line.status !== 'CONFIRMED' || line.qty + delta < 1) return;
    void apiRequest(`/api/orders/${orderId}/items/${lineId}`, {
      method: 'PATCH',
      body: JSON.stringify({ quantity: line.qty + delta }),
    }).catch(() => undefined);
    updateOrders((all) =>
      all.map((order) =>
        order.id !== orderId
          ? order
          : {
              ...order,
              lines: order.lines.map((l) => (l.id === lineId ? { ...l, qty: l.qty + delta } : l)),
            },
      ),
    );
  };

  const changeNote = (orderId: string, lineId: string, note: string) => {
    void apiRequest(`/api/orders/${orderId}/items/${lineId}`, {
      method: 'PATCH',
      body: JSON.stringify({ note }),
    }).catch(() => undefined);
    updateOrders((all) =>
      all.map((order) =>
        order.id !== orderId
          ? order
          : {
              ...order,
              lines: order.lines.map((line) => (line.id === lineId ? { ...line, note } : line)),
            },
      ),
    );
  };

  const renderDrink = (item: MenuItem, index: number, variant: 'row' | 'tile') => {
    const qty = qtyOfItem(item.id);
    const cat = getCategory(item.name);
    const initials = item.name
      .split(' ')
      .map((w) => w[0])
      .slice(0, 2)
      .join('')
      .toUpperCase();

    return (
      <article className={variant === 'row' ? 'sb-drink-row' : 'sb-drink-tile'} key={item.id}>
        <div
          className={`sb-drink-circle art-${index % 6}${qty > 0 ? ' in-cart' : ''}`}
          role="button"
          tabIndex={0}
          aria-label={`Thêm ${item.name}`}
          onClick={() => add(item.id, 1)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              add(item.id, 1);
            }
          }}
        >
          <span className="sb-drink-code">{initials}</span>
        </div>

        <div className="sb-drink-info">
          <h3>{item.name}</h3>
          <p>{getDrinkSubtitle(cat)}</p>
          <div className="sb-drink-bottom">
            <strong className="sb-drink-price">{money(item.priceVnd)}</strong>
            {qty > 0 ? (
              <div className="quantity">
                <button type="button" onClick={() => add(item.id, -1)} aria-label={`Giảm ${item.name}`}>
                  <IconMinus size={14} />
                </button>
                <b>{qty}</b>
                <button type="button" onClick={() => add(item.id, 1)} aria-label={`Tăng ${item.name}`}>
                  <IconPlus size={14} />
                </button>
              </div>
            ) : (
              <button type="button" className="sb-add-pill" onClick={() => add(item.id, 1)}>
                <IconPlus size={13} /> Thêm
              </button>
            )}
          </div>
        </div>
      </article>
    );
  };

  return (
    <div className="sb-page">
      {/* Sticky Sub-Nav Bar (Starbucks Pattern) */}
      <div className="sb-subnav">
        <div className="sb-subnav-inner">
          <div className="sb-subnav-links" role="tablist" aria-label="Điều hướng thực đơn">
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'menu'}
              className={`sb-subnav-tab${subTab === 'menu' ? ' active' : ''}`}
              onClick={() => setSubTab('menu')}
            >
              Thực đơn
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={subTab === 'orders'}
              className={`sb-subnav-tab${subTab === 'orders' ? ' active' : ''}`}
              onClick={() => setSubTab('orders')}
            >
              Đơn của bàn {table.padStart(2, '0')}
              {myOrders.length > 0 && <span className="nav-badge">{myOrders.length}</span>}
            </button>
          </div>

          <div className="sb-subnav-right">
            <div className="search-box">
              <IconSearch size={15} />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  if (subTab !== 'menu') setSubTab('menu');
                }}
                placeholder="Tìm món uống…"
                aria-label="Tìm món uống"
              />
            </div>
            <span className="connection-pill">
              <span className={`live-dot${mode === 'demo' ? ' demo' : ''}`} />
              {mode === 'live' ? 'Trực tuyến' : mode === 'demo' ? 'Chế độ xem thử' : 'Đang tải…'}
            </span>
          </div>
        </div>
      </div>

      {/* Two-Column (or Three-Column with Side Cart) Starbucks Menu Body */}
      <div className={`sb-layout${count > 0 ? ' with-cart' : ''}`}>
        <aside className="sb-sidebar" aria-label="Danh mục đồ uống">
          <div className="sb-sidebar-group">
            <h3>Đồ uống</h3>
            <ul className="sb-sidebar-list">
              {(['Tất cả', ...DRINK_GROUPS] as CategoryFilter[]).map((cat) => {
                const catCount =
                  cat === 'Tất cả' ? items.length : items.filter((item) => getCategory(item.name) === cat).length;
                return (
                  <li key={cat}>
                    <button
                      type="button"
                      className={`sb-sidebar-btn${subTab === 'menu' && category === cat ? ' active' : ''}`}
                      onClick={() => {
                        setCategory(cat);
                        setSubTab('menu');
                      }}
                    >
                      <span>{cat}</span>
                      <span className="tabular">{catCount}</span>
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className="sb-sidebar-group">
            <h3>Tại bàn</h3>
            <ul className="sb-sidebar-list">
              <li>
                <button
                  type="button"
                  className={`sb-sidebar-btn${subTab === 'orders' ? ' active' : ''}`}
                  onClick={() => setSubTab('orders')}
                >
                  <span>Đơn đang theo dõi</span>
                  <span className="tabular">{myOrders.length}</span>
                </button>
              </li>
            </ul>
          </div>
        </aside>

        <div className="sb-main">
          {sent && (
            <div className="notice" role="status">
              <div className="notice-content">
                <IconCheck size={17} />
                <div>
                  <strong>Đã gửi yêu cầu đến quầy.</strong>{' '}
                  <span>Bạn có thể theo dõi tiến độ pha chế ngay trong mục Đơn của bàn.</span>
                </div>
              </div>
              <button type="button" className="notice-close" onClick={() => setSent(false)} aria-label="Đóng thông báo">
                <IconX size={15} />
              </button>
            </div>
          )}

          {subTab === 'orders' ? (
            <section>
              <div className="sb-breadcrumb">
                <button type="button" onClick={() => setSubTab('menu')}>
                  Thực đơn
                </button>
                <span>/</span>
                <span>Đơn của bàn {table.padStart(2, '0')}</span>
              </div>
              <h1 className="sb-page-title">Đơn hàng của bàn {table.padStart(2, '0')}</h1>

              {myOrders.length === 0 ? (
                <div className="empty-state">Bàn {table.padStart(2, '0')} hiện chưa có đơn nào. Hãy chọn món ở Thực đơn nhé!</div>
              ) : (
                <div className="customer-orders">
                  {myOrders.map((order) => (
                    <article className="customer-order-card" key={order.id}>
                      <div className="customer-order-title">
                        <strong>{order.id}</strong>
                        <span className="order-status-inline">
                          <span
                            className={`pos-dot ${
                              order.status === 'PENDING'
                                ? 'amber'
                                : order.status === 'CANCELLED'
                                  ? 'red'
                                  : order.status === 'PAID'
                                    ? 'green'
                                    : 'blue'
                            }`}
                          />
                          {order.status === 'PENDING'
                            ? 'Chờ nhân viên duyệt'
                            : order.status === 'CANCELLED'
                              ? 'Đã hủy'
                              : order.status === 'PAID'
                                ? 'Đã thanh toán'
                                : 'Đang phục vụ'}
                        </span>
                      </div>

                      {order.lines.map((line) => {
                        const statusMeta = getLineStatusMeta(line.status, line.reason);
                        return (
                          <div className="customer-order-line" key={line.id}>
                            <div className="customer-order-line-main">
                              <div className="customer-order-line-top">
                                <b>
                                  {line.name} × {line.qty}
                                </b>
                                {order.status === 'OPEN' && line.status === 'CONFIRMED' && (
                                  <span className="quantity mini-quantity">
                                    <button
                                      type="button"
                                      onClick={() => changeQty(order.id, line.id, -1)}
                                      aria-label="Giảm số lượng"
                                    >
                                      <IconMinus size={12} />
                                    </button>
                                    <button
                                      type="button"
                                      onClick={() => changeQty(order.id, line.id, 1)}
                                      aria-label="Tăng số lượng"
                                    >
                                      <IconPlus size={12} />
                                    </button>
                                  </span>
                                )}
                              </div>
                              {order.status === 'OPEN' && line.status === 'CONFIRMED' ? (
                                <input
                                  className="line-note-edit"
                                  defaultValue={line.note}
                                  placeholder="Thêm ghi chú (ít đá, ít ngọt…)"
                                  onBlur={(e) => {
                                    if (e.target.value !== line.note) changeNote(order.id, line.id, e.target.value);
                                  }}
                                />
                              ) : (
                                line.note && <small className="muted-inline">Ghi chú: {line.note}</small>
                              )}
                            </div>
                            <div className="customer-order-line-right">
                              <span className="order-status-inline">
                                <span className={`pos-dot ${statusMeta.tone}`} />
                                {statusMeta.label}
                              </span>
                              {(order.status === 'PENDING' || (order.status === 'OPEN' && line.status === 'CONFIRMED')) && (
                                <button
                                  type="button"
                                  className="kds-danger-link"
                                  onClick={() =>
                                    order.status === 'PENDING' ? cancelPending(order.id) : cancelLine(order.id, line.id)
                                  }
                                >
                                  Hủy món
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })}
                    </article>
                  ))}
                </div>
              )}
            </section>
          ) : (
            <>
              {category !== 'Tất cả' && (
                <div className="sb-breadcrumb">
                  <button type="button" onClick={() => setCategory('Tất cả')}>
                    Thực đơn
                  </button>
                  <span>/</span>
                  <span>{category}</span>
                </div>
              )}

              <h1 className="sb-page-title">{category === 'Tất cả' ? 'Thực đơn' : category}</h1>

              {filtered.length === 0 ? (
                <div className="empty-state">Không tìm thấy món phù hợp với "{search}".</div>
              ) : category === 'Tất cả' ? (
                grouped.map(({ group, items: groupItems }) => (
                  <section className="sb-section" key={group}>
                    <div className="sb-section-head">
                      <h2>{group}</h2>
                      <span className="tabular">{groupItems.length} món</span>
                    </div>
                    <div className="sb-menu-grid">
                      {groupItems.map((item) => {
                        const globalIdx = items.findIndex((x) => x.id === item.id);
                        return renderDrink(item, globalIdx < 0 ? 0 : globalIdx, 'row');
                      })}
                    </div>
                  </section>
                ))
              ) : (
                <section className="sb-section">
                  <div className="sb-section-head">
                    <h2>{category}</h2>
                    <span className="tabular">{filtered.length} món</span>
                  </div>
                  <div className="sb-category-grid">
                    {filtered.map((item) => {
                      const globalIdx = items.findIndex((x) => x.id === item.id);
                      return renderDrink(item, globalIdx < 0 ? 0 : globalIdx, 'tile');
                    })}
                  </div>
                </section>
              )}
            </>
          )}
        </div>

        {count > 0 && (
          <aside className="sb-cart-panel" aria-label="Danh sách món đã chọn">
            <div className="sb-cart-head">
              <div>
                <h3>Món đã chọn</h3>
                <span className="sb-cart-table-meta">
                  {selectedTable.label} · {selectedTable.area}
                </span>
              </div>
              <button type="button" className="text-button" onClick={clearCart}>
                Xóa hết
              </button>
            </div>

            <div className="sb-cart-list">
              {cart.map((entry) => {
                const item = items.find((x) => x.id === entry.itemId);
                if (!item) return null;
                return (
                  <div className="sb-cart-item" key={entry.uid}>
                    <div className="sb-cart-item-top">
                      <strong>{item.name}</strong>
                      <button
                        type="button"
                        className="sb-cart-remove"
                        onClick={() => removeFromCart(entry.uid)}
                        aria-label={`Xóa ${item.name}`}
                      >
                        <IconX size={14} />
                      </button>
                    </div>
                    <div className="sb-cart-item-bottom">
                      <div className="sb-cart-qty-group">
                        <div className="quantity mini-quantity">
                          <button
                            type="button"
                            onClick={() => updateEntryQty(entry.uid, -1)}
                            aria-label={`Giảm ${item.name}`}
                          >
                            <IconMinus size={12} />
                          </button>
                          <b>{entry.qty}</b>
                          <button
                            type="button"
                            onClick={() => updateEntryQty(entry.uid, 1)}
                            aria-label={`Tăng ${item.name}`}
                          >
                            <IconPlus size={12} />
                          </button>
                        </div>
                        {entry.qty > 1 && (
                          <button
                            type="button"
                            className="sb-split-btn"
                            onClick={() => splitEntry(entry.uid)}
                          >
                            Tách ly
                          </button>
                        )}
                      </div>
                      <span className="sb-cart-subtotal">{money(item.priceVnd * entry.qty)}</span>
                    </div>
                    <input
                      type="text"
                      className="sb-cart-note-input"
                      value={entry.note}
                      onChange={(e) => updateEntryNote(entry.uid, e.target.value)}
                      placeholder="Ghi chú cho ly này (ít đá, ít ngọt…)"
                      aria-label={`Ghi chú cho ${item.name}`}
                    />
                  </div>
                );
              })}
            </div>

            <div className="sb-cart-foot">
              <div className="sb-cart-total-row">
                <span>Tổng ({count} món)</span>
                <strong>{money(total)}</strong>
              </div>
            </div>
          </aside>
        )}
      </div>

      {/* Full-Bleed Fixed Deep Navy Bottom Order Bar (Starbucks #1E3932 Counterpart) */}
      <div className="sb-bottom-bar" role="region" aria-label="Chọn bàn và gửi yêu cầu đặt món">
        <div className="sb-bottom-inner">
          <div className="sb-bottom-inputs">
            <label className="sb-store-field sb-table-picker">
              <span>Chọn bàn đang ngồi</span>
              <select
                value={table}
                onChange={(e) => setTable(e.target.value)}
                aria-label="Chọn bàn"
                className="sb-table-select"
              >
                {AVAILABLE_TABLES.map((t) => (
                  <option key={t.code} value={t.code}>
                    {t.label} — {t.area}
                  </option>
                ))}
              </select>
            </label>
            <label className="sb-store-field note">
              <span>Ghi chú cho quầy pha chế</span>
              <input
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ví dụ: ít đá, ít ngọt, tách đường…"
              />
            </label>
          </div>

          <div className="sb-bottom-actions">
            <div className="sb-bag-summary">
              <span>
                <IconBag size={13} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 5 }} />
                {count} món
              </span>
              <strong>{money(total)}</strong>
            </div>
            <button type="button" className="sb-submit-btn" disabled={!count || !table} onClick={submit}>
              Gửi yêu cầu <IconArrowRight size={16} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
