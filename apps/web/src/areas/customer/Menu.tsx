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
function readCredentials(qr: string): Credentials {
  try {
    return JSON.parse(
      localStorage.getItem(`cafe:table:${qr}`) || '{}',
    ) as Credentials;
  } catch {
    return {};
  }
}
const labels: Record<string, string> = {
  CONFIRMED: 'Chờ pha chế',
  PREPARING: 'Đang pha chế',
  READY: 'Đã pha xong',
  SERVED: 'Đã giao',
  CANCELLED: 'Đã hủy',
  UNAVAILABLE: 'Không thể phục vụ',
};
export function Menu() {
  const qr = new URLSearchParams(window.location.search).get('qr') || '';
  const [credentials, setCredentials] = useState<Credentials>(() =>
    readCredentials(qr),
  );
  const [items, setItems] = useState<MenuItem[]>([]);
  const [tables, setTables] = useState<PublicTableDto[]>([]);
  useEffect(() => {
    void apiRequest<{ items: PublicTableDto[] }>('/api/tables', {
      customer: true,
    })
      .then((result) => setTables(result.items))
      .catch((error) => setError(errorMessage(error)));
  }, []);
  const [access, setAccess] = useState<TableAccessResponse | null>(null);
  const [pending, setPending] = useState<PendingOrderRequestDto | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [loading, setLoading] = useState(true);
  const [category, setCategory] = useState('Tất cả');
  const [search, setSearch] = useState('');
  const [entries, setEntries] = useState<CartEntry[]>([]);
  const nextEntryId = useRef(0);
  const [note, setNote] = useState('');
  const generation = useRef(0);
  const save = useCallback(
    (next: Credentials) => {
      localStorage.setItem(`cafe:table:${qr}`, JSON.stringify(next));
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
        setError('');
      } catch (error) {
        if (currentGeneration === generation.current)
          setError(errorMessage(error));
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
            setNotice(
              'Nhân viên đã duyệt yêu cầu. Bạn có thể theo dõi và gọi thêm món.',
            );
          } else setPending(result.request);
        } catch (error) {
          if (currentGeneration !== generation.current) return;
          if (error instanceof ApiFailure && error.status === 410) {
            current = {};
            save(current);
            setPending(null);
            setNotice(error.message);
          } else throw error;
        }
      }
      const [menu, table] = await Promise.all([
        apiRequest<MenuResponse>('/api/menu', { customer: true }),
        apiRequest<TableAccessResponse>(
          `/api/tables/${encodeURIComponent(qr)}/access`,
          { customer: true, sessionToken: current.sessionToken },
        ),
      ]);
      if (currentGeneration !== generation.current) return;
      if (current.sessionToken && !table.hasSessionAccess) {
        save({});
        setNotice('Lượt phục vụ đã kết thúc. Quét lại QR để bắt đầu lượt mới.');
      }
      setItems(menu.items);
      setAccess(table);
      setError('');
    } catch (error) {
      if (currentGeneration === generation.current)
        setError(errorMessage(error));
    }
  }, [qr, save]);
  useEffect(() => {
    void reload().finally(() => setLoading(false));
  }, [reload]);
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
      const candidates = old.filter((entry) => entry.itemId === id);
      const target = candidates[candidates.length - 1];
      const quantity = old
        .filter((entry) => entry.itemId === id)
        .reduce((sum, entry) => sum + entry.quantity, 0);
      if (delta > 0 && quantity >= 100) return old;
      if (!target)
        return delta > 0
          ? [...old, { id: newId, itemId: id, quantity: 1, note: '' }]
          : old;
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
        { ...entry, id: newId, quantity: 1 },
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
  return (
    <div className="customer-shell sb-page live-customer">
      <div className="customer-top live-customer-top">
        <div>
          <span className="eyebrow">G18 COFFEE</span>
          <h1>Hôm nay bạn uống gì?</h1>
          <p>Chọn món, gửi yêu cầu và chờ nhân viên xác nhận.</p>
        </div>
        <label className="table-choice">
          Chọn bàn
          <select
            aria-label="Chọn bàn"
            value={qr}
            disabled={action.busy || pending !== null}
            onChange={(event) =>
              window.location.assign(
                `/menu?qr=${encodeURIComponent(event.target.value)}`,
              )
            }
          >
            <option value="">Chọn bàn đang ngồi</option>
            {tables.map((table) => (
              <option key={table.id} value={table.qrCode}>
                {table.name} — {table.area}
              </option>
            ))}
          </select>
        </label>
      </div>
      {!qr && (
        <p className="notice">
          Quét mã QR tại bàn để gửi yêu cầu đặt món. Bạn có thể xem thực đơn
          trước.
        </p>
      )}
      {loading && (
        <p className="notice" role="status">
          Đang tải thực đơn…
        </p>
      )}
      {!loading && !error && !items.length && (
        <p className="notice">Thực đơn chưa có món đang bán.</p>
      )}
      {(error || action.error) && (
        <div role="alert" className="notice error">
          {error || action.error}
          <button onClick={() => void reload()}>Tải lại</button>
        </div>
      )}
      {(notice || action.message) && (
        <p role="status" className="notice success">
          {notice || action.message}
        </p>
      )}
      {live && (
        <p className="connection-label" role="status">
          {live}
        </p>
      )}
      {access?.hasOpenSession && !access.hasSessionAccess && !pending && (
        <p className="notice">
          Bàn đang có lượt phục vụ. Yêu cầu mới của bạn cần nhân viên duyệt
          trước khi được tham gia lượt.
        </p>
      )}
      {pending && (
        <section className="panel">
          <h2>Đang chờ nhân viên duyệt</h2>
          <p>
            {pending.id} · Hết hạn lúc{' '}
            {new Date(pending.expiresAt).toLocaleTimeString('vi-VN')}
          </p>
          {pending.items.map((item) => (
            <p key={item.id}>
              {item.name} × {item.quantity} —{' '}
              {money(item.unitPriceVnd * item.quantity)}
              {item.note && (
                <small className="pending-item-note">{item.note}</small>
              )}
            </p>
          ))}
          <button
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
        </section>
      )}
      {order && (
        <section className="panel">
          <h2>Đơn hàng của bạn · {order.tableCode}</h2>
          {order.items.map((item) => (
            <div className="customer-order-line" key={item.id}>
              <div>
                <b>
                  {item.name} × {item.quantity}
                </b>
                <p>
                  {labels[item.status]}{' '}
                  {item.unavailableReason && `— ${item.unavailableReason}`}
                </p>
                <small>
                  {item.note} · Đã thanh toán {item.paidQuantity}/
                  {item.quantity}
                </small>
                {item.status === 'CONFIRMED' && order.status === 'OPEN' && (
                  <div className="inline-actions">
                    <button
                      disabled={action.busy || item.quantity <= 1}
                      onClick={() =>
                        void update(item.id, { quantity: item.quantity - 1 })
                      }
                    >
                      −
                    </button>
                    <button
                      disabled={action.busy}
                      onClick={() =>
                        void update(item.id, { quantity: item.quantity + 1 })
                      }
                    >
                      +
                    </button>
                    <label>
                      Ghi chú
                      <input
                        key={item.updatedAt}
                        defaultValue={item.note}
                        maxLength={1000}
                        onBlur={(event) => {
                          if (event.target.value !== item.note)
                            void update(item.id, { note: event.target.value });
                        }}
                      />
                    </label>
                  </div>
                )}
              </div>
              {['CONFIRMED', 'UNAVAILABLE'].includes(item.status) &&
                order.status === 'OPEN' && (
                  <button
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
          ))}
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
        <div className="sb-layout live-menu-layout with-cart">
          <aside className="sb-sidebar" aria-label="Danh mục đồ uống">
            <div className="sb-sidebar-group">
              <h3>Đồ uống</h3>
              <ul className="sb-sidebar-list">
                {categories.map((name) => (
                  <li key={name}>
                    <button
                      type="button"
                      className={`sb-sidebar-btn${category === name ? ' active' : ''}`}
                      aria-pressed={category === name}
                      onClick={() => setCategory(name)}
                    >
                      {name}
                    </button>
                  </li>
                ))}
              </ul>
            </div>
          </aside>
          <div className="sb-main">
            <div className="sb-section-head">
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
            <div className="sb-menu-grid">
              {items
                .filter(
                  (item) =>
                    (category === 'Tất cả' ||
                      (item.category?.name || 'Khác') === category) &&
                    item.name
                      .toLocaleLowerCase('vi')
                      .includes(search.toLocaleLowerCase('vi')),
                )
                .map((item, index) => (
                  <article className="menu-card sb-drink-row" key={item.id}>
                    <div
                      className={`sb-drink-circle art-${index % 6}${cart[item.id] ? ' in-cart' : ''}`}
                      aria-hidden="true"
                    >
                      <span className="sb-drink-code">
                        {item.name
                          .split(' ')
                          .map((word) => word[0])
                          .slice(0, 2)
                          .join('')
                          .toUpperCase()}
                      </span>
                    </div>
                    <div className="sb-drink-info">
                      <h3>{item.name}</h3>
                      <p>{item.description || item.category?.name}</p>
                      <div className="sb-drink-bottom">
                        <strong className="sb-drink-price">
                          {money(item.priceVnd)}
                        </strong>
                        {item.status === 'TAM_HET' ||
                        item.available === false ? (
                          <span>Tạm hết</span>
                        ) : (
                          <div className="quantity">
                            <button
                              disabled={
                                action.busy ||
                                pending !== null ||
                                !cart[item.id]
                              }
                              onClick={() => add(item.id, -1)}
                              aria-label={`Giảm ${item.name}`}
                            >
                              <IconMinus size={14} />
                            </button>
                            <b>{cart[item.id] || 0}</b>
                            <button
                              disabled={action.busy || pending !== null}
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
                ))}
            </div>
            {!items.some(
              (item) =>
                (category === 'Tất cả' ||
                  (item.category?.name || 'Khác') === category) &&
                item.name
                  .toLocaleLowerCase('vi')
                  .includes(search.toLocaleLowerCase('vi')),
            ) && <p className="empty-state">Không tìm thấy món phù hợp.</p>}
          </div>
          <aside className="sb-cart-panel" aria-label="Giỏ hàng">
            <div className="sb-cart-head">
              <h3>Giỏ hàng · {count} món</h3>
            </div>
            <div className="sb-cart-list">
              {entries.length === 0 && (
                <p>Chọn món yêu thích để thêm vào giỏ.</p>
              )}
              {entries.map((entry) => {
                const item = items.find((item) => item.id === entry.itemId);
                if (!item)
                  return (
                    <div className="sb-cart-item" key={entry.id}>
                      <p>Món không còn bán · {entry.quantity} ly</p>
                      <button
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
                  <div className="sb-cart-item" key={entry.id}>
                    <div className="sb-cart-item-top">
                      <strong>{item.name}</strong>
                      <button
                        className="sb-cart-remove"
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
                    <div className="sb-cart-item-bottom">
                      <div className="sb-cart-qty-group">
                        <div className="quantity mini-quantity">
                          <button
                            disabled={cartLocked}
                            aria-label={`Giảm số lượng ${item.name}`}
                            onClick={() => updateEntry(entry.id, -1)}
                          >
                            <IconMinus size={12} />
                          </button>
                          <b>{entry.quantity}</b>
                          <button
                            disabled={cartLocked}
                            aria-label={`Tăng số lượng ${item.name}`}
                            onClick={() => updateEntry(entry.id, 1)}
                          >
                            <IconPlus size={12} />
                          </button>
                        </div>
                        {entry.quantity > 1 && (
                          <button
                            className="sb-split-btn"
                            disabled={cartLocked}
                            onClick={() => splitEntry(entry.id)}
                          >
                            Tách ly
                          </button>
                        )}
                      </div>
                      <span className="sb-cart-subtotal">
                        {money(item.priceVnd * entry.quantity)}
                      </span>
                    </div>
                    <input
                      className="sb-cart-note-input"
                      aria-label={`Ghi chú cho ${item.name}`}
                      placeholder="Ghi chú cho ly này…"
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
            <div className="sb-cart-foot">
              <div className="sb-cart-total-row">
                <span>Tổng cộng</span>
                <strong>{money(total)}</strong>
              </div>
            </div>
          </aside>
        </div>
      )}
      {access && (
        <div className="customer-bottom sb-bottom-bar">
          <b className="table-chip">{access.table.name}</b>
          <label className="note-field">
            Ghi chú
            <input
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={497}
              disabled={cartLocked}
            />
          </label>
          <div className="cart-total">
            <span>
              <IconBag size={14} /> {count} món
            </span>
            <strong>{money(total)}</strong>
          </div>
          <button
            className="sb-submit-btn"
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
        </div>
      )}
    </div>
  );
}
