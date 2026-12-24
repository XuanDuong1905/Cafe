import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ApproveOrderResponse,
  CreateOrderResponse,
  MenuItem,
  MenuResponse,
  PendingOrderRequestDto,
  TableAccessResponse,
  PublicTableDto,
} from '@cafe/contracts';
import { ApiFailure, apiRequest, errorMessage, money } from '../../lib/api';
import { formatItemStatus, formatOrderCode } from '../../lib/format';
import { useRealtime } from '../../lib/socket';
import {
  IconSearch,
  IconPlus,
  IconMinus,
  IconArrowRight,
  IconBag,
} from '../../components/Icons';
import { useAction } from '../../lib/hooks';

interface Credentials {
  sessionToken?: string;
  sessionId?: string;
  pendingToken?: string;
  pendingRequestId?: string;
}

interface CartEntry {
  id: number;
  itemId: string;
  quantity: number;
  note: string;
}

interface StoredCart {
  entries: CartEntry[];
  note: string;
}

interface CustomerNotice {
  text: string;
  tone: 'success' | 'amber' | 'error';
}

const cartStorageKey = (qr: string) => `cafe:cart:${qr || 'draft'}`;

function readCart(qr: string): StoredCart {
  const parse = (raw: string | null): StoredCart | null => {
    if (!raw) return null;
    try {
      const parsed = JSON.parse(raw) as Partial<StoredCart>;
      if (!Array.isArray(parsed.entries)) return null;
      const entries = parsed.entries.filter(
        (entry): entry is CartEntry =>
          Boolean(entry) &&
          typeof entry.id === 'number' &&
          typeof entry.itemId === 'string' &&
          typeof entry.quantity === 'number' &&
          entry.quantity > 0 &&
          typeof entry.note === 'string',
      );
      return {
        entries,
        note: typeof parsed.note === 'string' ? parsed.note : '',
      };
    } catch {
      return null;
    }
  };
  const direct = parse(sessionStorage.getItem(cartStorageKey(qr)));
  if (direct && (direct.entries.length > 0 || direct.note)) return direct;
  if (qr) {
    const draft = parse(sessionStorage.getItem(cartStorageKey('')));
    if (draft && (draft.entries.length > 0 || draft.note)) {
      sessionStorage.setItem(cartStorageKey(qr), JSON.stringify(draft));
      sessionStorage.removeItem(cartStorageKey(''));
      return draft;
    }
  }
  return { entries: [], note: '' };
}

function writeCart(qr: string, cart: StoredCart) {
  if (!cart.entries.length && !cart.note.trim()) {
    sessionStorage.removeItem(cartStorageKey(qr));
    return;
  }
  sessionStorage.setItem(cartStorageKey(qr), JSON.stringify(cart));
}

function readCredentials(qr: string): Credentials {
  if (!qr) return {};
  try {
    return JSON.parse(
      localStorage.getItem(`cafe:table:${qr}`) || '{}',
    ) as Credentials;
  } catch {
    return {};
  }
}

function drinkArtIndex(name: string, fallbackIndex: number): number {
  const n = name.toLocaleLowerCase('vi');
  if (n.includes('matcha') || n.includes('trà xanh')) return 3;
  if (n.includes('đào') || n.includes('chanh') || n.includes('cam')) return 4;
  if (n.includes('vải') || n.includes('dâu') || n.includes('hồng')) return 5;
  if (n.includes('chocolate') || n.includes('cacao') || n.includes('đen'))
    return 2;
  if (n.includes('bạc xỉu') || n.includes('latte') || n.includes('sữa'))
    return 1;
  if (n.includes('cà phê') || n.includes('muối')) return 0;
  return fallbackIndex % 6;
}

function drinkMonogram(name: string): string {
  return name
    .trim()
    .split(/\s+/)
    .map((word) => Array.from(word)[0] || '')
    .filter(Boolean)
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

export function Menu({
  search: locationSearch = window.location.search,
  onNavigate,
}: {
  search?: string;
  onNavigate?: (next: string) => void;
} = {}) {
  const qr = new URLSearchParams(locationSearch).get('qr')?.trim() || '';
  const [credentials, setCredentials] = useState<Credentials>(() =>
    readCredentials(qr),
  );
  const [items, setItems] = useState<MenuItem[]>([]);
  const [tables, setTables] = useState<PublicTableDto[]>([]);
  const [tablesError, setTablesError] = useState('');
  useEffect(() => {
    void apiRequest<{ items: PublicTableDto[] }>('/api/tables', {
      customer: true,
    })
      .then((result) => {
        setTables(result.items);
        setTablesError('');
      })
      .catch((err) => setTablesError(errorMessage(err)));
  }, []);
  const [access, setAccess] = useState<TableAccessResponse | null>(null);
  const [pending, setPending] = useState<PendingOrderRequestDto | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState<CustomerNotice | null>(null);
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('Tất cả');
  const [search, setSearch] = useState('');
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});
  const initialCart = useRef<StoredCart | null>(null);
  if (!initialCart.current) initialCart.current = readCart(qr);
  const [entries, setEntries] = useState<CartEntry[]>(
    () => initialCart.current!.entries,
  );
  const nextEntryId = useRef(
    initialCart.current.entries.reduce((max, entry) => Math.max(max, entry.id), 0),
  );
  const [note, setNote] = useState(() => initialCart.current!.note);
  const [draftNotes, setDraftNotes] = useState<Record<string, string>>({});
  const [cartInView, setCartInView] = useState(false);
  const cartRef = useRef<HTMLElement>(null);
  const generation = useRef(0);
  const previousQr = useRef(qr);

  useEffect(() => {
    const el = cartRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      (list) => setCartInView(Boolean(list[0]?.isIntersecting)),
      { threshold: 0.05 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [items.length]);

  useEffect(() => {
    if (previousQr.current === qr) return;
    previousQr.current = qr;
    setCredentials(readCredentials(qr));
    const loaded = readCart(qr);
    nextEntryId.current = loaded.entries.reduce(
      (max, entry) => Math.max(max, entry.id),
      nextEntryId.current,
    );
    setEntries(loaded.entries);
    setNote(loaded.note);
    setAccess(null);
    setPending(null);
    setError('');
    setNotice(null);
    setDraftNotes({});
  }, [qr]);

  useEffect(() => {
    writeCart(qr, { entries, note });
  }, [qr, entries, note]);

  const save = useCallback(
    (next: Credentials) => {
      if (qr) localStorage.setItem(`cafe:table:${qr}`, JSON.stringify(next));
      setCredentials(next);
    },
    [qr],
  );

  const reload = useCallback(async () => {
    const currentGeneration = ++generation.current;
    if (!qr) {
      try {
        const menu = await apiRequest<MenuResponse>('/api/menu', {
          customer: true,
        });
        if (currentGeneration !== generation.current) return;
        setItems(menu.items);
        setAccess(null);
        setPending(null);
        setError('');
      } catch (err) {
        if (currentGeneration === generation.current)
          setError(errorMessage(err));
      }
      return;
    }
    try {
      let current = readCredentials(qr);
      if (current.pendingRequestId && current.pendingToken) {
        try {
          const result = await apiRequest<
            | ({ mode: 'APPROVED' } & ApproveOrderResponse)
            | { mode: 'PENDING'; request: PendingOrderRequestDto }
          >(`/api/order-requests/${current.pendingRequestId}`, {
            customer: true,
            pendingToken: current.pendingToken,
          });
          if (currentGeneration !== generation.current) return;
          if (result.mode === 'APPROVED') {
            current = {
              sessionId: result.session.id,
              sessionToken: result.sessionToken,
            };
            save(current);
            setPending(null);
            setNotice({
              text: 'Nhân viên đã duyệt yêu cầu. Bạn có thể theo dõi và gọi thêm món.',
              tone: 'success',
            });
          } else setPending(result.request);
        } catch (err) {
          if (currentGeneration !== generation.current) return;
          if (err instanceof ApiFailure && err.status === 410) {
            current = {};
            save(current);
            setPending(null);
            setNotice({ text: errorMessage(err), tone: 'amber' });
          } else throw err;
        }
      }
      const [menuResult, tableResult] = await Promise.allSettled([
        apiRequest<MenuResponse>('/api/menu', { customer: true }),
        apiRequest<TableAccessResponse>(
          `/api/tables/${encodeURIComponent(qr)}/access`,
          { customer: true, sessionToken: current.sessionToken },
        ),
      ]);
      if (currentGeneration !== generation.current) return;
      if (menuResult.status === 'fulfilled') {
        setItems(menuResult.value.items);
      }
      if (tableResult.status === 'fulfilled') {
        const table = tableResult.value;
        if (current.sessionToken && !table.hasSessionAccess) {
          save({});
          setNotice({
            text: 'Lượt phục vụ đã kết thúc. Quét lại QR để bắt đầu lượt mới.',
            tone: 'amber',
          });
        }
        setAccess(table);
        setError(
          menuResult.status === 'rejected'
            ? errorMessage(menuResult.reason)
            : '',
        );
      } else {
        setAccess(null);
        setError(errorMessage(tableResult.reason));
      }
    } catch (err) {
      if (currentGeneration === generation.current)
        setError(errorMessage(err));
    }
  }, [qr, save]);

  useEffect(() => {
    setLoading(true);
    void reload().finally(() => setLoading(false));
  }, [reload]);

  useEffect(() => {
    if (!pending?.expiresAt) return;
    const delay = Date.parse(pending.expiresAt) - Date.now() + 500;
    const timer = window.setTimeout(() => {
      void reload();
    }, Math.max(250, delay));
    return () => clearTimeout(timer);
  }, [pending?.expiresAt, reload]);

  const live = useRealtime(
    credentials.pendingRequestId
      ? {
          room: 'pending',
          pendingRequestId: credentials.pendingRequestId,
          pendingToken: credentials.pendingToken,
        }
      : credentials.sessionId
        ? {
            room: 'session',
            sessionId: credentials.sessionId,
            sessionToken: credentials.sessionToken,
          }
        : null,
    () => {
      void reload();
    },
  );

  const action = useAction(reload);
  const categories = [
    'Tất cả',
    ...new Set(items.map((item) => item.category?.name || 'Khác')),
  ];
  const cart = entries.reduce<Record<string, number>>((result, entry) => {
    result[entry.itemId] = (result[entry.itemId] || 0) + entry.quantity;
    return result;
  }, {});
  const count = entries.reduce((sum, entry) => sum + entry.quantity, 0);
  const total = items.reduce(
    (sum, item) => sum + item.priceVnd * (cart[item.id] || 0),
    0,
  );
  const waitingForPayment = access?.order?.status === 'PAYMENT_PENDING';
  const cartLocked = action.busy || pending !== null || waitingForPayment;
  const add = (id: string, delta: number) => {
    if (cartLocked) return;
    const newId = ++nextEntryId.current;
    setEntries((old) => {
      const quantity = old
        .filter((entry) => entry.itemId === id)
        .reduce((sum, entry) => sum + entry.quantity, 0);
      if (delta > 0 && quantity >= 100) return old;
      if (delta > 0) {
        const plain = old.find(
          (entry) => entry.itemId === id && !entry.note.trim(),
        );
        if (plain) {
          return old.map((entry) =>
            entry.id === plain.id
              ? { ...entry, quantity: entry.quantity + delta }
              : entry,
          );
        }
        return [...old, { id: newId, itemId: id, quantity: 1, note: '' }];
      }
      const candidates = old.filter((entry) => entry.itemId === id);
      const target = candidates[candidates.length - 1];
      if (!target) return old;
      return old
        .map((entry) =>
          entry.id === target.id
            ? { ...entry, quantity: entry.quantity + delta }
            : entry,
        )
        .filter((entry) => entry.quantity > 0);
    });
  };

  const updateEntry = (id: number, delta: number) => {
    if (cartLocked) return;
    setEntries((old) =>
      old
        .map((entry) => {
          if (entry.id !== id) return entry;
          const quantity = old
            .filter((other) => other.itemId === entry.itemId)
            .reduce((sum, other) => sum + other.quantity, 0);
          return delta > 0 && quantity >= 100
            ? entry
            : { ...entry, quantity: entry.quantity + delta };
        })
        .filter((entry) => entry.quantity > 0),
    );
  };

  const splitEntry = (id: number) => {
    if (cartLocked) return;
    const newId = ++nextEntryId.current;
    setEntries((old) => {
      const entry = old.find((entry) => entry.id === id);
      if (!entry || entry.quantity < 2) return old;
      return [
        ...old.map((other) =>
          other.id === id ? { ...other, quantity: other.quantity - 1 } : other,
        ),
        { ...entry, id: newId, quantity: 1, note: '' },
      ];
    });
  };

  const submit = () =>
    action.run(async () => {
      if (
        entries.some(
          (entry) =>
            !items.some(
              (item) =>
                item.id === entry.itemId &&
                item.available !== false &&
                item.status !== 'TAM_HET',
            ),
        )
      ) {
        throw new Error(
          'Một món trong giỏ không còn bán. Vui lòng bỏ món đó và chọn món khác.',
        );
      }
      const result = await apiRequest<CreateOrderResponse>('/api/orders', {
        customer: true,
        sessionToken: credentials.sessionToken,
        method: 'POST',
        body: JSON.stringify({
          qrCode: qr,
          items: entries.map((entry) => ({
            menuItemId: entry.itemId,
            quantity: entry.quantity,
            expectedPriceVnd: items.find((item) => item.id === entry.itemId)!
              .priceVnd,
            note: [entry.note.trim(), note.trim()].filter(Boolean).join(' · '),
          })),
        }),
      });
      if (result.mode === 'PENDING') {
        save({
          pendingRequestId: result.request.id,
          pendingToken: result.pendingToken,
        });
        setPending(result.request);
      }
      setEntries([]);
      setNote('');
      writeCart(qr, { entries: [], note: '' });
    }, 'Yêu cầu đã được máy chủ ghi nhận.');

  const order = access?.order;
  const update = (id: string, body: object) =>
    action.run(() =>
      apiRequest(`/api/orders/${order!.id}/items/${id}`, {
        customer: true,
        sessionToken: credentials.sessionToken,
        method: 'PATCH',
        body: JSON.stringify(body),
      }),
    );

  const filteredItems = items.filter(
    (item) =>
      (category === 'Tất cả' ||
        (item.category?.name || 'Khác') === category) &&
      item.name
        .toLocaleLowerCase('vi')
        .includes(search.toLocaleLowerCase('vi')),
  );

  return (
    <div className="customer-shell live-customer">
      <header className="customer-hero">
        <div className="customer-hero-copy">
          <h1>Hôm nay bạn uống gì?</h1>
          <p>Chọn món, thêm ghi chú cho từng ly và gửi tới quầy.</p>
        </div>
        <label className="table-choice">
          Chọn bàn
          <select
            aria-label="Chọn bàn"
            value={qr}
            disabled={action.busy || pending !== null}
            onChange={(event) => {
              const nextQr = event.target.value.trim();
              if (nextQr && (entries.length > 0 || note.trim())) {
                writeCart(nextQr, { entries, note });
                if (!qr) sessionStorage.removeItem(cartStorageKey(''));
              }
              const nextUrl = nextQr
                ? `/menu?qr=${encodeURIComponent(nextQr)}`
                : '/menu';
              if (onNavigate) onNavigate(nextUrl);
              else window.location.assign(nextUrl);
            }}
          >
            <option value="">Chọn bàn đang ngồi</option>
            {tables.map((table) => (
              <option key={table.id} value={table.qrCode}>
                {table.name} — {table.area}
              </option>
            ))}
          </select>
        </label>
      </header>

      <div className="customer-notices">
        {!qr && (
          <p className="notice info">
            Quét mã QR tại bàn để gửi yêu cầu đặt món. Bạn có thể xem thực đơn
            trước hoặc chọn bàn ở góc trên.
          </p>
        )}
        {tablesError && !tables.length && (
          <p className="notice amber" role="status">
            Không tải được danh sách bàn: {tablesError}
          </p>
        )}
        {loading && (
          <p className="notice" role="status">
            Đang tải thực đơn…
          </p>
        )}
        {!loading && !error && !items.length && (
          <p className="notice">Thực đơn hiện chưa có món đang bán.</p>
        )}
        {(error || action.error) && (
          <div role="alert" className="notice error">
            <span>{error || action.error}</span>
            <button
              type="button"
              className="btn sm"
              onClick={() => void reload()}
            >
              Tải lại
            </button>
          </div>
        )}
        {notice && (
          <p role="status" className={`notice ${notice.tone}`}>
            {notice.text}
          </p>
        )}
        {!notice && action.message && (
          <p role="status" className="notice success">
            {action.message}
          </p>
        )}
        {live && (
          <p className="connection-label" role="status">
            <span
              className={`status-dot ${live === 'Đã kết nối trực tiếp' ? 'green' : 'amber'}`}
              aria-hidden="true"
            />
            {live}
          </p>
        )}
        {access?.hasOpenSession && !access.hasSessionAccess && !pending && (
          <p className="notice amber">
            Bàn đang có lượt phục vụ. Yêu cầu mới của bạn cần nhân viên duyệt
            trước khi tham gia lượt.
          </p>
        )}
      </div>

      {pending && (
        <section className="order-status-card pending-card">
          <div className="order-status-head">
            <div>
              <h2>Đang chờ nhân viên duyệt</h2>
              <p className="order-status-meta">
                <span className="mono-code" title={pending.id}>
                  {formatOrderCode(pending.id)}
                </span>{' '}
                · Hết hạn lúc{' '}
                {new Date(pending.expiresAt).toLocaleTimeString('vi-VN')}
              </p>
            </div>
            <button
              type="button"
              className="btn danger sm"
              disabled={action.busy}
              onClick={() =>
                void action.run(async () => {
                  await apiRequest(`/api/orders/${pending.id}/cancel`, {
                    customer: true,
                    pendingToken: credentials.pendingToken,
                    method: 'POST',
                    body: '{}',
                  });
                  save({});
                  setPending(null);
                }, 'Đã hủy yêu cầu.')
              }
            >
              Hủy yêu cầu
            </button>
          </div>
          <div className="pending-list">
            {pending.items.map((item) => (
              <div className="pending-item-row" key={item.id}>
                <p>
                  <strong>{item.name}</strong> × {item.quantity}
                  {item.note && (
                    <small className="pending-item-note">{item.note}</small>
                  )}
                </p>
                <span className="tabular">
                  {money(item.unitPriceVnd * item.quantity)}
                </span>
              </div>
            ))}
          </div>
        </section>
      )}

      {order && (
        <section className="order-status-card">
          <div className="order-status-head">
            <h2>Đơn hàng của bạn · {order.tableCode}</h2>
            <span className="status-pill blue">Đang theo dõi trực tiếp</span>
          </div>
          <div className="customer-order-list">
            {order.items.map((item) => {
              const statusInfo = formatItemStatus(item.status);
              const statusText = `${statusInfo.label}${item.unavailableReason ? ` — ${item.unavailableReason}` : ''}`;
              return (
                <div className="customer-order-line" key={item.id}>
                  <div className="customer-order-line-main">
                    <div className="customer-order-line-top">
                      <b>
                        {item.name} × {item.quantity}
                      </b>
                      <p
                        className={`customer-order-status-text ${item.status.toLowerCase()}`}
                      >
                        {statusText}
                      </p>
                    </div>
                    {(() => {
                      const isBillable = !['CANCELLED', 'UNAVAILABLE'].includes(
                        item.status,
                      );
                      const metaParts = [
                        item.note,
                        isBillable
                          ? `Đã thanh toán ${item.paidQuantity}/${item.quantity}`
                          : '',
                      ].filter(Boolean);
                      return metaParts.length > 0 ? (
                        <small className="customer-order-meta">
                          {metaParts.join(' · ')}
                        </small>
                      ) : null;
                    })()}
                    {item.status === 'CONFIRMED' && order.status === 'OPEN' && (
                      <div className="customer-order-edit inline-actions">
                        <div className="quantity mini-quantity">
                          <button
                            type="button"
                            disabled={action.busy || item.quantity <= 1}
                            aria-label={`Giảm số lượng đã đặt ${item.name}`}
                            onClick={() =>
                              void update(item.id, {
                                quantity: item.quantity - 1,
                              })
                            }
                          >
                            −
                          </button>
                          <b>{item.quantity}</b>
                          <button
                            type="button"
                            disabled={action.busy}
                            aria-label={`Tăng số lượng đã đặt ${item.name}`}
                            onClick={() =>
                              void update(item.id, {
                                quantity: item.quantity + 1,
                              })
                            }
                          >
                            +
                          </button>
                        </div>
                        {(() => {
                          const draftValue =
                            draftNotes[item.id] ?? item.note ?? '';
                          const dirty = draftValue !== (item.note ?? '');
                          const saveNote = () => {
                            if (!dirty || action.busy) return;
                            void update(item.id, { note: draftValue }).then(
                              () => {
                                setDraftNotes((old) => {
                                  const next = { ...old };
                                  delete next[item.id];
                                  return next;
                                });
                              },
                            );
                          };
                          return (
                            <label className="customer-note-editor">
                              Ghi chú
                              <div className="customer-note-row">
                                <input
                                  value={draftValue}
                                  maxLength={1000}
                                  placeholder="Thêm ghi chú…"
                                  onChange={(event) =>
                                    setDraftNotes((old) => ({
                                      ...old,
                                      [item.id]: event.target.value,
                                    }))
                                  }
                                  onKeyDown={(event) => {
                                    if (event.key === 'Enter') {
                                      event.preventDefault();
                                      saveNote();
                                    }
                                  }}
                                />
                                {dirty && (
                                  <button
                                    type="button"
                                    className="btn sm"
                                    disabled={action.busy}
                                    onClick={saveNote}
                                  >
                                    Lưu
                                  </button>
                                )}
                              </div>
                            </label>
                          );
                        })()}
                      </div>
                    )}
                  </div>
                  {['CONFIRMED', 'UNAVAILABLE'].includes(item.status) &&
                    order.status === 'OPEN' && (
                      <button
                        type="button"
                        className="btn danger sm"
                        disabled={action.busy}
                        onClick={() =>
                          void update(item.id, {
                            cancel: true,
                            reason:
                              item.status === 'UNAVAILABLE'
                                ? 'Khách xác nhận hủy món không phục vụ được'
                                : 'Khách hủy',
                          })
                        }
                      >
                        {item.status === 'UNAVAILABLE'
                          ? 'Xác nhận hủy để chọn món thay thế'
                          : 'Hủy món'}
                      </button>
                    )}
                </div>
              );
            })}
          </div>
          <div className="bill-summary">
            {waitingForPayment && (
              <p role="status">
                Đơn đang chờ thanh toán. Nhờ phục vụ mở lại đơn để gọi thêm, sửa hoặc hủy món.
              </p>
            )}
            <p>
              Tổng: {money(order.totalVnd)} · Đã trả: {money(order.paidVnd)} ·
              Còn lại: <b>{money(order.remainingVnd)}</b>
            </p>
            {order.items.some((item) => item.status === 'UNAVAILABLE') && (
              <p role="status">
                Món báo hết vẫn nằm trong tổng tiền đến khi bạn xác nhận hủy.
              </p>
            )}
          </div>
        </section>
      )}

      {items.length > 0 && (
        <div className="menu-layout">
          <aside className="menu-sidebar" aria-label="Danh mục đồ uống">
            <p className="menu-sidebar-title">Danh mục</p>
            <ul className="menu-cat-list">
              {categories.map((name) => (
                <li key={name}>
                  <button
                    type="button"
                    className={`menu-cat-btn${category === name ? ' active' : ''}`}
                    aria-pressed={category === name}
                    onClick={() => setCategory(name)}
                  >
                    {name}
                  </button>
                </li>
              ))}
            </ul>
          </aside>

          <div className="menu-main">
            <div className="menu-section-head">
              <h2>{category === 'Tất cả' ? 'Thực đơn đồ uống' : category}</h2>
              <label className="search-box">
                <IconSearch size={15} />
                <input
                  type="search"
                  aria-label="Tìm món uống"
                  placeholder="Tìm món uống…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </label>
            </div>

            {filteredItems.length > 0 ? (
              <div className="menu-grid">
                {filteredItems.map((item, index) => {
                  const soldOut =
                    item.status === 'TAM_HET' || item.available === false;
                  const qty = cart[item.id] || 0;
                  const art = drinkArtIndex(item.name, index);
                  const hasPhoto = Boolean(item.imageUrl && !brokenImages[item.id]);
                  return (
                    <article
                      className={`menu-card${qty > 0 ? ' in-cart' : ''}${soldOut ? ' sold-out' : ''}`}
                      key={item.id}
                    >
                      <div
                        className={`drink-circle art-${art}${hasPhoto ? ' has-photo' : ''}${qty > 0 ? ' in-cart' : ''}`}
                        aria-hidden="true"
                      >
                        {hasPhoto ? (
                          <img
                            src={item.imageUrl!}
                            alt=""
                            width={96}
                            height={96}
                            loading="lazy"
                            className="drink-circle-img"
                            onError={() =>
                              setBrokenImages((old) => ({
                                ...old,
                                [item.id]: true,
                              }))
                            }
                          />
                        ) : (
                          <span className="drink-code">
                            {drinkMonogram(item.name)}
                          </span>
                        )}
                      </div>

                      <div className="menu-card-body">
                        <h3 title={item.name}>{item.name}</h3>
                        <p
                          className="menu-card-desc"
                          title={item.description || item.category?.name}
                        >
                          {item.description || item.category?.name}
                        </p>
                        <div className="menu-card-bottom">
                          <strong className="menu-card-price">
                            {money(item.priceVnd)}
                          </strong>
                          {soldOut ? (
                            <span className="status-pill amber">Tạm hết</span>
                          ) : (
                            <div className="quantity">
                              <button
                                type="button"
                                disabled={cartLocked || !qty}
                                onClick={() => add(item.id, -1)}
                                aria-label={`Giảm ${item.name}`}
                              >
                                <IconMinus size={14} />
                              </button>
                              <b>{qty}</b>
                              <button
                                type="button"
                                className="qty-add"
                                disabled={cartLocked}
                                onClick={() => add(item.id, 1)}
                                aria-label={`Thêm ${item.name}`}
                              >
                                <IconPlus size={14} />
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <p className="empty-state">Không tìm thấy món phù hợp.</p>
            )}
          </div>

          <aside
            ref={cartRef}
            id="customer-cart"
            className="cart-panel"
            aria-label="Giỏ hàng"
          >
            <div className="cart-head">
              <h2>Giỏ hàng · {count} món</h2>
              {access && <span className="cart-table-badge">{access.table.name}</span>}
            </div>
            <div className="cart-list">
              {entries.length === 0 && (
                <p className="cart-empty">
                  Chưa có món nào. Nhấn dấu + ở thực đơn để thêm vào giỏ.
                </p>
              )}
              {entries.map((entry) => {
                const item = items.find((item) => item.id === entry.itemId);
                if (!item)
                  return (
                    <div className="cart-item" key={entry.id}>
                      <p className="cart-empty">
                        Món không còn bán · {entry.quantity} ly
                      </p>
                      <button
                        type="button"
                        className="btn danger sm"
                        disabled={cartLocked}
                        onClick={() =>
                          setEntries((old) =>
                            old.filter((other) => other.id !== entry.id),
                          )
                        }
                      >
                        Bỏ món không còn bán
                      </button>
                    </div>
                  );
                return (
                  <div className="cart-item" key={entry.id}>
                    <div className="cart-item-top">
                      <strong>{item.name}</strong>
                      <button
                        type="button"
                        className="cart-remove"
                        aria-label={`Bỏ ${item.name} khỏi giỏ`}
                        disabled={cartLocked}
                        onClick={() =>
                          setEntries((old) =>
                            old.filter((other) => other.id !== entry.id),
                          )
                        }
                      >
                        ×
                      </button>
                    </div>
                    <div className="cart-item-bottom">
                      <div className="cart-qty-group">
                        <div className="quantity mini-quantity">
                          <button
                            type="button"
                            disabled={cartLocked}
                            aria-label={`Giảm số lượng ${item.name}`}
                            onClick={() => updateEntry(entry.id, -1)}
                          >
                            <IconMinus size={12} />
                          </button>
                          <b>{entry.quantity}</b>
                          <button
                            type="button"
                            className="qty-add"
                            disabled={cartLocked}
                            aria-label={`Tăng số lượng ${item.name}`}
                            onClick={() => updateEntry(entry.id, 1)}
                          >
                            <IconPlus size={12} />
                          </button>
                        </div>
                        {entry.quantity > 1 && (
                          <button
                            type="button"
                            className="split-btn"
                            disabled={cartLocked}
                            onClick={() => splitEntry(entry.id)}
                          >
                            Tách ly
                          </button>
                        )}
                      </div>
                      <span className="cart-subtotal">
                        {money(item.priceVnd * entry.quantity)}
                      </span>
                    </div>
                    <input
                      className="cart-note-input"
                      aria-label={`Ghi chú cho ${item.name}`}
                      placeholder="Ít đá, ít ngọt, ghi chú riêng cho ly này…"
                      maxLength={500}
                      value={entry.note}
                      disabled={cartLocked}
                      onChange={(event) =>
                        setEntries((old) =>
                          old.map((other) =>
                            other.id === entry.id
                              ? { ...other, note: event.target.value }
                              : other,
                          ),
                        )
                      }
                    />
                  </div>
                );
              })}
            </div>
            <div className="cart-foot">
              {access && (
                <label className="cart-order-note">
                  Ghi chú
                  <input
                    value={note}
                    onChange={(event) => setNote(event.target.value)}
                    maxLength={497}
                    placeholder="Ghi chú chung cho đơn…"
                    disabled={cartLocked}
                  />
                </label>
              )}
              <div className="cart-total-row">
                <span>Tổng cộng</span>
                <strong>{money(total)}</strong>
              </div>
              {access ? (
                <button
                  type="button"
                  className="submit-order-btn"
                  disabled={
                    action.busy ||
                    !count ||
                    pending !== null ||
                    Boolean(error) ||
                    Boolean(order && order.status !== 'OPEN')
                  }
                  onClick={() => void submit()}
                >
                  Gửi yêu cầu <IconArrowRight size={16} />
                </button>
              ) : (
                count > 0 && (
                  <p className="cart-table-hint">
                    Chọn bàn ở góc trên để gửi yêu cầu đặt món.
                  </p>
                )
              )}
            </div>
          </aside>
        </div>
      )}

      {access && count > 0 && !cartInView && (
        <div className="mobile-cart-jump">
          <a href="#customer-cart" className="mobile-cart-jump-btn">
            <span>
              <IconBag size={15} /> {count} món · {money(total)}
            </span>
            <strong>Xem giỏ ↓</strong>
          </a>
        </div>
      )}
    </div>
  );
}
