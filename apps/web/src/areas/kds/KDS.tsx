import { useState } from 'react';
import type { KdsQueueResponse } from '@cafe/contracts';
import { apiRequest, timeAgo } from '../../lib/api';
import { useAction, useResource } from '../../lib/hooks';
import { useRealtime } from '../../lib/socket';
export function KDS() {
  const resource = useResource<KdsQueueResponse>('/api/service/kds/queue');
  const action = useAction(resource.reload);
  const live = useRealtime({ room: 'kds' }, () => {
    void resource.reload();
  });
  const [reasonFor, setReasonFor] = useState('');
  const [reason, setReason] = useState('');
  const [filter, setFilter] = useState<'ALL' | 'CONFIRMED' | 'PREPARING'>(
    'ALL',
  );
  const queue = resource.data?.queue || [];
  return (
    <div className="kds-workspace live-kds">
      <div className="page-heading">
        <h1>Pha chế · KDS</h1>
        <span role="status">{live}</span>
      </div>
      {!resource.data && !resource.error && (
        <p role="status">Đang tải hàng đợi pha chế…</p>
      )}
      {resource.error && (
        <button onClick={() => void resource.reload()}>Thử lại</button>
      )}
      <div className="pos-bar-tabs" aria-label="Lọc hàng đợi pha chế">
        {(
          [
            ['ALL', 'Tất cả'],
            ['CONFIRMED', 'Chờ pha'],
            ['PREPARING', 'Đang pha'],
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
      <div className="stats-row cols-3">
        <div className="stat-card">
          <span>Chờ pha</span>
          <b>
            {queue.filter((entry) => entry.item.status === 'CONFIRMED').length}
          </b>
        </div>
        <div className="stat-card">
          <span>Đang pha</span>
          <b>
            {queue.filter((entry) => entry.item.status === 'PREPARING').length}
          </b>
        </div>
        <div className="stat-card">
          <span>Chờ giao</span>
          <b>{resource.data?.ready.length || 0}</b>
        </div>
      </div>
      <div className="kds-grid">
        {queue
          .filter(({ item }) => filter === 'ALL' || item.status === filter)
          .map(({ item, tableCode, orderCreatedAt }) => (
            <article
              className={`panel kds-ticket${item.status === 'PREPARING' ? ' active' : ''}`}
              key={item.id}
            >
              <span className="eyebrow kds-ticket-top">
                {tableCode} · {timeAgo(orderCreatedAt)}
              </span>
              <h2>
                {item.name} × {item.quantity}
              </h2>
              <p>{item.note || 'Không ghi chú'}</p>
              <p>
                {item.status === 'CONFIRMED' ? 'Chờ pha chế' : 'Đang pha chế'}
              </p>
              <div className="inline-actions">
                <button
                  className="primary-button pos-btn primary"
                  disabled={action.busy}
                  onClick={() =>
                    void action.run(() =>
                      apiRequest(`/api/order-items/${item.id}/status`, {
                        method: 'PATCH',
                        body: JSON.stringify({
                          status:
                            item.status === 'CONFIRMED' ? 'PREPARING' : 'READY',
                        }),
                      }),
                    )
                  }
                >
                  {item.status === 'CONFIRMED' ? 'Bắt đầu pha' : 'Pha xong'}
                </button>
                <button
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
                  onSubmit={(event) => {
                    event.preventDefault();
                    void action.run(async () => {
                      await apiRequest(
                        `/api/order-items/${item.id}/unavailable`,
                        { method: 'POST', body: JSON.stringify({ reason }) },
                      );
                      setReasonFor('');
                    });
                  }}
                >
                  <label>
                    Lý do
                    <input
                      autoFocus
                      value={reason}
                      onChange={(event) => setReason(event.target.value)}
                      required
                      maxLength={1000}
                    />
                  </label>
                  <button disabled={action.busy || !reason.trim()}>
                    Gửi lý do
                  </button>
                  <button type="button" onClick={() => setReasonFor('')}>
                    Hủy
                  </button>
                </form>
              )}
            </article>
          ))}
      </div>
      {!queue.some(({ item }) => filter === 'ALL' || item.status === filter) &&
        resource.data && (
          <section className="panel">Chưa có món cần pha.</section>
        )}
      <section className="panel">
        <h2>Đã pha xong, chờ phục vụ giao</h2>
        {resource.data?.ready.map(({ item, tableCode }) => (
          <p key={item.id}>
            {tableCode} · {item.name} × {item.quantity}
          </p>
        ))}
      </section>
    </div>
  );
}
