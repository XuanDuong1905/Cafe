import { useRef, useState } from 'react';
import type { CSSProperties } from 'react';
import type { KdsQueueResponse } from '@cafe/contracts';
import { apiRequest, timeAgo } from '../../lib/api';
import { formatOrderCode } from '../../lib/format';
import { useAction, useResource } from '../../lib/hooks';
import { shakeElement, useTween } from '../../lib/motion';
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
  const reasonFormRef = useRef<HTMLFormElement>(null);
  const [filter, setFilter] = useState<'ALL' | 'CONFIRMED' | 'PREPARING'>(
    'ALL',
  );

  const queue = resource.data?.queue || [];
  const confirmed = queue.filter((e) => e.item.status === 'CONFIRMED');
  const preparing = queue.filter((e) => e.item.status === 'PREPARING');
  const ready = resource.data?.ready || [];
  const totalCups = queue.reduce((sum, e) => sum + e.item.quantity, 0);
  const animatedCups = useTween(totalCups, 300, 1);

  const renderTicket = (
    entry: KdsQueueResponse['queue'][number],
    index: number,
  ) => {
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
        style={{ '--d': `${Math.min(index, 8) * 38}ms` } as CSSProperties}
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
          <span className={`kds-ticket-qty${isPreparing ? ' is-active' : ''}`}>
            {item.quantity}×
          </span>
          <h3>{item.name}</h3>
        </div>

        {item.note && <div className="kds-ticket-note">{item.note}</div>}

        <div className="kds-ticket-actions">
          <button
            type="button"
            className={`pos-btn ${isPreparing ? 'ready-action' : 'primary'} flex-1`}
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
            aria-expanded={reasonFor === item.id}
            onClick={() => {
              if (reasonFor === item.id) {
                setReasonFor('');
                setReason('');
              } else {
                setReasonFor(item.id);
                setReason('');
              }
            }}
          >
            Không thể phục vụ
          </button>
        </div>

        {reasonFor === item.id && (
          <form
            ref={reasonFormRef}
            className="kds-reason-form"
            onSubmit={(event) => {
              event.preventDefault();
              if (!reason.trim()) {
                shakeElement(reasonFormRef.current);
                return;
              }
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
            <div className="inline-actions kds-reason-actions">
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
            <h1 className="pos-bar-heading">
              <span className="kds-rise">
                <span className="kds-rise-inner">Pha chế · KDS</span>
              </span>
            </h1>
            <div className="kds-filter-group">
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
                  <span>{label}</span>
                  <span key={count} className="pos-bar-count kds-pop">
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
            <span className="kds-cups-chip">
              <span>Cần làm</span>
              <strong className="tabular">{animatedCups} ly</strong>
            </span>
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
        <div className="kds-loading-shell">
          <p role="status" className="kds-loading">
            Đang tải hàng đợi pha chế…
          </p>
          <div className="kds-lanes kds-skeleton-lanes" aria-hidden="true">
            {[0, 1, 2].map((col) => (
              <div key={col} className="kds-skeleton-lane">
                <div className="kds-skeleton-head kds-shimmer" />
                <div
                  className="kds-skeleton-card kds-shimmer"
                  style={{ '--d': `${col * 60}ms` } as CSSProperties}
                />
                {col < 2 && (
                  <div
                    className="kds-skeleton-card is-short kds-shimmer"
                    style={{ '--d': `${col * 60 + 80}ms` } as CSSProperties}
                  />
                )}
              </div>
            ))}
          </div>
        </div>
      ) : (
        <div className={`kds-lanes${filter !== 'ALL' ? ' single-lane' : ''}`}>
          {(filter === 'ALL' || filter === 'CONFIRMED') && (
            <section className="kds-lane" aria-label="Chờ pha">
              <div className="kds-lane-head">
                <div className="kds-lane-title">
                  <span className="kds-lane-dot is-amber" aria-hidden="true" />
                  <h2>Chờ pha</h2>
                </div>
                <span
                  key={confirmed.length}
                  className="kds-lane-count kds-pop tabular"
                >
                  {confirmed.length}
                </span>
              </div>
              {confirmed.length === 0 ? (
                <p className="kds-empty-note">Chưa có món chờ pha.</p>
              ) : (
                <div className="kds-lane-list">
                  {confirmed.map((entry, idx) => renderTicket(entry, idx))}
                </div>
              )}
            </section>
          )}

          {(filter === 'ALL' || filter === 'PREPARING') && (
            <section className="kds-lane" aria-label="Đang pha">
              <div className="kds-lane-head">
                <div className="kds-lane-title">
                  <span
                    className={`kds-lane-dot is-ink${preparing.length > 0 ? ' is-pulse-ink' : ''}`}
                    aria-hidden="true"
                  />
                  <h2>Đang pha</h2>
                </div>
                <span
                  key={preparing.length}
                  className="kds-lane-count kds-pop tabular"
                >
                  {preparing.length}
                </span>
              </div>
              {preparing.length === 0 ? (
                <p className="kds-empty-note">Chưa có món đang pha.</p>
              ) : (
                <div className="kds-lane-list">
                  {preparing.map((entry, idx) => renderTicket(entry, idx))}
                </div>
              )}
            </section>
          )}

          <section
            className="kds-lane ready-lane"
            aria-label="Đã pha xong, chờ phục vụ giao"
          >
            <div className="kds-lane-head">
              <div className="kds-lane-title">
                <span className="kds-lane-dot is-green" aria-hidden="true" />
                <h2>Đã pha xong, chờ phục vụ giao</h2>
              </div>
              <span
                key={ready.length}
                className="kds-lane-count is-green kds-pop tabular"
              >
                {ready.length}
              </span>
            </div>
            {ready.length === 0 ? (
              <p className="kds-empty-note">Quầy trả món đang trống.</p>
            ) : (
              <div className="kds-ready-list">
                {ready.map(({ item, tableCode, orderId }, index) => (
                  <div
                    className="kds-ready-row"
                    key={item.id}
                    style={
                      { '--d': `${Math.min(index, 8) * 35}ms` } as CSSProperties
                    }
                  >
                    <span className="pos-table-code green">{tableCode}</span>
                    <div className="kds-ready-info">
                      <strong>
                        {item.quantity}× {item.name}
                      </strong>
                      <span title={orderId}>
                        {formatOrderCode(orderId)} · Chờ phục vụ giao
                      </span>
                    </div>
                    <span className="kds-ready-check" aria-hidden="true">
                      <IconCheck size={14} />
                    </span>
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
