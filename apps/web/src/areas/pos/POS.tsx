import { useCallback, useEffect, useId, useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type {
  CreateInvoiceResponse,
  InvoiceAllocationInput,
  InvoiceCancellationResponse,
  InvoiceCheckoutResponse,
  OrderInvoicesResponse,
  PaymentMethod,
  PendingInvoiceDto,
  PosOverviewResponse,
  StaffDto,
} from '@cafe/contracts';
import {
  ApiFailure,
  apiRequest,
  clearStaffIntent,
  errorMessage,
  money,
  timeAgo,
} from '../../lib/api';
import {
  formatItemStatus,
  formatOrderCode,
  formatPaymentMethod,
} from '../../lib/format';
import { useAction, useResource } from '../../lib/hooks';
import { shakeElement, useTween } from '../../lib/motion';
import { useMenuImageMap } from '../../lib/useMenuImages';
import { useNow } from '../../lib/useNow';
import { useRealtime } from '../../lib/socket';
import { SplitCheckout } from './SplitCheckout';
import { DrinkPhoto } from '../customer/menu-ui';
import { IconCheck, IconPrinter, IconX } from '../../components/Icons';
import { Modal } from '../../components/Modal';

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

export function POS({ staff }: { staff: StaffDto }) {
  const resource = useResource<PosOverviewResponse>(
    '/api/service/pos/overview',
  );
  const menuImages = useMenuImageMap();
  const action = useAction(resource.reload);
  const now = useNow(30_000);
  const [paymentKey] = useState(() => `cafe:last-payment:${staff.id}`);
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
  const cancelFormRef = useRef<HTMLFormElement>(null);
  const rejectFormRef = useRef<HTMLFormElement>(null);
  const [rejection, setRejection] = useState<{
    id: string;
    tableCode: string;
  } | null>(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const rejectionTitleId = useId();
  const [previewOrderId, setPreviewOrderId] = useState<string | null>(null);
  const [previewTimestamp, setPreviewTimestamp] = useState('');
  const [filter, setFilter] = useState<'ALL' | 'PENDING' | 'READY'>('ALL');
  const currentStaff = staff;

  const data = resource.data;
  const pendingList = data?.pendingRequests || [];
  const openOrders = data?.openOrders || [];
  const readyCount = openOrders.reduce(
    (sum, o) => sum + o.items.filter((i) => i.status === 'READY').length,
    0,
  );
  const visibleOrders = openOrders.filter(
    (item) =>
      filter !== 'READY' ||
      item.items.some((line) => line.status === 'READY'),
  );
  const order =
    openOrders.find((item) => item.id === selected) || visibleOrders[0];

  const animatedShiftPaid = useTween(data?.shiftPaidVnd ?? 0, 420);
  const animatedOrderTotal = useTween(order?.totalVnd ?? 0, 340);
  const animatedOrderPaid = useTween(order?.paidVnd ?? 0, 340);
  const animatedOrderRemaining = useTween(order?.remainingVnd ?? 0, 340);

  const activeOrderId = order?.id ?? '';
  useEffect(() => {
    setMethod('CASH');
  }, [activeOrderId]);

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
        const isBusinessConflict =
          error instanceof ApiFailure &&
          error.status === 409 &&
          error.error.code !== 'IDEMPOTENCY_CONFLICT';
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
          ((error.status < 500 && ![401, 409].includes(error.status)) ||
            isBusinessConflict)
        )
          remember(null);
        else if (await recoverInvoice(value)) return;
        throw error;
      }
    }, 'Đã ghi nhận thanh toán.');
  const showInvoices = (orderId: string) =>
    action.run(async () => {
      const result = await apiRequest<OrderInvoicesResponse>(
        `/api/orders/${orderId}/invoices`,
      );
      setPreviewTimestamp(new Date().toLocaleString('vi-VN'));
      setPreviewOrderId(orderId);
      setInvoices(result);
    }, 'Đã tải hóa đơn.');
  const hasMoreReceipts =
    invoices &&
    invoices.paidVnd >
      invoices.invoices.reduce((total, invoice) => total + invoice.totalVnd, 0);
  return (
    <div className="pos-workspace live-pos">
      <div className="pos-bar">
        <div className="pos-bar-inner">
          <div className="pos-bar-tabs" aria-label="Lọc công việc phục vụ">
            <h1 className="pos-bar-heading">
              <span className="pos-rise">
                <span className="pos-rise-inner">Phục vụ · POS</span>
              </span>
            </h1>
            <div className="pos-filter-group">
              {(
                [
                  ['ALL', 'Tất cả', openOrders.length + pendingList.length],
                  ['PENDING', 'Chờ duyệt', pendingList.length],
                  ['READY', 'Chờ giao', readyCount],
                ] as const
              ).map(([value, label, count]) => (
                <button
                  key={value}
                  type="button"
                  className={`pos-bar-tab${filter === value ? ' active' : ''}`}
                  aria-pressed={filter === value}
                  onClick={() => setFilter(value)}
                >
                  <span>{label}</span>
                  <span key={count} className="pos-bar-count pos-pop">
                    {count}
                  </span>
                </button>
              ))}
            </div>
          </div>

          <div className="pos-bar-meta">
            <span
              role="status"
              className={`pos-live-label${live === 'Đã kết nối trực tiếp' ? '' : ' pending'}`}
            >
              <span
                className={`pos-dot ${live === 'Đã kết nối trực tiếp' ? 'green is-pulse' : 'amber'}`}
                aria-hidden="true"
              />
              {live}
            </span>
            <span className="pos-shift-chip">
              <span>Bạn đã thu hôm nay</span>
              <strong className="tabular">{money(animatedShiftPaid)}</strong>
            </span>
          </div>
        </div>
      </div>

      {!data && !resource.error ? (
        <div className="pos-loading-shell">
          <p role="status" className="pos-loading">
            Đang tải dữ liệu phục vụ…
          </p>
          <div className="pos-split pos-skeleton-grid" aria-hidden="true">
            <div className="pos-floor">
              <div className="pos-skeleton-bar pos-shimmer" />
              <div className="pos-table-grid">
                {[0, 1, 2, 3].map((slot) => (
                  <div
                    key={slot}
                    className="pos-skeleton-tile pos-shimmer"
                    style={{ '--d': `${slot * 55}ms` } as CSSProperties}
                  />
                ))}
              </div>
            </div>
            <div className="pos-skeleton-slip pos-shimmer" />
          </div>
        </div>
      ) : (
      <div className={`pos-split${filter === 'READY' ? ' ready-only' : ''}`}>
        <div className="pos-floor">
          {attempt && (attempt.status === 'pending' || !invoices) && (
            <section className="notice amber" role="status">
              <span>
                Đang đối chiếu thanh toán đơn{' '}
                <strong className="mono-code" title={attempt.orderId}>
                  {formatOrderCode(attempt.orderId)}
                </strong>
                . {recoveryError}
              </span>
              <div className="inline-actions">
                <button
                  type="button"
                  className="pos-btn secondary sm"
                  disabled={action.busy}
                  onClick={() => void recoverInvoice(attempt)}
                >
                  Kiểm tra lại hóa đơn
                </button>
                {attempt.status === 'pending' && (
                  <>
                    <button
                      type="button"
                      className="pos-btn primary sm"
                      disabled={action.busy}
                      onClick={() => void collect(attempt)}
                    >
                      Thử lại thanh toán
                    </button>
                    <button
                      type="button"
                      className="pos-btn secondary sm"
                      disabled={action.busy}
                      onClick={() => {
                        remember(null);
                        setRecoveryError('');
                      }}
                    >
                      Bỏ qua đối chiếu
                    </button>
                  </>
                )}
              </div>
            </section>
          )}

          {(resource.error || action.error) && (
            <div className="pos-toast error" role="alert">
              <span>{resource.error || action.error}</span>
              {resource.error && (
                <button
                  type="button"
                  className="pos-btn secondary sm"
                  onClick={() => void resource.reload()}
                >
                  Thử lại
                </button>
              )}
            </div>
          )}
          {action.message && (
            <p role="status" className="pos-toast">
              {action.message}
            </p>
          )}

          {filter !== 'READY' &&
            (pendingList.length === 0 ? (
              <section
                className="pos-section-inline"
                aria-label="Yêu cầu chờ duyệt"
              >
                <h2>Yêu cầu chờ duyệt</h2>
                <p>Không có yêu cầu chờ duyệt.</p>
              </section>
            ) : (
              <section className="pos-section" aria-label="Yêu cầu chờ duyệt">
                <div className="pos-section-head">
                  <h2>Yêu cầu chờ duyệt</h2>
                  <span
                    key={pendingList.length}
                    className="pos-section-count pos-pop tabular"
                  >
                    {pendingList.length} yêu cầu
                  </span>
                </div>
                <div className="pos-queue-list">
                  {pendingList.map((request, index) => (
                    <article
                      className="pos-queue-row"
                      key={request.id}
                      style={
                        { '--d': `${Math.min(index, 6) * 45}ms` } as CSSProperties
                      }
                    >
                      <span className="pos-table-code amber">
                        {request.tableCode}
                      </span>
                      <div className="pos-queue-info">
                        <strong>
                          {request.items
                            .map(
                              (item) =>
                                `${item.name} × ${item.quantity}${item.note ? ` (${item.note})` : ''}`,
                            )
                            .join(', ')}
                        </strong>
                        <span title={request.id}>
                          {formatOrderCode(request.id)} ·{' '}
                          {timeAgo(request.createdAt, now)} ·{' '}
                          {money(request.totalVnd)}
                        </span>
                      </div>
                      <div className="inline-actions">
                        <button
                          type="button"
                          disabled={action.busy}
                          className="pos-btn primary sm"
                          onClick={() =>
                            void mutate(`/api/orders/${request.id}/approve`)
                          }
                        >
                          Duyệt yêu cầu
                        </button>
                        <button
                          type="button"
                          className="pos-btn secondary sm"
                          disabled={action.busy}
                          onClick={() => {
                            action.clear();
                            setRejectionReason('');
                            setRejection({
                              id: request.id,
                              tableCode: request.tableCode,
                            });
                          }}
                        >
                          Từ chối
                        </button>
                      </div>
                    </article>
                  ))}
                </div>
              </section>
            ))}

          {filter !== 'PENDING' && (
            <section className="pos-section" aria-label="Đơn đang phục vụ">
              <div className="pos-section-head">
                <h2>Đơn đang phục vụ</h2>
                <span
                  key={visibleOrders.length}
                  className="pos-section-count pos-pop tabular"
                >
                  {visibleOrders.length} bàn
                </span>
              </div>
              {visibleOrders.length === 0 ? (
                <p className="pos-empty">Chưa có đơn đang phục vụ.</p>
              ) : (
                <div className="pos-table-grid">
                  {visibleOrders.map((item, index) => {
                    const valid = item.items.filter(
                      (l) => !['CANCELLED', 'UNAVAILABLE'].includes(l.status),
                    );
                    const readyItems = valid.filter(
                      (l) => l.status === 'READY',
                    ).length;
                    const servedItems = valid.filter(
                      (l) => l.status === 'SERVED',
                    ).length;
                    const servedPct = valid.length
                      ? Math.round((servedItems / valid.length) * 100)
                      : 0;
                    const isPaymentPending = item.status === 'PAYMENT_PENDING';
                    return (
                      <button
                        type="button"
                        className={`pos-table-tile${order?.id === item.id ? ' selected' : ''}`}
                        key={item.id}
                        style={
                          {
                            '--d': `${Math.min(index, 8) * 35}ms`,
                          } as CSSProperties
                        }
                        onClick={() => {
                          setSelected(item.id);
                          setInvoices(null);
                          setPreviewOrderId(null);
                        }}
                      >
                        <div className="pos-tile-top">
                          <span className="pos-tile-name">
                            {item.tableCode}
                            {(() => {
                              const tableName = data?.tables.find(
                                (table) => table.id === item.tableId,
                              )?.name;
                              return tableName && tableName !== item.tableCode
                                ? ` · ${tableName}`
                                : '';
                            })()}
                          </span>
                          <span
                            key={`${item.status}-${readyItems}`}
                            className={`pos-tile-state pos-pop${isPaymentPending ? ' pending' : readyItems > 0 ? ' ready' : ''}`}
                          >
                            {isPaymentPending
                              ? 'Chờ thanh toán'
                              : readyItems > 0
                                ? `${readyItems} món xong`
                                : 'Đang phục vụ'}
                          </span>
                        </div>
                        <div className="pos-tile-meta">
                          <span>{valid.length} dòng món</span>
                          <span>·</span>
                          <span>
                            Đã giao {servedItems}/{valid.length}
                          </span>
                        </div>
                        <div className="pos-tile-progress" aria-hidden="true">
                          <span
                            className={`pos-tile-progress-fill${readyItems > 0 ? ' is-ready' : ''}`}
                            style={{ width: `${servedPct}%` }}
                          />
                        </div>
                        <div className="pos-tile-foot">
                          <code title={item.id}>{item.id}</code>
                          <strong className="tabular">
                            {money(item.totalVnd)}
                          </strong>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </section>
          )}
        </div>

        <aside className="pos-slip" aria-label="Phiếu bàn đang chọn">
          {order ? (
            <div className="pos-slip-body" key={order.id}>
              <div className="pos-slip-head">
                <div>
                  <h2>
                    {order.tableCode}
                    {(() => {
                      const tableName = data?.tables.find(
                        (table) => table.id === order.tableId,
                      )?.name;
                      return tableName && tableName !== order.tableCode
                        ? ` · ${tableName}`
                        : '';
                    })()}
                  </h2>
                  <div className="pos-slip-sub" title={order.id}>
                    <span
                      className={`pos-slip-state-badge${order.status === 'PAYMENT_PENDING' ? ' is-pending' : ''}`}
                    >
                      {order.status === 'PAYMENT_PENDING'
                        ? 'Chờ thanh toán'
                        : 'Đang phục vụ'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="mono-code">
                      {formatOrderCode(order.id)}
                    </span>
                  </div>
                </div>
                <span className="pos-slip-time">
                  {timeAgo(order.createdAt, now)}
                </span>
              </div>

              <div className="pos-slip-lines">
                {order.items.map((item, index) => {
                  const meta = formatItemStatus(item.status);
                  const struck = item.status === 'CANCELLED';
                  return (
                    <div
                      className={`pos-slip-line${item.status === 'READY' ? ' is-ready' : ''}`}
                      key={item.id}
                      style={
                        { '--d': `${Math.min(index, 8) * 30}ms` } as CSSProperties
                      }
                    >
                      <DrinkPhoto
                        name={item.name}
                        imageUrl={menuImages.get(item.menuItemId)}
                        sizeClass="is-order"
                        dim={struck}
                      />
                      <div className="pos-slip-desc">
                        <div className="pos-slip-title-row">
                          <span className="pos-slip-qty">{item.quantity}×</span>
                          <div
                            className={`pos-slip-name${struck ? ' struck' : ''}`}
                          >
                            {item.name}
                          </div>
                        </div>
                        <div className="pos-slip-note">
                          <span
                            key={item.status}
                            data-status={item.status}
                            className={`status-pill ${meta.tone} pos-pop`}
                          >
                            {item.status === 'UNAVAILABLE'
                              ? 'Chờ khách xác nhận hủy'
                              : meta.label}
                          </span>
                          {item.note && (
                            <>
                              <span>·</span>
                              <span>{item.note}</span>
                            </>
                          )}
                          {item.unavailableReason && (
                            <>
                              <span>·</span>
                              <span>{item.unavailableReason}</span>
                            </>
                          )}
                          {item.status !== 'CANCELLED' && (
                            <>
                              <span>·</span>
                              <span>
                                Đã trả {item.paidQuantity}/{item.quantity}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="pos-slip-right">
                        <span
                          className={`pos-slip-price${struck ? ' struck' : ''}`}
                        >
                          {money(item.unitPriceVnd * item.quantity)}
                        </span>
                        {item.status === 'READY' && (
                          <button
                            type="button"
                            className="pos-inline-action"
                            disabled={action.busy}
                            onClick={() =>
                              void mutate(`/api/order-items/${item.id}/served`)
                            }
                          >
                            <IconCheck size={13} /> Xác nhận giao
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="pos-slip-foot">
                <div className="pos-slip-totals">
                  <div>
                    <span>Tổng đơn</span>
                    <span className="tabular">{money(animatedOrderTotal)}</span>
                  </div>
                  <div>
                    <span>Đã thu</span>
                    <span className="tabular">{money(animatedOrderPaid)}</span>
                  </div>
                  <div className="pos-slip-due">
                    <span>Còn lại</span>
                    <strong className="tabular">
                      {money(animatedOrderRemaining)}
                    </strong>
                  </div>
                </div>

                {hasUnresolvedItems && (
                  <p
                    id={pendingCancellationId}
                    className="notice amber"
                    role="status"
                  >
                    Chờ khách xác nhận hủy món không thể phục vụ.
                  </p>
                )}

                {checkoutOrderId && (
                  <p className="notice amber" role="status">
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
                    {pendingInvoice.allocations.map((line) => {
                      const matched = order.items.find(
                        (item) => item.id === line.orderItemId,
                      );
                      return (
                        <li className="pos-pending-line-row" key={line.id}>
                          <DrinkPhoto
                            name={line.itemName}
                            imageUrl={
                              matched
                                ? menuImages.get(matched.menuItemId)
                                : undefined
                            }
                            sizeClass="is-order"
                          />
                          <span>
                            {line.itemName} × {line.quantity} ·{' '}
                            {money(line.lineTotalVnd)}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}

                {checkoutOrderId && checkoutError && (
                  <div role="alert" className="notice error">
                    <p>{checkoutError}</p>
                    <button
                      type="button"
                      className="pos-btn secondary sm"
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
                    <p id={pendingDeliveryId} className="pos-pay-hint">
                      Chốt toàn bộ sau khi giao đủ món.
                    </p>
                  )}

                <label className="drawer-field">
                  <span>Phương thức</span>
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
                <div className="pos-pay-actions">
                  <button
                    type="button"
                    className="pos-btn secondary lg"
                    disabled={action.busy}
                    onClick={() => void showInvoices(order.id)}
                  >
                    <IconPrinter size={15} /> Xem hóa đơn
                  </button>
                  <button
                    type="button"
                    className="pos-btn primary lg flex-1"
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
                    <IconCheck size={15} /> Chốt hóa đơn
                  </button>
                </div>

                {pendingInvoice && (
                  <div className="pos-pay-actions">
                    <button
                      type="button"
                      className="pos-btn primary lg flex-1"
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
                      <IconCheck size={15} /> Xác nhận đã thu
                    </button>
                    <button
                      type="button"
                      className="pos-btn secondary lg"
                      disabled={action.busy}
                      onClick={() => {
                        setCancelling(pendingInvoice.id);
                        setCancelReason('');
                      }}
                    >
                      Hủy hóa đơn chờ
                    </button>
                  </div>
                )}

                {pendingInvoice && cancelling === pendingInvoice.id && (
                  <form
                    ref={cancelFormRef}
                    className="pos-cancel-form"
                    onSubmit={(event) => {
                      event.preventDefault();
                      if (!cancelReason.trim()) {
                        shakeElement(cancelFormRef.current);
                        return;
                      }
                      void cancelCheckout(pendingInvoice.id);
                    }}
                  >
                    <label className="drawer-field">
                      <span>Lý do hủy hóa đơn</span>
                      <input
                        required
                        maxLength={1000}
                        placeholder="Nhập lý do mở lại đơn…"
                        value={cancelReason}
                        onChange={(event) =>
                          setCancelReason(event.target.value)
                        }
                      />
                    </label>
                    <div className="pos-pay-actions">
                      <button
                        type="submit"
                        className="pos-btn primary"
                        disabled={action.busy || !cancelReason.trim()}
                      >
                        Xác nhận hủy hóa đơn
                      </button>
                      <button
                        type="button"
                        className="pos-btn secondary"
                        disabled={action.busy}
                        onClick={() => setCancelling('')}
                      >
                        Quay lại
                      </button>
                    </div>
                  </form>
                )}

                <button
                  type="button"
                  className="pos-btn secondary full"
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
              </div>
            </div>
          ) : (
            <div className="pos-empty">
              Chọn một bàn bên trái để xem chi tiết phiếu và thanh toán.
            </div>
          )}
        </aside>
      </div>
      )}

      {rejection && (
        <Modal
          titleId={rejectionTitleId}
          className="pos-reject-dialog"
          surfaceClassName="pos-reject-surface"
          onClose={() => {
            if (!action.busy) setRejection(null);
          }}
        >
          <span className="pos-sheet-handle" aria-hidden="true" />
          <div className="pos-dialog-head">
            <h2 id={rejectionTitleId}>Từ chối yêu cầu · {rejection.tableCode}</h2>
            <button
              type="button"
              className="receipt-close-x"
              disabled={action.busy}
              aria-label="Đóng hộp thoại từ chối"
              onClick={() => setRejection(null)}
            >
              <IconX size={17} />
            </button>
          </div>
          <form
            ref={rejectFormRef}
            className="pos-reject-form"
            onSubmit={(event) => {
              event.preventDefault();
              if (!rejectionReason.trim()) {
                shakeElement(rejectFormRef.current);
                return;
              }
              void action.run(async () => {
                await apiRequest(`/api/orders/${rejection.id}/cancel`, {
                  method: 'POST',
                  body: JSON.stringify({ reason: rejectionReason.trim() }),
                });
                setRejection(null);
              }, 'Đã từ chối yêu cầu và gửi lý do cho khách.');
            }}
          >
            <label className="drawer-field">
              <span>Lý do từ chối</span>
              <input
                required
                maxLength={1000}
                disabled={action.busy}
                placeholder="Ví dụ: Quán tạm hết nguyên liệu…"
                value={rejectionReason}
                onChange={(event) => setRejectionReason(event.target.value)}
              />
            </label>
            {action.error && (
              <p className="notice error" role="alert">
                {action.error}
              </p>
            )}
            <div className="inline-actions pos-dialog-actions">
              <button
                type="button"
                className="pos-btn secondary"
                disabled={action.busy}
                onClick={() => setRejection(null)}
              >
                Quay lại
              </button>
              <button
                type="submit"
                className="pos-btn primary"
                disabled={action.busy || !rejectionReason.trim()}
              >
                {action.busy ? 'Đang gửi…' : 'Xác nhận từ chối'}
              </button>
            </div>
          </form>
        </Modal>
      )}

      {invoices && (() => {
        const isPaidReceipt = invoices.invoices.length > 0;
        const previewOrder =
          openOrders.find((o) => o.id === (previewOrderId ?? invoices.orderId)) ||
          (order?.id === invoices.orderId ? order : undefined);
        const previewTableName =
          data?.tables.find((table) => table.id === previewOrder?.tableId)
            ?.name ??
          previewOrder?.tableCode ??
          'Tại quầy';
        const proformaLines = previewOrder
          ? previewOrder.items
              .filter(
                (line) => !['CANCELLED', 'UNAVAILABLE'].includes(line.status),
              )
              .map((line) => ({
                id: line.id,
                name: line.name,
                quantity: line.quantity,
                lineTotalVnd: line.unitPriceVnd * line.quantity,
              }))
          : [];
        const receiptEntries = isPaidReceipt
          ? invoices.invoices.map((invoice) => ({
              key: invoice.id,
              txCode: formatOrderCode(invoice.receipt?.txCode ?? invoice.id),
              orderId: formatOrderCode(invoices.orderId),
              tableName: invoice.receipt?.tableName ?? previewTableName,
              cashierName:
                invoice.receipt?.cashierName ??
                currentStaff?.fullName ??
                'Thu ngân G18',
              printedAt: new Date(invoice.paidAt).toLocaleString('vi-VN'),
              paymentMethod: formatPaymentMethod(invoice.paymentMethod),
              statusLabel: invoice.receipt?.statusLabel ?? 'Đã thanh toán đủ',
              subtotalVnd: invoice.receipt?.subtotalVnd ?? invoice.totalVnd,
              taxVnd: invoice.receipt?.taxVnd ?? 0,
              totalVnd: invoice.receipt?.totalVnd ?? invoice.totalVnd,
              lines: invoice.allocations.map((line) => ({
                id: line.id,
                name: line.itemName,
                quantity: line.quantity,
                lineTotalVnd: line.lineTotalVnd,
              })),
            }))
          : previewOrder && proformaLines.length > 0
            ? [
                {
                  key: `proforma-${previewOrder.id}`,
                  txCode: formatOrderCode(previewOrder.id),
                  orderId: formatOrderCode(previewOrder.id),
                  tableName: previewTableName,
                  cashierName: currentStaff?.fullName ?? 'Thu ngân G18',
                  printedAt:
                    previewTimestamp || new Date().toLocaleString('vi-VN'),
                  paymentMethod: formatPaymentMethod(method),
                  statusLabel: 'Phiếu tạm tính (chưa thu tiền)',
                  subtotalVnd: previewOrder.totalVnd,
                  taxVnd: 0,
                  totalVnd: previewOrder.totalVnd,
                  lines: proformaLines,
                },
              ]
            : [];

        const closeReceipt = () => {
          const closingOrderId = invoices.orderId;
          setInvoices(null);
          setPreviewOrderId(null);
          if (
            attempt?.orderId === closingOrderId &&
            attempt.status === 'paid'
          ) {
            remember(null);
          }
        };

        const receiptHeading = isPaidReceipt
          ? 'Hóa đơn đã thu'
          : 'Phiếu tạm tính';

        return (
          <Modal
            titleId="receipt-modal-title"
            onClose={closeReceipt}
            className="receipt-dialog"
            surfaceClassName="receipt-surface"
          >
            <section
              className="receipt-invoices"
              aria-label={receiptHeading}
            >
              <div className="receipt-modal">
                <span className="pos-sheet-handle" aria-hidden="true" />
                <div className="receipt-invoices-head">
                  <h2 id="receipt-modal-title">{receiptHeading}</h2>
                  <button
                    type="button"
                    className="receipt-close-x"
                    onClick={closeReceipt}
                    aria-label="Đóng cửa sổ hóa đơn"
                  >
                    <IconX size={17} />
                  </button>
                </div>

                {invoices.remainingVnd > 0 && isPaidReceipt && (
                  <p className="pos-pay-hint">
                    Tổng đã thu {money(invoices.paidVnd)} · Còn lại{' '}
                    {money(invoices.remainingVnd)}
                  </p>
                )}

                {invoices.cancelledInvoices.map((invoice) => (
                  <p className="pos-pay-hint" key={invoice.id}>
                    Hóa đơn đã hủy · {money(invoice.totalVnd)} ·{' '}
                    {invoice.reason}
                  </p>
                ))}

                {receiptEntries.length === 0 ? (
                  <p className="pos-empty">Đơn này chưa có món hợp lệ để in.</p>
                ) : (
                  <div className="receipt-scroll">
                    {receiptEntries.map((entry) => (
                      <article className="thermal-receipt" key={entry.key}>
                        <div className="receipt-logo-wrap">
                          <img
                            src="/logos/logo_2.jpg"
                            alt="G18. CAFÉ"
                            width={76}
                            height={76}
                            className="receipt-logo"
                          />
                        </div>

                        <div className="receipt-store">
                          <strong>G18. CAFÉ</strong>
                          <span>227 Nguyễn Văn Cừ, P.4, Q.5</span>
                          <span>TP. Hồ Chí Minh</span>
                          <span>(028) 3835 4266</span>
                        </div>

                        <div className="receipt-sep double" />
                        <div className="receipt-date">{entry.printedAt}</div>
                        <div className="receipt-sep single" />

                        <div className="receipt-meta">
                          <div>
                            <span>Bàn</span>
                            <span>{entry.tableName}</span>
                          </div>
                          <div>
                            <span>Thu ngân</span>
                            <span>{entry.cashierName}</span>
                          </div>
                          <div>
                            <span>Quầy</span>
                            <span>POS-01</span>
                          </div>
                          <div>
                            <span>Mã GD #</span>
                            <span>{entry.txCode}</span>
                          </div>
                        </div>

                        <div className="receipt-sep single" />

                        <table className="receipt-table">
                          <thead>
                            <tr>
                              <th>Món</th>
                              <th>SL</th>
                              <th>Thành tiền</th>
                            </tr>
                          </thead>
                          <tbody>
                            {entry.lines.map((line) => (
                              <tr key={line.id}>
                                <td>{line.name}</td>
                                <td>{line.quantity}</td>
                                <td>{money(line.lineTotalVnd)}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>

                        <div className="receipt-sep single" />

                        <div className="receipt-totals">
                          <div>
                            <span>Tạm tính</span>
                            <span>{money(entry.subtotalVnd)}</span>
                          </div>
                          <div>
                            <span>Thuế VAT</span>
                            <span>{money(entry.taxVnd)}</span>
                          </div>
                          <div className="receipt-grand">
                            <span>{isPaidReceipt ? 'Tổng' : 'Tổng cộng'}</span>
                            <strong>
                              {isPaidReceipt
                                ? `Đã thu: ${money(entry.totalVnd)}`
                                : money(entry.totalVnd)}
                            </strong>
                          </div>
                        </div>

                        <div className="receipt-sep double" />

                        <div className="receipt-payment">
                          <div>
                            <span>Phương thức</span>
                            <span>{entry.paymentMethod}</span>
                          </div>
                          <div>
                            <span>Mã đơn</span>
                            <span>{entry.orderId}</span>
                          </div>
                          <div>
                            <span>Trạng thái</span>
                            <span>{entry.statusLabel}</span>
                          </div>
                        </div>

                        <div className="receipt-sep double" />

                        <div className="receipt-footer">
                          <strong>THÀNH VIÊN G18. CAFÉ</strong>
                          <span>Cảm ơn bạn đã ghé quán!</span>
                          <span className="receipt-footer-gap">
                            Chia sẻ trải nghiệm của bạn tại:
                          </span>
                          <span>g18cafe.vn/feedback</span>
                        </div>

                        <div className="receipt-sep single" />
                      </article>
                    ))}
                  </div>
                )}

                <div className="receipt-modal-actions">
                  {hasMoreReceipts && (
                    <button
                      type="button"
                      className="pos-btn secondary"
                      disabled={action.busy}
                      onClick={() => void showInvoices(invoices.orderId)}
                    >
                      Xem lịch sử hóa đơn
                    </button>
                  )}
                  <button
                    type="button"
                    className="pos-btn secondary"
                    onClick={closeReceipt}
                  >
                    Đóng hóa đơn
                  </button>
                  <button
                    type="button"
                    className="pos-btn primary"
                    disabled={receiptEntries.length === 0}
                    onClick={() => window.print()}
                  >
                    <IconPrinter size={15} /> In hóa đơn
                  </button>
                </div>
              </div>
            </section>
          </Modal>
        );
      })()}
    </div>
  );
}
