import { useState } from 'react';
import { IconCheck, IconX } from '../../components/Icons';
import { apiRequest, timeAgo, updateOrders, useLiveUpdates, useOrders } from '../../lib/demo';

type KdsFilter = 'ALL' | 'CONFIRMED' | 'PREPARING' | 'READY';

function shortTableCode(table: string): string {
  const digits = table.replace(/[^0-9]/g, '');
  return digits ? `B${digits.padStart(2, '0')}` : table;
}

export function KDS() {
  useLiveUpdates();
  const orders = useOrders();
  const [filter, setFilter] = useState<KdsFilter>('ALL');
  const [reasonFor, setReasonFor] = useState<string | null>(null);
  const [reason, setReason] = useState('');
  const [notice, setNotice] = useState('');

  const confirmed = orders.flatMap((order) =>
    order.lines.filter((line) => line.status === 'CONFIRMED').map((line) => ({ ...line, order })),
  );
  const preparing = orders.flatMap((order) =>
    order.lines.filter((line) => line.status === 'PREPARING').map((line) => ({ ...line, order })),
  );
  const ready = orders.flatMap((order) =>
    order.lines.filter((line) => line.status === 'READY').map((line) => ({ ...line, order })),
  );

  const activeTotalCups = [...confirmed, ...preparing].reduce((sum, t) => sum + t.qty, 0);

  const setStatus = (id: string, status: 'PREPARING' | 'READY') => {
    void apiRequest(`/api/order-items/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }).catch(
      () => undefined,
    );
    updateOrders((all) =>
      all.map((o) => ({ ...o, lines: o.lines.map((l) => (l.id === id ? { ...l, status } : l)) })),
    );
    setNotice(status === 'PREPARING' ? 'Đã nhận pha chế.' : 'Đã báo hoàn thành, chờ phục vụ nhận.');
  };

  const unavailable = () => {
    if (!reason.trim() || !reasonFor) return;
    void apiRequest(`/api/order-items/${reasonFor}/unavailable`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    }).catch(() => undefined);
    updateOrders((all) =>
      all.map((o) => ({
        ...o,
        lines: o.lines.map((l) => (l.id === reasonFor ? { ...l, status: 'UNAVAILABLE', reason } : l)),
      })),
    );
    setReasonFor(null);
    setReason('');
    setNotice('Đã báo hết món và gửi lý do về bàn khách.');
  };

  const showConfirmed = filter === 'ALL' || filter === 'CONFIRMED';
  const showPreparing = filter === 'ALL' || filter === 'PREPARING';
  const showReady = filter === 'ALL' || filter === 'READY';

  return (
    <div className="kds-workspace">
      {/* Compact 48px Barista Strip */}
      <div className="pos-bar">
        <div className="pos-bar-tabs" role="tablist" aria-label="Lọc trạng thái pha chế">
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'ALL'}
            className={`pos-bar-tab${filter === 'ALL' ? ' active' : ''}`}
            onClick={() => setFilter('ALL')}
          >
            Tất cả <span className="pos-bar-count">{confirmed.length + preparing.length + ready.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'CONFIRMED'}
            className={`pos-bar-tab${filter === 'CONFIRMED' ? ' active' : ''}`}
            onClick={() => setFilter('CONFIRMED')}
          >
            <span className="pos-dot amber" />
            Chờ pha <span className="pos-bar-count">{confirmed.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'PREPARING'}
            className={`pos-bar-tab${filter === 'PREPARING' ? ' active' : ''}`}
            onClick={() => setFilter('PREPARING')}
          >
            <span className="pos-dot blue" />
            Đang pha <span className="pos-bar-count">{preparing.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={filter === 'READY'}
            className={`pos-bar-tab${filter === 'READY' ? ' active' : ''}`}
            onClick={() => setFilter('READY')}
          >
            <span className="pos-dot green" />
            Chờ phục vụ <span className="pos-bar-count">{ready.length}</span>
          </button>
        </div>

        <div className="pos-bar-meta">
          <span>Cần làm</span>
          <strong className="tabular">{activeTotalCups} ly</strong>
        </div>
      </div>

      {notice && (
        <div className="kds-toast-wrap">
          <div className="pos-toast" role="status">
            <span>{notice}</span>
            <button type="button" className="pos-toast-close" onClick={() => setNotice('')} aria-label="Đóng thông báo">
              <IconX size={15} />
            </button>
          </div>
        </div>
      )}

      {/* Full-Bleed 3-Lane Espresso Bar Board */}
      <div className={`kds-lanes${filter !== 'ALL' ? ' single-lane' : ''}`}>
        {showConfirmed && (
          <section className="kds-lane" aria-label="Hàng đợi chờ pha">
            <div className="kds-lane-head">
              <div className="kds-lane-title">
                <span className="pos-dot amber" />
                <h2>Chờ pha</h2>
              </div>
              <span className="pos-bar-count">{confirmed.length}</span>
            </div>

            {confirmed.length === 0 ? (
              <div className="pos-empty">Chưa có món mới từ POS.</div>
            ) : (
              <div className="kds-lane-list">
                {confirmed.map((ticket) => (
                  <article className="kds-ticket" key={ticket.id}>
                    <div className="kds-ticket-top">
                      <div className="kds-ticket-id">
                        <span className="pos-table-code amber">{shortTableCode(ticket.order.table)}</span>
                        <code>{ticket.order.id}</code>
                      </div>
                      <span className="kds-ticket-time">{timeAgo(ticket.order.createdAt)}</span>
                    </div>

                    <div className="kds-ticket-drink">
                      <span className="kds-ticket-qty">{ticket.qty}×</span>
                      <h3>{ticket.name}</h3>
                    </div>

                    {ticket.note && <div className="kds-ticket-note">{ticket.note}</div>}

                    <div className="kds-ticket-actions">
                      <button
                        type="button"
                        className="pos-btn primary flex-1"
                        onClick={() => setStatus(ticket.id, 'PREPARING')}
                      >
                        Bắt đầu pha
                      </button>
                      <button
                        type="button"
                        className="kds-danger-link"
                        onClick={() => setReasonFor(ticket.id)}
                      >
                        Báo hết
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {showPreparing && (
          <section className="kds-lane" aria-label="Đang pha chế">
            <div className="kds-lane-head">
              <div className="kds-lane-title">
                <span className="pos-dot blue" />
                <h2>Đang pha</h2>
              </div>
              <span className="pos-bar-count">{preparing.length}</span>
            </div>

            {preparing.length === 0 ? (
              <div className="pos-empty">Không có món nào đang pha.</div>
            ) : (
              <div className="kds-lane-list">
                {preparing.map((ticket) => (
                  <article className="kds-ticket active" key={ticket.id}>
                    <div className="kds-ticket-top">
                      <div className="kds-ticket-id">
                        <span className="pos-table-code blue">{shortTableCode(ticket.order.table)}</span>
                        <code>{ticket.order.id}</code>
                      </div>
                      <span className="kds-ticket-time">{timeAgo(ticket.order.createdAt)}</span>
                    </div>

                    <div className="kds-ticket-drink">
                      <span className="kds-ticket-qty">{ticket.qty}×</span>
                      <h3>{ticket.name}</h3>
                    </div>

                    {ticket.note && <div className="kds-ticket-note">{ticket.note}</div>}

                    <div className="kds-ticket-actions">
                      <button
                        type="button"
                        className="pos-btn primary flex-1"
                        onClick={() => setStatus(ticket.id, 'READY')}
                      >
                        <IconCheck size={15} /> Hoàn thành
                      </button>
                      <button
                        type="button"
                        className="kds-danger-link"
                        onClick={() => setReasonFor(ticket.id)}
                      >
                        Báo hết
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        )}

        {showReady && (
          <section className="kds-lane ready-lane" aria-label="Đã xong chờ phục vụ">
            <div className="kds-lane-head">
              <div className="kds-lane-title">
                <span className="pos-dot green" />
                <h2>Đã xong · Chờ phục vụ</h2>
              </div>
              <span className="pos-bar-count">{ready.length}</span>
            </div>

            {ready.length === 0 ? (
              <div className="pos-empty">Quầy trả món đang trống.</div>
            ) : (
              <div className="kds-ready-list">
                {ready.map((t) => (
                  <div className="kds-ready-row" key={t.id}>
                    <span className="pos-table-code green">{shortTableCode(t.order.table)}</span>
                    <div className="kds-ready-info">
                      <strong>
                        {t.qty}× {t.name}
                      </strong>
                      <span>
                        {t.order.id} · Chờ phục vụ nhận
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}
      </div>

      {reasonFor && (
        <div className="modal-backdrop" role="presentation" onClick={() => setReasonFor(null)}>
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="reason-title"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              className="modal-close"
              onClick={() => setReasonFor(null)}
              aria-label="Đóng hộp thoại"
            >
              <IconX size={17} />
            </button>
            <h2 id="reason-title">Báo không thể phục vụ</h2>
            <p>Nhập lý do ngắn để khách hàng và nhân viên phục vụ biết và xử lý thay thế.</p>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Ví dụ: Nguyên liệu đào ngâm tạm hết…"
              rows={3}
              autoFocus
            />
            <div className="modal-actions">
              <button type="button" className="pos-btn secondary" onClick={() => setReasonFor(null)}>
                Quay lại
              </button>
              <button type="button" className="pos-btn primary" disabled={!reason.trim()} onClick={unavailable}>
                Gửi thông báo
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
