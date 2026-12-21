import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type {
  CreateInvoiceResponse,
  InvoiceAllocationInput,
  InvoiceCancellationResponse,
  InvoiceCheckoutResponse,
  OrderInvoicesResponse,
  PaymentMethod,
  PendingInvoiceDto,
  PosOverviewResponse,
} from '@cafe/contracts';
import {
  ApiFailure,
  apiRequest,
  clearStaffIntent,
  errorMessage,
  getStaff,
  money,
  timeAgo,
} from '../../lib/api';
import { useAction, useResource } from '../../lib/hooks';
import { useRealtime } from '../../lib/socket';
import { SplitCheckout } from './SplitCheckout';

function checkoutBody(allocations?: InvoiceAllocationInput[]) {
  if (!allocations) return '{}';
  return JSON.stringify({
    allocations: allocations
      .map(({ orderItemId, quantity }) => ({ orderItemId, quantity }))
      .sort((a, b) => a.orderItemId.localeCompare(b.orderItemId)),
  });
}

interface PaymentAttempt {
  orderId: string;
  invoiceId?: string;
  paymentMethod: PaymentMethod;
  status: 'pending' | 'paid';
}
function readPayment(key: string): PaymentAttempt | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(key) || 'null');
    return value &&
      typeof value.orderId === 'string' &&
      (value.invoiceId === undefined || typeof value.invoiceId === 'string') &&
      ['CASH', 'BANK_TRANSFER'].includes(value.paymentMethod) &&
      ['pending', 'paid'].includes(value.status)
      ? value
      : null;
  } catch {
    return null;
  }
}
export function POS() {
  const resource = useResource<PosOverviewResponse>(
    '/api/service/pos/overview',
  );
  const action = useAction(resource.reload);
  const [paymentKey] = useState(() => `cafe:last-payment:${getStaff()!.id}`);
  const [attempt, setAttempt] = useState(() => readPayment(paymentKey));
  const initialAttempt = useRef(attempt);
  const [recoveryError, setRecoveryError] = useState('');
  const remember = useCallback(
    (value: PaymentAttempt | null) => {
      if (value) sessionStorage.setItem(paymentKey, JSON.stringify(value));
      else sessionStorage.removeItem(paymentKey);
      setAttempt(value);
    },
    [paymentKey],
  );
  const recoverInvoice = useCallback(
    async (value: PaymentAttempt) => {
      try {
        const result = await apiRequest<OrderInvoicesResponse>(
          `/api/orders/${value.orderId}/invoices`,
        );
        const current = readPayment(paymentKey);
        if (
          !current ||
          current.orderId !== value.orderId ||
          current.invoiceId !== value.invoiceId ||
          current.paymentMethod !== value.paymentMethod
        )
          return false;
        if (
          result.cancelledInvoices.some(
            (invoice) => invoice.id === value.invoiceId,
          )
        ) {
          setInvoices(result);
          setRecoveryError('');
          remember(null);
          return false;
        }
        if (
          !result.invoices.some(
            (invoice) => !value.invoiceId || invoice.id === value.invoiceId,
          )
        ) {
          setRecoveryError(
            'Chưa có hóa đơn. Bạn có thể thử lại cùng giao dịch.',
          );
          return false;
        }
        setInvoices(result);
        remember({ ...value, status: 'paid' });
        setRecoveryError('');
        return true;
      } catch (error) {
        setRecoveryError(errorMessage(error));
        return false;
      }
    },
    [remember, paymentKey],
  );
  useEffect(() => {
    if (initialAttempt.current) void recoverInvoice(initialAttempt.current);
  }, [recoverInvoice]);
  const live = useRealtime({ room: 'pos' }, () => {
    void resource.reload();
    if (!action.busy && attempt?.status === 'pending')
      void recoverInvoice(attempt);
  });
  const [selected, setSelected] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [invoices, setInvoices] = useState<OrderInvoicesResponse | null>(null);
  const [checkoutInvoice, setCheckoutInvoice] =
    useState<PendingInvoiceDto | null>(null);
  const [checkoutError, setCheckoutError] = useState('');
  const [checkoutRetry, setCheckoutRetry] = useState(0);
  const [cancelling, setCancelling] = useState('');
  const [cancelReason, setCancelReason] = useState('');
  const [filter, setFilter] = useState<'ALL' | 'PENDING' | 'READY'>('ALL');
  const data = resource.data;
  const visibleOrders =
    data?.openOrders.filter(
      (item) =>
        filter !== 'READY' ||
        item.items.some((line) => line.status === 'READY'),
    ) || [];
  const order =
    visibleOrders.find((order) => order.id === selected) || visibleOrders[0];
  const checkoutOrderId =
    order?.status === 'PAYMENT_PENDING' ? order.id : undefined;
  const pendingInvoice =
    checkoutOrderId && checkoutInvoice?.orderId === checkoutOrderId
      ? checkoutInvoice
      : null;
  useEffect(() => {
    if (!checkoutOrderId) return;
    let current = true;
    setCheckoutError('');
    const path = `/api/orders/${checkoutOrderId}/invoices`;
    void apiRequest<OrderInvoicesResponse>(path).then(
      (history) => {
        if (!current) return;
        if (history.pendingInvoice) {
          clearStaffIntent(path, '{}');
          clearStaffIntent(
            path,
            checkoutBody(history.pendingInvoice.allocations),
          );
        }
        setCheckoutInvoice(history.pendingInvoice);
      },
      (error: unknown) => {
        if (current) setCheckoutError(errorMessage(error));
      },
    );
    return () => {
      current = false;
    };
  }, [checkoutOrderId, checkoutRetry]);
  const pendingCancellationId = useId();
  const pendingDeliveryId = useId();
  const hasUnresolvedItems =
    order?.items.some((item) => item.status === 'UNAVAILABLE') ?? false;
  const checkoutBlocked =
    action.busy ||
    attempt?.status === 'pending' ||
    order?.status !== 'OPEN' ||
    hasUnresolvedItems ||
    order.remainingVnd <= 0;
  const allItemsServed = order?.items.every(
    (item) => item.status === 'CANCELLED' || item.status === 'SERVED',
  );
  const mutate = (path: string, body: object = {}) =>
    action.run(() =>
      apiRequest(path, { method: 'POST', body: JSON.stringify(body) }),
    );
  const checkout = (orderId: string, allocations?: InvoiceAllocationInput[]) =>
    action.run(async () => {
      setCheckoutInvoice(null);
      const result = await apiRequest<InvoiceCheckoutResponse>(
        `/api/orders/${orderId}/invoices`,
        { method: 'POST', body: checkoutBody(allocations) },
      );
      setCheckoutInvoice(result.invoice);
    }, 'Hóa đơn đang chờ thu.');
  const cancelCheckout = (invoiceId: string) =>
    action.run(async () => {
      await apiRequest<InvoiceCancellationResponse>(
        `/api/invoices/${invoiceId}/cancel`,
        {
          method: 'POST',
          body: JSON.stringify({ reason: cancelReason.trim() }),
        },
      );
      setCheckoutInvoice(null);
      if (attempt?.invoiceId === invoiceId) {
        remember(null);
        setRecoveryError('');
      }
      setCancelling('');
      setCancelReason('');
    }, 'Đã hủy hóa đơn chờ và mở lại đơn.');
  const collect = (value: PaymentAttempt) =>
    action.run(async () => {
      remember({ ...value, status: 'pending' });
      setRecoveryError('');
      try {
        const result = await apiRequest<CreateInvoiceResponse>(
          value.invoiceId
            ? `/api/invoices/${value.invoiceId}/confirm`
            : '/api/invoices',
          {
            method: 'POST',
            body: JSON.stringify({
              ...(value.invoiceId ? {} : { orderId: value.orderId }),
              paymentMethod: value.paymentMethod,
            }),
          },
        );
        setInvoices({
          orderId: result.order.id,
          totalVnd: result.order.totalVnd,
          paidVnd: result.order.paidVnd,
          remainingVnd: result.order.remainingVnd,
          invoices: [result.invoice],
          pendingInvoice: null,
          cancelledInvoices: [],
        });
        remember({ ...value, status: 'paid' });
      } catch (error) {
        if (
          error instanceof ApiFailure &&
          error.error.code === 'UNRESOLVED_UNAVAILABLE_ITEMS'
        ) {
          remember(null);
          await resource.reload();
          throw error;
        }
        if (
          error instanceof ApiFailure &&
          error.status < 500 &&
          ![401, 409].includes(error.status)
        )
          remember(null);
        else if (await recoverInvoice(value)) return;
        throw error;
      }
    }, 'Đã ghi nhận thanh toán.');
  const showInvoices = (orderId: string) =>
    action.run(async () => {
      setInvoices(
        await apiRequest<OrderInvoicesResponse>(
          `/api/orders/${orderId}/invoices`,
        ),
      );
    }, 'Đã tải hóa đơn.');
  const hasMoreReceipts =
    invoices &&
    invoices.paidVnd >
      invoices.invoices.reduce((total, invoice) => total + invoice.totalVnd, 0);
  return (
    <div className="pos-workspace live-pos">
      <div className="page-heading">
        <h1>Phục vụ · POS</h1>
        <span role="status">{live}</span>
      </div>
      {attempt && (attempt.status === 'pending' || !invoices) && (
        <section className="notice" role="status">
          <p>
            Đang đối chiếu thanh toán đơn {attempt.orderId}. {recoveryError}
          </p>
          <div className="inline-actions">
            <button
              disabled={action.busy}
              onClick={() => void recoverInvoice(attempt)}
            >
              Kiểm tra lại hóa đơn
            </button>
            {attempt.status === 'pending' && (
              <button
                disabled={action.busy}
                onClick={() => void collect(attempt)}
              >
                Thử lại thanh toán
              </button>
            )}
          </div>
        </section>
      )}
      {!data && !resource.error && (
        <p role="status">Đang tải dữ liệu phục vụ…</p>
      )}
      {resource.error && (
        <button onClick={() => void resource.reload()}>Thử lại</button>
      )}
      <div className="pos-bar-tabs" aria-label="Lọc công việc phục vụ">
        {(
          [
            ['ALL', 'Tất cả'],
            ['PENDING', 'Chờ duyệt'],
            ['READY', 'Chờ giao'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            className={`pos-bar-tab${filter === value ? ' active' : ''}`}
            aria-pressed={filter === value}
            onClick={() => setFilter(value)}
          >
            {label}
          </button>
        ))}
      </div>
      {(resource.error || action.error) && (
        <p role="alert" className="notice error">
          {resource.error || action.error}
        </p>
      )}
      {action.message && (
        <p role="status" className="notice success">
          {action.message}
        </p>
      )}
      <div className="stats-row">
        <div className="stat-card">
          <span>Đã thu trong ca đăng nhập</span>
          <b>{money(data?.shiftPaidVnd ?? 0)}</b>
        </div>
        <div className="stat-card">
          <span>Chờ duyệt</span>
          <b>{data?.pendingRequests.length || 0}</b>
        </div>
        <div className="stat-card">
          <span>Đơn đang mở</span>
          <b>{data?.openOrders.length || 0}</b>
        </div>
        <div className="stat-card">
          <span>Bàn trống</span>
          <b>
            {data?.tables.filter((table) => table.status === 'EMPTY').length ||
              0}
          </b>
        </div>
      </div>
      <div className={`pos-split${filter === 'READY' ? ' ready-only' : ''}`}>
        <section className="panel pos-floor" hidden={filter === 'READY'}>
          <h2>Yêu cầu chờ duyệt</h2>
          {data?.pendingRequests.length === 0 && <p>Chưa có yêu cầu mới.</p>}
          {data?.pendingRequests.map((request) => (
            <article className="customer-order-line" key={request.id}>
              <div>
                <b>
                  {request.tableCode} · {request.id}
                </b>
                <p>
                  {request.items
                    .map((item) => `${item.name} × ${item.quantity}`)
                    .join(', ')}
                </p>
                <small>
                  {timeAgo(request.createdAt)} · {money(request.totalVnd)}
                </small>
              </div>
              <div className="inline-actions">
                <button
                  disabled={action.busy}
                  className="primary-button pos-btn primary"
                  onClick={() =>
                    void mutate(`/api/orders/${request.id}/approve`)
                  }
                >
                  Duyệt yêu cầu
                </button>
                <button
                  disabled={action.busy}
                  onClick={() =>
                    void mutate(`/api/orders/${request.id}/cancel`)
                  }
                >
                  Từ chối
                </button>
              </div>
            </article>
          ))}
        </section>
        <section className="panel pos-slip">
          <h2>Đơn đang phục vụ</h2>
          <div className="order-picker pos-table-grid">
            {data?.openOrders
              .filter(
                (item) =>
                  filter !== 'READY' ||
                  item.items.some((line) => line.status === 'READY'),
              )
              .map((item) => (
                <button
                  className={`pos-table-tile${order?.id === item.id ? ' selected' : ''}`}
                  key={item.id}
                  onClick={() => {
                    setSelected(item.id);
                    setInvoices(null);
                  }}
                >
                  {item.tableCode}
                  <small>{item.id}</small>
                </button>
              ))}
          </div>
          {order ? (
            <>
              <h3>
                {order.tableCode} · {order.id}
              </h3>
              {order.items.map((item) => (
                <div className="bill-line pos-slip-line" key={item.id}>
                  <div>
                    <b>
                      {item.name} × {item.quantity}
                    </b>
                    <p>
                      {item.status === 'UNAVAILABLE'
                        ? 'Chờ khách xác nhận hủy'
                        : item.status}{' '}
                      · {item.note} {item.unavailableReason}
                    </p>
                    <small>
                      Đã trả {item.paidQuantity}/{item.quantity} ·{' '}
                      {money(item.unitPriceVnd)}
                    </small>
                  </div>
                  <div>
                    {item.status === 'READY' && (
                      <button
                        disabled={action.busy}
                        onClick={() =>
                          void mutate(`/api/order-items/${item.id}/served`)
                        }
                      >
                        Xác nhận giao
                      </button>
                    )}
                  </div>
                </div>
              ))}
              <p>
                Tổng: {money(order.totalVnd)} · Đã thu: {money(order.paidVnd)} ·
                Còn lại: <b>{money(order.remainingVnd)}</b>
              </p>
              {hasUnresolvedItems && (
                <p id={pendingCancellationId} className="notice" role="status">
                  Chờ khách xác nhận hủy món không thể phục vụ.
                </p>
              )}
              {checkoutOrderId && (
                <p role="status">
                  {pendingInvoice
                    ? `Hóa đơn chờ thu ${money(pendingInvoice.totalVnd)}.`
                    : 'Đơn đang chờ thanh toán.'}
                </p>
              )}
              {pendingInvoice && (
                <ul
                  className="pos-pending-lines"
                  aria-label="Món trong hóa đơn chờ"
                >
                  {pendingInvoice.allocations.map((line) => (
                    <li key={line.id}>
                      {line.itemName} × {line.quantity} ·{' '}
                      {money(line.lineTotalVnd)}
                    </li>
                  ))}
                </ul>
              )}
              {checkoutOrderId && checkoutError && (
                <div role="alert" className="notice error">
                  <p>{checkoutError}</p>
                  <button
                    onClick={() => setCheckoutRetry((count) => count + 1)}
                  >
                    Thử tải lại hóa đơn chờ
                  </button>
                </div>
              )}
              {order.status === 'OPEN' && order.remainingVnd > 0 && (
                <SplitCheckout
                  key={order.id}
                  order={order}
                  disabled={checkoutBlocked}
                  onCheckout={(allocations) =>
                    void checkout(order.id, allocations)
                  }
                />
              )}
              {order.status === 'OPEN' &&
                !hasUnresolvedItems &&
                !allItemsServed && (
                  <p id={pendingDeliveryId} className="pos-slip-hint">
                    Chốt toàn bộ sau khi giao đủ món.
                  </p>
                )}
              <div className="payment-controls">
                <label>
                  Phương thức
                  <select
                    value={method}
                    onChange={(event) =>
                      setMethod(event.target.value as PaymentMethod)
                    }
                  >
                    <option value="CASH">Tiền mặt</option>
                    <option value="BANK_TRANSFER">Chuyển khoản</option>
                  </select>
                </label>
                <button
                  className="primary-button pos-btn primary"
                  aria-describedby={
                    hasUnresolvedItems
                      ? pendingCancellationId
                      : order.status === 'OPEN' && !allItemsServed
                        ? pendingDeliveryId
                        : undefined
                  }
                  disabled={checkoutBlocked || !allItemsServed}
                  onClick={() => void checkout(order.id)}
                >
                  Chốt hóa đơn
                </button>
                {pendingInvoice && (
                  <>
                    <button
                      className="primary-button pos-btn primary"
                      disabled={
                        action.busy ||
                        hasUnresolvedItems ||
                        attempt?.status === 'pending'
                      }
                      onClick={() =>
                        void collect({
                          orderId: order.id,
                          invoiceId: pendingInvoice.id,
                          paymentMethod: method,
                          status: 'pending',
                        })
                      }
                    >
                      Xác nhận đã thu
                    </button>
                    <button
                      disabled={action.busy}
                      onClick={() => {
                        setCancelling(pendingInvoice.id);
                        setCancelReason('');
                      }}
                    >
                      Hủy hóa đơn chờ
                    </button>
                  </>
                )}
                <button
                  aria-describedby={
                    hasUnresolvedItems ? pendingCancellationId : undefined
                  }
                  disabled={
                    action.busy ||
                    order.status !== 'OPEN' ||
                    order.items.some((item) => item.status !== 'CANCELLED')
                  }
                  onClick={() =>
                    void mutate(`/api/sessions/${order.sessionId}/close-empty`)
                  }
                >
                  Đóng lượt không có món tính tiền
                </button>
                <button
                  disabled={action.busy}
                  onClick={() => void showInvoices(order.id)}
                >
                  Xem hóa đơn
                </button>
              </div>
              {pendingInvoice && cancelling === pendingInvoice.id && (
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (cancelReason.trim())
                      void cancelCheckout(pendingInvoice.id);
                  }}
                >
                  <label>
                    Lý do hủy hóa đơn
                    <input
                      required
                      maxLength={1000}
                      value={cancelReason}
                      onChange={(event) => setCancelReason(event.target.value)}
                    />
                  </label>
                  <button disabled={action.busy || !cancelReason.trim()}>
                    Xác nhận hủy hóa đơn
                  </button>
                  <button
                    type="button"
                    disabled={action.busy}
                    onClick={() => setCancelling('')}
                  >
                    Quay lại
                  </button>
                </form>
              )}
            </>
          ) : (
            <p>Chưa có đơn đang phục vụ.</p>
          )}
        </section>
      </div>
      {invoices && (
        <section className="receipt-invoices" aria-label="Hóa đơn đã thu">
          <div className="page-heading">
            <h2>Hóa đơn đã thu</h2>
            <div className="inline-actions">
              {hasMoreReceipts && (
                <button
                  disabled={action.busy}
                  onClick={() => void showInvoices(invoices.orderId)}
                >
                  Xem lịch sử hóa đơn
                </button>
              )}
              <button
                disabled={!invoices.invoices.length}
                onClick={() => window.print()}
              >
                In hóa đơn
              </button>
              <button
                onClick={() => {
                  setInvoices(null);
                  remember(null);
                }}
              >
                Đóng hóa đơn
              </button>
            </div>
          </div>
          {invoices.invoices.length === 0 && (
            <p>Đơn này chưa có hóa đơn thanh toán.</p>
          )}
          {invoices.remainingVnd > 0 && (
            <p>
              Tổng đã thu {money(invoices.paidVnd)} · Còn lại{' '}
              {money(invoices.remainingVnd)}
            </p>
          )}
          {invoices.cancelledInvoices.map((invoice) => (
            <p key={invoice.id}>
              Hóa đơn đã hủy · {money(invoice.totalVnd)} · {invoice.reason}
            </p>
          ))}
          {invoices.invoices.map((invoice) => (
            <article key={invoice.id}>
              <h3>G18. CAFÉ · {invoice.receipt?.txCode ?? invoice.id}</h3>
              {invoice.receipt && (
                <p>
                  {invoice.receipt.tableName} · Thu ngân:{' '}
                  {invoice.receipt.cashierName}
                </p>
              )}
              <p>
                Đơn {invoices.orderId} ·{' '}
                {new Date(invoice.paidAt).toLocaleString('vi-VN')} ·{' '}
                {invoice.paymentMethod === 'CASH' ? 'Tiền mặt' : 'Chuyển khoản'}
              </p>
              <table>
                <thead>
                  <tr>
                    <th>Món</th>
                    <th>Số lượng</th>
                    <th>Thành tiền</th>
                  </tr>
                </thead>
                <tbody>
                  {invoice.allocations.map((line) => (
                    <tr key={line.id}>
                      <td>{line.itemName}</td>
                      <td>{line.quantity}</td>
                      <td>{money(line.lineTotalVnd)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <strong>
                Đã thu: {money(invoice.receipt?.totalVnd ?? invoice.totalVnd)}
              </strong>
              {invoice.receipt && <p>{invoice.receipt.statusLabel}</p>}
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
