import { useCallback, useEffect, useRef, useState } from 'react';
import type {
  CreateInvoiceResponse,
  OrderInvoicesResponse,
  PaymentMethod,
  PosOverviewResponse,
} from '@cafe/contracts';
import {
  ApiFailure,
  apiRequest,
  errorMessage,
  getStaff,
  money,
  timeAgo,
} from '../../lib/api';
import {
  formatItemStatus,
  formatOrderCode,
  formatPaymentMethod,
} from '../../lib/format';
import { useAction, useResource } from '../../lib/hooks';
import { useNow } from '../../lib/useNow';
import { useRealtime } from '../../lib/socket';
import { IconCheck, IconPrinter, IconX } from '../../components/Icons';
import { Modal } from '../../components/Modal';

interface PaymentAttempt {
  orderId: string;
  paymentMethod: PaymentMethod;
  status: 'pending' | 'paid';
}

function readPayment(key: string): PaymentAttempt | null {
  try {
    const value = JSON.parse(sessionStorage.getItem(key) || 'null');
    return value &&
      typeof value.orderId === 'string' &&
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
  const now = useNow(30_000);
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
          current.paymentMethod !== value.paymentMethod
        )
          return false;
        if (!result.invoices.length) {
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
    if (attempt?.status === 'pending') void recoverInvoice(attempt);
  });

  const [selected, setSelected] = useState('');
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [invoices, setInvoices] = useState<OrderInvoicesResponse | null>(null);
  const [previewOrderId, setPreviewOrderId] = useState<string | null>(null);
  const [previewTimestamp, setPreviewTimestamp] = useState('');
  const [filter, setFilter] = useState<'ALL' | 'PENDING' | 'READY'>('ALL');
  const currentStaff = getStaff();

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

  const activeOrderId = order?.id ?? '';
  useEffect(() => {
    setMethod('CASH');
  }, [activeOrderId]);

  const mutate = (path: string, body: object = {}) =>
    action.run(() =>
      apiRequest(path, { method: 'POST', body: JSON.stringify(body) }),
    );

  const collect = (value: PaymentAttempt) =>
    action.run(async () => {
      remember({ ...value, status: 'pending' });
      setRecoveryError('');
      try {
        const result = await apiRequest<CreateInvoiceResponse>(
          '/api/invoices',
          {
            method: 'POST',
            body: JSON.stringify({
              orderId: value.orderId,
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
        });
        remember({ ...value, status: 'paid' });
      } catch (error) {
        const isBusinessConflict =
          error instanceof ApiFailure &&
          error.status === 409 &&
          error.error.code !== 'IDEMPOTENCY_CONFLICT';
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

  const hasUnservedItems = Boolean(
    order?.items.some(
      (item) => !['CANCELLED', 'UNAVAILABLE', 'SERVED'].includes(item.status),
    ),
  );
  const canPayOrder =
    !!order &&
    !action.busy &&
    attempt?.status !== 'pending' &&
    order.paidVnd === 0 &&
    order.totalVnd > 0 &&
    !hasUnservedItems;

  const payDisabledReason = !order
    ? ''
    : attempt?.status === 'pending'
      ? 'Đang có giao dịch chờ đối chiếu ở phía trên.'
      : order.paidVnd > 0
        ? 'Đơn đã phát sinh thanh toán.'
        : order.totalVnd === 0
          ? 'Đơn hiện không có món tính tiền.'
          : hasUnservedItems
            ? 'Cần xác nhận giao đủ các món trước khi thanh toán.'
            : '';

  const canCloseEmpty =
    !!order &&
    !action.busy &&
    !order.items.some(
      (item) => !['CANCELLED', 'UNAVAILABLE'].includes(item.status),
    );

  return (
    <div className="pos-workspace live-pos">
      <div className="pos-bar">
        <div className="pos-bar-inner">
          <div className="pos-bar-tabs" aria-label="Lọc công việc phục vụ">
            <h1 className="pos-bar-heading">Phục vụ · POS</h1>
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
                {label} <span className="pos-bar-count">{count}</span>
              </button>
            ))}
          </div>

          <div className="pos-bar-meta">
            <span
              role="status"
              className={`pos-live-label${live === 'Đã kết nối trực tiếp' ? '' : ' pending'}`}
            >
              <span
                className={`pos-dot ${live === 'Đã kết nối trực tiếp' ? 'green' : 'amber'}`}
                aria-hidden="true"
              />
              {live}
            </span>
            <span>·</span>
            <span>Bạn đã thu hôm nay</span>
            <strong className="tabular">{money(data?.shiftPaidVnd ?? 0)}</strong>
          </div>
        </div>
      </div>

      {!data && !resource.error ? (
        <p role="status" className="pos-loading">
          Đang tải dữ liệu phục vụ…
        </p>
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
                  <span className="tabular">{pendingList.length} yêu cầu</span>
                </div>
                <div className="pos-queue-list">
                  {pendingList.map((request) => (
                    <article className="pos-queue-row" key={request.id}>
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
                          onClick={() =>
                            void mutate(`/api/orders/${request.id}/cancel`)
                          }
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
                <span className="tabular">{visibleOrders.length} bàn</span>
              </div>
              {visibleOrders.length === 0 ? (
                <p className="pos-empty">Chưa có đơn đang phục vụ.</p>
              ) : (
                <div className="pos-table-grid">
                  {visibleOrders.map((item) => {
                    const valid = item.items.filter(
                      (l) => !['CANCELLED', 'UNAVAILABLE'].includes(l.status),
                    );
                    const readyItems = valid.filter(
                      (l) => l.status === 'READY',
                    ).length;
                    const servedItems = valid.filter(
                      (l) => l.status === 'SERVED',
                    ).length;
                    return (
                      <button
                        type="button"
                        className={`pos-table-tile${order?.id === item.id ? ' selected' : ''}`}
                        key={item.id}
                        onClick={() => {
                          setSelected(item.id);
                          setInvoices(null);
                          setPreviewOrderId(null);
                        }}
                      >
                        <div className="pos-tile-top">
                          <span className="pos-tile-name">
                            {data?.tables.find(
                              (table) => table.id === item.tableId,
                            )?.name ?? item.tableCode}
                          </span>
                          <span
                            className={`pos-tile-state${readyItems > 0 ? ' ready' : ''}`}
                          >
                            {readyItems > 0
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
                        <div className="pos-tile-foot">
                          <code title={item.id}>{formatOrderCode(item.id)}</code>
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
            <>
              <div className="pos-slip-head">
                <div>
                  <h2>
                    {data?.tables.find((table) => table.id === order.tableId)
                      ?.name ?? order.tableCode}
                  </h2>
                  <div className="pos-slip-sub" title={order.id}>
                    Đang phục vụ · {formatOrderCode(order.id)}
                  </div>
                </div>
                <span className="pos-slip-time">
                  {timeAgo(order.createdAt, now)}
                </span>
              </div>

              <div className="pos-slip-lines">
                {order.items.map((item) => {
                  const meta = formatItemStatus(item.status);
                  const struck = ['CANCELLED', 'UNAVAILABLE'].includes(
                    item.status,
                  );
                  return (
                    <div className="pos-slip-line" key={item.id}>
                      <span className="pos-slip-qty">{item.quantity}×</span>
                      <div className="pos-slip-desc">
                        <div
                          className={`pos-slip-name${struck ? ' struck' : ''}`}
                        >
                          {item.name}
                        </div>
                        <div className="pos-slip-note">
                          <span className={`status-pill ${meta.tone}`}>
                            {meta.label}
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
                            Xác nhận giao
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
                    <span className="tabular">{money(order.totalVnd)}</span>
                  </div>
                  {order.paidVnd > 0 && (
                    <div>
                      <span>Đã thu</span>
                      <span className="tabular">{money(order.paidVnd)}</span>
                    </div>
                  )}
                  <div className="pos-slip-due">
                    <span>Còn lại</span>
                    <strong className="tabular">
                      {money(order.remainingVnd)}
                    </strong>
                  </div>
                </div>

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
                    onClick={() => {
                      if (order.paidVnd === 0) {
                        setPreviewTimestamp(new Date().toLocaleString('vi-VN'));
                        setPreviewOrderId(order.id);
                        setInvoices({
                          orderId: order.id,
                          totalVnd: order.totalVnd,
                          paidVnd: order.paidVnd,
                          remainingVnd: order.remainingVnd,
                          invoices: [],
                        });
                        return;
                      }
                      void action.run(async () => {
                        const result = await apiRequest<OrderInvoicesResponse>(
                          `/api/orders/${order.id}/invoices`,
                        );
                        setPreviewTimestamp(new Date().toLocaleString('vi-VN'));
                        setInvoices(result);
                        setPreviewOrderId(order.id);
                      }, 'Đã mở xem trước hóa đơn.');
                    }}
                  >
                    <IconPrinter size={15} /> Xem hóa đơn
                  </button>
                  <button
                    type="button"
                    className="pos-btn primary lg flex-1"
                    disabled={!canPayOrder}
                    title={payDisabledReason || undefined}
                    onClick={() =>
                      void collect({
                        orderId: order.id,
                        paymentMethod: method,
                        status: 'pending',
                      })
                    }
                  >
                    <IconCheck size={15} /> Thanh toán toàn bộ
                  </button>
                </div>

                {!canPayOrder && payDisabledReason && (
                  <p className="pos-pay-hint">{payDisabledReason}</p>
                )}

                {canCloseEmpty && (
                  <button
                    type="button"
                    className="pos-btn secondary full"
                    onClick={() =>
                      void mutate(`/api/sessions/${order.sessionId}/close-empty`)
                    }
                  >
                    Đóng lượt không có món tính tiền
                  </button>
                )}
              </div>
            </>
          ) : (
            <div className="pos-empty">
              Chọn một bàn bên trái để xem chi tiết phiếu và thanh toán.
            </div>
          )}
        </aside>
      </div>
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
              statusLabel: 'Đã thanh toán đủ',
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
                            <span>Tổng cộng</span>
                            <strong>{money(entry.totalVnd)}</strong>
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
