import { useState } from 'react';
import type { KdsQueueResponse } from '@cafe/contracts';
import { apiRequest, timeAgo } from '../../lib/api';
import { formatOrderCode } from '../../lib/format';
import { useAction, useResource } from '../../lib/hooks';
import { useNow } from '../../lib/useNow';
import { useRealtime } from '../../lib/socket';
import { IconCheck } from '../../components/Icons';

export function KDS() {
  const resource = useResource<KdsQueueResponse>('/api/service/kds/queue');
  const action = useAction(resource.reload);
  const now = useNow(30_000);
  const live = useRealtime({ room: 'kds' }, () => {
    void resource.reload();
  });
  const [reasonFor, setReasonFor] = useState('');
  const [reason, setReason] = useState('');
  const [filter, setFilter] = useState<'ALL' | 'CONFIRMED' | 'PREPARING'>(
    'ALL',
  );

  const queue = resource.data?.queue || [];
  const confirmed = queue.filter((e) => e.item.status === 'CONFIRMED');
  const preparing = queue.filter((e) => e.item.status === 'PREPARING');
  const ready = resource.data?.ready || [];
  const totalCups = queue.reduce((sum, e) => sum + e.item.quantity, 0);

  const renderTicket = (entry: KdsQueueResponse['queue'][number]) => {
    const { item, tableCode, orderId } = entry;
    const isPreparing = item.status === 'PREPARING';
    const elapsedMins = Math.max(
      0,
      Math.floor((now - Date.parse(item.createdAt)) / 60000),
    );
    const ageTone =
      elapsedMins >= 10 ? ' urgent' : elapsedMins >= 5 ? ' warn' : '';
    return (
      <article
        className={`kds-ticket${isPreparing ? ' active' : ''}`}
        key={item.id}
      >
        <div className="kds-ticket-top">
          <div className="kds-ticket-id">
            <span
              className={`pos-table-code ${isPreparing ? 'blue' : 'amber'}`}
            >
              {tableCode}
            </span>
            <code title={orderId}>{formatOrderCode(orderId)}</code>
          </div>
          <span className={`kds-ticket-time${ageTone}`}>
            {timeAgo(item.createdAt, now)}
          </span>
        </div>

        <div className="kds-ticket-drink">
          <span className="kds-ticket-qty">{item.quantity}×</span>
          <h3>{item.name}</h3>
        </div>

        {item.note && <div className="kds-ticket-note">{item.note}</div>}

        <div className="kds-ticket-actions">
          <button
            type="button"
            className="pos-btn primary flex-1"
            disabled={action.busy}
            onClick={() =>
              void action.run(() =>
                apiRequest(`/api/order-items/${item.id}/status`, {
                  method: 'PATCH',
                  body: JSON.stringify({
                    status: isPreparing ? 'READY' : 'PREPARING',
                  }),
                }),
              )
            }
          >
            {isPreparing ? (
              <>
                <IconCheck size={15} /> Pha xong
              </>
            ) : (
              'Bắt đầu pha'
            )}
          </button>
          <button
            type="button"
            className="kds-danger-link"
            disabled={action.busy}
            onClick={() => {
              setReasonFor(item.id);
              setReason('');
            }}
          >
            Không thể phục vụ
          </button>
        </div>

        {reasonFor === item.id && (
          <form
            className="kds-reason-form"
            onSubmit={(event) => {
              event.preventDefault();
              void action.run(async () => {
                await apiRequest(`/api/order-items/${item.id}/unavailable`, {
                  method: 'POST',
                  body: JSON.stringify({ reason }),
                });
                setReasonFor('');
              });
            }}
          >
            <label className="drawer-field">
              <span>Lý do</span>
              <input
                autoFocus
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                required
                maxLength={1000}
                placeholder="Ví dụ: Hết sữa tươi…"
              />
            </label>
            <div className="inline-actions">
              <button
                type="submit"
                className="pos-btn primary sm"
                disabled={action.busy || !reason.trim()}
              >
                Gửi lý do
              </button>
              <button
                type="button"
                className="pos-btn secondary sm"
                onClick={() => setReasonFor('')}
              >
                Hủy
              </button>
            </div>
          </form>
        )}
      </article>
    );
  };

  return (
    <div className="kds-workspace live-kds">
      <div className="pos-bar">
        <div className="pos-bar-inner">
          <div className="pos-bar-tabs" aria-label="Lọc hàng đợi pha chế">
            <h1 className="pos-bar-heading">Pha chế · KDS</h1>
            {(
              [
                ['ALL', 'Tất cả', queue.length],
                ['CONFIRMED', 'Chờ pha', confirmed.length],
                ['PREPARING', 'Đang pha', preparing.length],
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
            <span>Cần làm</span>
            <strong className="tabular">{totalCups} ly</strong>
          </div>
        </div>
      </div>

      {(resource.error || action.error) && (
        <div className="kds-toast-wrap">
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
        </div>
      )}
      {action.message && (
        <div className="kds-toast-wrap">
          <p role="status" className="pos-toast">
            {action.message}
          </p>
        </div>
      )}

      {!resource.data && !resource.error ? (
        <p role="status" className="kds-loading">
          Đang tải hàng đợi pha chế…
        </p>
      ) : (
      <div className={`kds-lanes${filter !== 'ALL' ? ' single-lane' : ''}`}>
        {(filter === 'ALL' || filter === 'CONFIRMED') && (
          <section className="kds-lane" aria-label="Chờ pha">
            <div className="kds-lane-head">
              <h2>Chờ pha</h2>
              <span className="pos-bar-count">{confirmed.length}</span>
            </div>
            {confirmed.length === 0 ? (
              <p className="kds-empty-note">Chưa có món chờ pha.</p>
            ) : (
              <div className="kds-lane-list">{confirmed.map(renderTicket)}</div>
            )}
          </section>
        )}

        {(filter === 'ALL' || filter === 'PREPARING') && (
          <section className="kds-lane" aria-label="Đang pha">
            <div className="kds-lane-head">
              <h2>Đang pha</h2>
              <span className="pos-bar-count">{preparing.length}</span>
            </div>
            {preparing.length === 0 ? (
              <p className="kds-empty-note">Chưa có món đang pha.</p>
            ) : (
              <div className="kds-lane-list">{preparing.map(renderTicket)}</div>
            )}
          </section>
        )}

        <section
          className="kds-lane ready-lane"
          aria-label="Đã pha xong, chờ phục vụ giao"
        >
          <div className="kds-lane-head">
            <h2>Đã pha xong, chờ phục vụ giao</h2>
            <span className="pos-bar-count">{ready.length}</span>
          </div>
          {ready.length === 0 ? (
            <p className="kds-empty-note">Quầy trả món đang trống.</p>
          ) : (
            <div className="kds-ready-list">
              {ready.map(({ item, tableCode, orderId }) => (
                <div className="kds-ready-row" key={item.id}>
                  <span className="pos-table-code green">{tableCode}</span>
                  <div className="kds-ready-info">
                    <strong>
                      {item.quantity}× {item.name}
                    </strong>
                    <span title={orderId}>
                      {formatOrderCode(orderId)} · Chờ phục vụ giao
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
      )}
    </div>
  );
}
