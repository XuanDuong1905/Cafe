import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  ApproveOrderResponse,
  CreateOrderResponse,
  MenuItem,
  MenuResponse,
  PendingOrderRequestDto,
  TableAccessResponse,
} from '@cafe/contracts';
import { ApiFailure, apiRequest, errorMessage, money } from '../../lib/api';
import { useRealtime } from '../../lib/socket';
import { useAction } from '../../lib/hooks';

interface Credentials {
  sessionToken?: string;
  sessionId?: string;
  pendingToken?: string;
  pendingRequestId?: string;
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
  const [access, setAccess] = useState<TableAccessResponse | null>(null);
  const [pending, setPending] = useState<PendingOrderRequestDto | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [category, setCategory] = useState('Tất cả');
  const [cart, setCart] = useState<Record<string, number>>({});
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
      setError('Vui lòng quét mã QR tại bàn để xem thực đơn và đặt món.');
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
    void reload();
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
  const count = Object.values(cart).reduce(
    (sum, quantity) => sum + quantity,
    0,
  );
  const add = (id: string, delta: number) =>
    setCart((old) => ({
      ...old,
      [id]: Math.min(100, Math.max(0, (old[id] || 0) + delta)),
    }));
  const submit = () =>
    action.run(async () => {
      const result = await apiRequest<CreateOrderResponse>('/api/orders', {
        customer: true,
        sessionToken: credentials.sessionToken,
        method: 'POST',
        body: JSON.stringify({
          qrCode: qr,
          items: Object.entries(cart)
            .filter(([, quantity]) => quantity > 0)
            .map(([id, quantity]) => ({
              menuItemId: id,
              quantity,
              expectedPriceVnd: items.find((item) => item.id === id)!.priceVnd,
              note,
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
      setCart({});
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
    <div className="customer-shell">
      <div className="customer-top">
        <div>
          <span className="eyebrow">G18 COFFEE</span>
          <h1>Hôm nay bạn uống gì?</h1>
          <p>Chọn món, gửi yêu cầu và chờ nhân viên xác nhận.</p>
        </div>
        {access && <div className="table-chip">{access.table.name}</div>}
      </div>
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
            <p>
              Tổng: {money(order.totalVnd)} · Đã trả: {money(order.paidVnd)} ·
              Còn lại: <b>{money(order.remainingVnd)}</b>
            </p>
          </div>
        </section>
      )}
      {items.length > 0 && (
        <>
          <div className="category-tabs">
            {categories.map((name) => (
              <button
                className={category === name ? 'active' : ''}
                key={name}
                onClick={() => setCategory(name)}
              >
                {name}
              </button>
            ))}
          </div>
          <div className="menu-grid">
            {items
              .filter(
                (item) =>
                  category === 'Tất cả' ||
                  (item.category?.name || 'Khác') === category,
              )
              .map((item, index) => (
                <article className="menu-card" key={item.id}>
                  <div className={`drink-art art-${index % 6}`}>
                    <span>{item.name.slice(0, 2)}</span>
                  </div>
                  <div className="menu-card-info">
                    <div>
                      <h3>{item.name}</h3>
                      <p>{item.description}</p>
                    </div>
                    <strong>{money(item.priceVnd)}</strong>
                  </div>
                  <div className="menu-card-actions">
                    {item.status === 'TAM_HET' || item.available === false ? (
                      <span>Tạm hết</span>
                    ) : (
                      <div className="quantity">
                        <button
                          disabled={action.busy || pending !== null}
                          onClick={() => add(item.id, -1)}
                          aria-label={`Giảm ${item.name}`}
                        >
                          −
                        </button>
                        <b>{cart[item.id] || 0}</b>
                        <button
                          disabled={action.busy || pending !== null}
                          onClick={() => add(item.id, 1)}
                          aria-label={`Thêm ${item.name}`}
                        >
                          +
                        </button>
                      </div>
                    )}
                  </div>
                </article>
              ))}
          </div>
        </>
      )}
      {access && (
        <div className="customer-bottom">
          <b>{access.table.name}</b>
          <label className="note-field">
            Ghi chú
            <input
              value={note}
              onChange={(event) => setNote(event.target.value)}
              maxLength={1000}
            />
          </label>
          <div className="cart-total">
            <span>{count} món</span>
            <strong>
              {money(
                items.reduce(
                  (sum, item) => sum + item.priceVnd * (cart[item.id] || 0),
                  0,
                ),
              )}
            </strong>
          </div>
          <button
            className="primary-button"
            disabled={
              action.busy ||
              !count ||
              pending !== null ||
              Boolean(error) ||
              Boolean(order && order.status !== 'OPEN')
            }
            onClick={() => void submit()}
          >
            Gửi yêu cầu →
          </button>
        </div>
      )}
    </div>
  );
}
