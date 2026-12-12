import { useMemo, useState } from 'react';
import {
  IconBanknote,
  IconCheck,
  IconCreditCard,
  IconPrinter,
  IconX,
} from '../../components/Icons';
import { apiRequest, money, timeAgo, updateOrders, useLiveUpdates, useOrders, type Progress } from '../../lib/demo';

interface ReceiptData {
  txCode: string;
  orderId: string;
  table: string;
  printedAt: string;
  cashier: string;
  method: 'CASH' | 'TRANSFER';
  statusLabel: string;
  lines: Array<{ name: string; qty: number; amount: number }>;
  subtotal: number;
  tax: number;
  total: number;
  charged: number;
}

type PosFilter = 'ALL' | 'PENDING' | 'READY';

function statusMeta(status: Progress): { label: string; tone: 'amber' | 'blue' | 'green' | 'muted' | 'red' } {
  switch (status) {
    case 'CONFIRMED':
      return { label: 'Chờ pha', tone: 'amber' };
    case 'PREPARING':
      return { label: 'Đang pha', tone: 'blue' };
    case 'READY':
      return { label: 'Đã xong', tone: 'green' };
    case 'SERVED':
      return { label: 'Đã giao', tone: 'muted' };
    case 'UNAVAILABLE':
      return { label: 'Hết món', tone: 'red' };
    default:
      return { label: 'Đã hủy', tone: 'red' };
  }
}

function shortTableCode(table: string): string {
  const digits = table.replace(/[^0-9]/g, '');
  return digits ? `B${digits.padStart(2, '0')}` : table;
}

function formatNow(): string {
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).format(new Date());
}

export function POS() {
  useLiveUpdates();
  const orders = useOrders();
  const [filter, setFilter] = useState<PosFilter>('ALL');
  const [selected, setSelected] = useState('ORD-1024');
  const [method, setMethod] = useState<'CASH' | 'TRANSFER'>('CASH');
  const [message, setMessage] = useState('');
  const [receipt, setReceipt] = useState<ReceiptData | null>(null);

  const active = orders.find((o) => o.id === selected) || orders[0];
  const pending = orders.filter((o) => o.status === 'PENDING');
  const ready = orders.flatMap((o) => o.lines.filter((l) => l.status === 'READY').map((l) => ({ ...l, order: o })));

  const shiftPaidTotal = useMemo(
    () =>
      orders.reduce(
        (acc, o) => acc + o.lines.reduce((s, l) => s + l.paidQty * l.price, 0),
        0,
      ),
    [orders],
  );

  const visibleOrders = useMemo(() => {
    if (filter === 'PENDING') return pending;
    if (filter === 'READY') return orders.filter((o) => o.lines.some((l) => l.status === 'READY'));
    return orders;
  }, [orders, pending, filter]);

  const isBillable = (status: Progress) => status !== 'CANCELLED' && status !== 'UNAVAILABLE';
  const activeValidLines = active?.lines.filter((l) => isBillable(l.status)) ?? [];
  const total = activeValidLines.reduce((sum, l) => sum + l.qty * l.price, 0);
  const paid = active?.lines.reduce((sum, l) => sum + l.paidQty * l.price, 0) || 0;
  const payable = activeValidLines.reduce((sum, l) => sum + Math.max(0, l.qty - l.paidQty) * l.price, 0);
  const allServed = activeValidLines.length > 0 && activeValidLines.every((l) => l.status === 'SERVED');
  const canCollect = !!active && active.status !== 'PAID' && active.status !== 'PENDING' && allServed && payable > 0;

  const approve = (id: string) => {
    void apiRequest(`/api/orders/${id}/approve`, { method: 'POST' }).catch(() => undefined);
    updateOrders((all) =>
      all.map((o) =>
        o.id === id ? { ...o, status: 'OPEN', lines: o.lines.map((l) => ({ ...l, status: 'CONFIRMED' as const })) } : o,
      ),
    );
    setSelected(id);
    setMessage(`Đã duyệt đơn ${id} và chuyển sang quầy pha chế.`);
  };

  const markServed = (orderId: string, lineId: string) => {
    void apiRequest(`/api/order-items/${lineId}/served`, { method: 'POST' }).catch(() => undefined);
    updateOrders((all) =>
      all.map((o) =>
        o.id !== orderId ? o : { ...o, lines: o.lines.map((l) => (l.id === lineId ? { ...l, status: 'SERVED' } : l)) },
      ),
    );
    setSelected(orderId);
    setMessage('Đã xác nhận giao món tại bàn.');
  };

  const collect = () => {
    if (!active || !canCollect) return;
    const allocations = activeValidLines
      .filter((l) => l.qty > l.paidQty)
      .map((l) => ({ itemId: l.id, quantity: l.qty - l.paidQty }));
    void apiRequest('/api/invoices', {
      method: 'POST',
      body: JSON.stringify({ orderId: active.id, method, allocations }),
    }).catch(() => undefined);
    const updated = active.lines.map((l) =>
      !isBillable(l.status) ? l : { ...l, paidQty: l.qty },
    );
    updateOrders((all) =>
      all.map((o) => (o.id === active.id ? { ...o, lines: updated, status: 'PAID' } : o)),
    );
    const collectedLines = activeValidLines.map((l) => ({
      name: l.name,
      qty: l.qty,
      amount: l.qty * l.price,
    }));
    setMessage(
      `Đã thanh toán đủ ${money(payable)} (${method === 'CASH' ? 'Tiền mặt' : 'Chuyển khoản'}) cho đơn ${active.id}.`,
    );
    setReceipt({
      txCode: `INV-${Date.now().toString().slice(-6)}`,
      orderId: active.id,
      table: active.table,
      printedAt: formatNow(),
      cashier: 'Từ Quốc Nghĩa',
      method,
      statusLabel: 'Đã thanh toán đủ',
      lines: collectedLines,
      subtotal: total,
      tax: 0,
      total,
      charged: total,
    });
  };

  const openOrderReceipt = () => {
    if (!active) return;
    setReceipt({
      txCode: active.id.replace(/[^0-9]/g, '').padStart(6, '0'),
      orderId: active.id,
      table: active.table,
      printedAt: formatNow(),
      cashier: 'Từ Quốc Nghĩa',
      method,
      statusLabel: active.status === 'PAID' ? 'Đã thanh toán đủ' : 'Phiếu tạm tính',
      lines: activeValidLines.map((l) => ({ name: l.name, qty: l.qty, amount: l.qty * l.price })),
      subtotal: total,
      tax: 0,
      total,
      charged: paid > 0 ? paid : total,
    });
  };

  const showPendingQueue = filter !== 'READY' && pending.length > 0;
  const showReadyQueue = filter !== 'PENDING' && ready.length > 0;

  return (
    <div className="pos-workspace">
      {/* Compact 48px Operational Strip */}
      <div className="pos-bar">
        <div className="pos-bar-tabs" role="tablist" aria-label="Lọc trạng thái phục vụ">
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'ALL'}
            className={`pos-bar-tab${filter === 'ALL' ? ' active' : ''}`}
            onClick={() => setFilter('ALL')}
          >
            Tất cả bàn <span className="pos-bar-count">{orders.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'PENDING'}
            className={`pos-bar-tab${filter === 'PENDING' ? ' active' : ''}`}
            onClick={() => setFilter('PENDING')}
          >
            <span className="pos-dot amber" />
            Chờ duyệt <span className="pos-bar-count">{pending.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'READY'}
            className={`pos-bar-tab${filter === 'READY' ? ' active' : ''}`}
            onClick={() => setFilter('READY')}
          >
            <span className="pos-dot green" />
            Chờ giao <span className="pos-bar-count">{ready.length}</span>
          </button>
        </div>

        <div className="pos-bar-meta">
          <span>Đã thu trong ca</span>
          <strong className="tabular">{money(shiftPaidTotal)}</strong>
        </div>
      </div>

      {/* Main Split Workspace: Left Floor & Queue | Right Register Slip */}
      <div className="pos-split">
        <div className="pos-floor">
          {message && (
            <div className="pos-toast" role="status">
              <span>{message}</span>
              <button type="button" className="pos-toast-close" onClick={() => setMessage('')} aria-label="Đóng thông báo">
                <IconX size={15} />
              </button>
            </div>
          )}

          {(showPendingQueue || showReadyQueue) && (
            <section className="pos-section" aria-label="Cần xử lý ngay">
              <div className="pos-section-head">
                <h2>Cần xử lý ngay</h2>
                <span className="tabular">
                  {(showPendingQueue ? pending.length : 0) + (showReadyQueue ? ready.length : 0)} việc
                </span>
              </div>

              <div className="pos-queue-list">
                {showPendingQueue &&
                  pending.map((o) => (
                    <div className="pos-queue-row" key={o.id}>
                      <span className="pos-table-code amber">{shortTableCode(o.table)}</span>
                      <div className="pos-queue-info" onClick={() => setSelected(o.id)}>
                        <strong>{o.lines.map((l) => `${l.qty}× ${l.name}`).join(', ')}</strong>
                        <span>
                          Chờ duyệt · {o.id} · {timeAgo(o.createdAt)}
                        </span>
                      </div>
                      <button type="button" className="pos-btn primary" onClick={() => approve(o.id)}>
                        Duyệt
                      </button>
                    </div>
                  ))}

                {showReadyQueue &&
                  ready.map((l) => (
                    <div className="pos-queue-row" key={l.id}>
                      <span className="pos-table-code green">{shortTableCode(l.order.table)}</span>
                      <div className="pos-queue-info" onClick={() => setSelected(l.order.id)}>
                        <strong>
                          {l.qty}× {l.name}
                        </strong>
                        <span>Đã pha xong · {l.order.id}</span>
                      </div>
                      <button
                        type="button"
                        className="pos-btn secondary"
                        onClick={() => markServed(l.order.id, l.id)}
                      >
                        Đã giao
                      </button>
                    </div>
                  ))}
              </div>
            </section>
          )}

          <section className="pos-section" aria-label="Danh sách bàn">
            <div className="pos-section-head">
              <h2>
                {filter === 'PENDING'
                  ? 'Bàn chờ duyệt'
                  : filter === 'READY'
                    ? 'Bàn có món chờ giao'
                    : 'Danh sách bàn'}
              </h2>
              <span className="tabular">{visibleOrders.length} đơn</span>
            </div>

            {visibleOrders.length === 0 ? (
              <div className="pos-empty">Không có bàn nào trong mục này.</div>
            ) : (
              <div className="pos-table-grid">
                {visibleOrders.map((o) => {
                  const validLines = o.lines.filter((l) => isBillable(l.status));
                  const orderTotal = validLines.reduce((s, l) => s + l.qty * l.price, 0);
                  const readyCount = validLines.filter((l) => l.status === 'READY').length;
                  const servedCount = validLines.filter((l) => l.status === 'SERVED').length;
                  const isSelected = active?.id === o.id;

                  const stateLabel =
                    o.status === 'PENDING'
                      ? 'Chờ duyệt'
                      : o.status === 'PAID'
                        ? 'Đã thanh toán'
                        : o.status === 'CANCELLED'
                          ? 'Đã hủy'
                          : readyCount > 0
                            ? `${readyCount} món xong`
                            : 'Đang phục vụ';

                  const dotTone =
                    o.status === 'PENDING'
                      ? 'amber'
                      : o.status === 'PAID'
                        ? 'muted'
                        : readyCount > 0
                          ? 'green'
                          : 'blue';

                  return (
                    <button
                      key={o.id}
                      type="button"
                      className={`pos-table-tile${isSelected ? ' selected' : ''}`}
                      onClick={() => setSelected(o.id)}
                    >
                      <div className="pos-tile-top">
                        <span className="pos-tile-name">{o.table}</span>
                        <span className="pos-tile-state">
                          <span className={`pos-dot ${dotTone}`} />
                          {stateLabel}
                        </span>
                      </div>

                      <div className="pos-tile-meta">
                        <span>{validLines.length} dòng món</span>
                        <span>·</span>
                        <span>
                          Đã giao {servedCount}/{validLines.length}
                        </span>
                      </div>

                      <div className="pos-tile-foot">
                        <code>{o.id}</code>
                        <strong className="tabular">{money(orderTotal)}</strong>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* Right Pane: Full-Height Register Slip */}
        <aside className="pos-slip" aria-label="Phiếu bàn đang chọn">
          {active ? (
            <>
              <div className="pos-slip-head">
                <div>
                  <h2>{active.table}</h2>
                  <div className="pos-slip-sub">
                    <code>{active.id}</code>
                    <span>·</span>
                    <span>
                      {active.status === 'PENDING'
                        ? 'Chờ duyệt'
                        : active.status === 'PAID'
                          ? 'Đã thanh toán'
                          : active.status === 'CANCELLED'
                            ? 'Đã hủy'
                            : 'Đang mở'}
                    </span>
                  </div>
                </div>
                <span className="pos-slip-time">{timeAgo(active.createdAt)}</span>
              </div>

              <div className="pos-slip-lines">
                {active.lines.map((l) => {
                  const meta = statusMeta(l.status);
                  return (
                    <div className="pos-slip-line" key={l.id}>
                      <span className="pos-slip-qty">{l.qty}×</span>
                      <div className="pos-slip-desc">
                        <div className={`pos-slip-name${!isBillable(l.status) ? ' struck' : ''}`}>{l.name}</div>
                        <div className="pos-slip-note">
                          <span className={`pos-dot ${meta.tone}`} />
                          <span>
                            {meta.label}
                            {l.status === 'UNAVAILABLE' && l.reason ? `: ${l.reason}` : ''}
                          </span>
                          {l.note && (
                            <>
                              <span>·</span>
                              <span>{l.note}</span>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="pos-slip-right">
                        <span className={`pos-slip-price${!isBillable(l.status) ? ' struck' : ''}`}>
                          {money(l.price * l.qty)}
                        </span>
                        {l.status === 'READY' && (
                          <button
                            type="button"
                            className="pos-inline-action"
                            onClick={() => markServed(active.id, l.id)}
                          >
                            Đã giao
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
                    <span className="tabular">{money(total)}</span>
                  </div>
                  {paid > 0 && (
                    <div>
                      <span>Đã thanh toán</span>
                      <span className="tabular">{money(paid)}</span>
                    </div>
                  )}
                  <div className="pos-slip-due">
                    <span>Còn phải thu</span>
                    <strong className="tabular">{money(payable)}</strong>
                  </div>
                </div>

                {active.status === 'PENDING' ? (
                  <button type="button" className="pos-btn primary lg full" onClick={() => approve(active.id)}>
                    Duyệt đơn gửi bếp
                  </button>
                ) : (
                  <>
                    <div className="pos-method-row" role="group" aria-label="Phương thức thanh toán">
                      <button
                        type="button"
                        className={method === 'CASH' ? 'active' : ''}
                        onClick={() => setMethod('CASH')}
                      >
                        <IconBanknote size={15} /> Tiền mặt
                      </button>
                      <button
                        type="button"
                        className={method === 'TRANSFER' ? 'active' : ''}
                        onClick={() => setMethod('TRANSFER')}
                      >
                        <IconCreditCard size={15} /> Chuyển khoản
                      </button>
                    </div>

                    <div className="pos-pay-actions">
                      <button type="button" className="pos-btn secondary lg" onClick={openOrderReceipt}>
                        <IconPrinter size={15} /> In bill
                      </button>
                      <button
                        type="button"
                        className="pos-btn primary lg flex-1"
                        disabled={!canCollect}
                        onClick={collect}
                      >
                        <IconCheck size={16} />
                        {active.status === 'PAID'
                          ? 'Đã thanh toán'
                          : `Thanh toán ${money(payable)}`}
                      </button>
                    </div>

                    {active.status !== 'PAID' && !allServed && (
                      <p className="pos-slip-hint">Giao đủ tất cả các món trước khi thanh toán.</p>
                    )}
                  </>
                )}
              </div>
            </>
          ) : (
            <div className="pos-empty">Chọn một bàn bên trái để xem phiếu.</div>
          )}
        </aside>
      </div>

      {/* Thermal Receipt Preview & Print Modal (80mm Starbucks-style) */}
      {receipt && (
        <div className="modal-backdrop receipt-backdrop" role="presentation" onClick={() => setReceipt(null)}>
          <div
            className="modal receipt-modal"
            role="dialog"
            aria-modal="true"
            aria-label="Xem trước hóa đơn G18. CAFÉ"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close no-print"
              onClick={() => setReceipt(null)}
              aria-label="Đóng hóa đơn"
            >
              <IconX size={17} />
            </button>

            <div className="thermal-receipt">
              <div className="receipt-logo-wrap">
                <img src="/logos/logo_2.jpg" alt="G18. CAFÉ" className="receipt-logo" />
              </div>

              <div className="receipt-store">
                <strong>G18. CAFÉ</strong>
                <span>227 Nguyễn Văn Cừ, P.4, Q.5</span>
                <span>TP. Hồ Chí Minh</span>
                <span>(028) 3835 4266</span>
              </div>

              <div className="receipt-sep double" />
              <div className="receipt-date">{receipt.printedAt}</div>
              <div className="receipt-sep single" />

              <div className="receipt-meta">
                <div>
                  <span>Bàn</span>
                  <span>{receipt.table}</span>
                </div>
                <div>
                  <span>Thu ngân</span>
                  <span>{receipt.cashier}</span>
                </div>
                <div>
                  <span>Quầy</span>
                  <span>POS-01</span>
                </div>
                <div>
                  <span>Mã GD #</span>
                  <span>{receipt.txCode}</span>
                </div>
              </div>

              <div className="receipt-sep single" />

              <div className="receipt-items">
                {receipt.lines.map((line, idx) => (
                  <div className="receipt-item-row" key={`${line.name}-${idx}`}>
                    <span className="receipt-qty">{line.qty}</span>
                    <span className="receipt-name">{line.name}</span>
                    <span className="receipt-price">{money(line.amount)}</span>
                  </div>
                ))}
              </div>

              <div className="receipt-sep single" />

              <div className="receipt-totals">
                <div>
                  <span>Tạm tính</span>
                  <span>{money(receipt.subtotal)}</span>
                </div>
                <div>
                  <span>Thuế VAT</span>
                  <span>{money(receipt.tax)}</span>
                </div>
                <div className="receipt-grand">
                  <span>Tổng cộng</span>
                  <span>{money(receipt.total)}</span>
                </div>
              </div>

              <div className="receipt-sep double" />

              <div className="receipt-payment">
                <div>
                  <span>Phương thức</span>
                  <span>{receipt.method === 'CASH' ? 'Tiền mặt' : 'Chuyển khoản'}</span>
                </div>
                <div>
                  <span>Mã đơn</span>
                  <span>{receipt.orderId}</span>
                </div>
                <div>
                  <span>Trạng thái</span>
                  <span>{receipt.statusLabel}</span>
                </div>
                <div>
                  <span>Số tiền thu</span>
                  <span>{money(receipt.charged)}</span>
                </div>
              </div>

              <div className="receipt-sep double" />

              <div className="receipt-footer">
                <strong>THÀNH VIÊN G18. CAFÉ</strong>
                <span>Cảm ơn bạn đã ghé quán!</span>
                <span className="receipt-footer-gap">Chia sẻ trải nghiệm của bạn tại:</span>
                <span>g18cafe.vn/feedback</span>
              </div>

              <div className="receipt-sep single" />
            </div>

            <div className="modal-actions no-print">
              <button type="button" className="outline-button" onClick={() => setReceipt(null)}>
                Đóng
              </button>
              <button type="button" className="primary-button" onClick={() => window.print()}>
                <IconPrinter size={16} /> In hóa đơn
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
