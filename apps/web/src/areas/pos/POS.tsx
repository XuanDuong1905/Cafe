import { useState } from 'react';
import type {
  CreateInvoiceResponse,
  OrderInvoicesResponse,
  PaymentMethod,
  PosOverviewResponse,
} from '@cafe/contracts';
import { apiRequest, money, timeAgo } from '../../lib/api';
import { useAction, useResource } from '../../lib/hooks';
import { useRealtime } from '../../lib/socket';
export function POS() {
  const resource = useResource<PosOverviewResponse>(
    '/api/service/pos/overview',
  );
  const action = useAction(resource.reload);
  const live = useRealtime({ room: 'pos' }, () => {
    void resource.reload();
  });
  const [selected, setSelected] = useState('');
  const [quantities, setQuantities] = useState<Record<string, number>>({});
  const [method, setMethod] = useState<PaymentMethod>('CASH');
  const [invoices, setInvoices] = useState<OrderInvoicesResponse | null>(null);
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
  const mutate = (path: string, body: object = {}) =>
    action.run(() =>
      apiRequest(path, { method: 'POST', body: JSON.stringify(body) }),
    );
  return (
    <div className="pos-workspace live-pos">
      <div className="page-heading">
        <h1>Phục vụ · POS</h1>
        <span role="status">{live}</span>
      </div>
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
      <div className="stats-row cols-3">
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
                    setQuantities({});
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
                      {item.status} · {item.note} {item.unavailableReason}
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
                    {item.status === 'SERVED' &&
                      item.paidQuantity < item.quantity && (
                        <label>
                          Thu số lượng
                          <input
                            aria-label={`Thu số lượng ${item.name}`}
                            type="number"
                            min={0}
                            max={item.quantity - item.paidQuantity}
                            value={quantities[item.id] || 0}
                            onChange={(event) =>
                              setQuantities((old) => ({
                                ...old,
                                [item.id]: Math.min(
                                  item.quantity - item.paidQuantity,
                                  Math.max(
                                    0,
                                    Math.floor(Number(event.target.value)),
                                  ),
                                ),
                              }))
                            }
                          />
                        </label>
                      )}
                  </div>
                </div>
              ))}
              <p>
                Tổng: {money(order.totalVnd)} · Đã thu: {money(order.paidVnd)} ·
                Còn lại: <b>{money(order.remainingVnd)}</b>
              </p>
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
                  disabled={
                    action.busy ||
                    order.items.some((item) => item.status === 'UNAVAILABLE') ||
                    !order.items.some(
                      (item) =>
                        item.status === 'SERVED' &&
                        (quantities[item.id] || 0) > 0,
                    )
                  }
                  onClick={() =>
                    void action.run(async () => {
                      const result = await apiRequest<CreateInvoiceResponse>(
                        '/api/invoices',
                        {
                          method: 'POST',
                          body: JSON.stringify({
                            orderId: order.id,
                            paymentMethod: method,
                            allocations: order.items
                              .filter(
                                (item) =>
                                  item.status === 'SERVED' &&
                                  (quantities[item.id] || 0) > 0,
                              )
                              .map((item) => ({
                                orderItemId: item.id,
                                quantity: quantities[item.id],
                              })),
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
                      setQuantities({});
                    }, 'Đã ghi nhận thanh toán.')
                  }
                >
                  Thu phần đã chọn
                </button>
                <button
                  disabled={
                    action.busy ||
                    order.items.some((item) => item.status !== 'CANCELLED')
                  }
                  onClick={() =>
                    void mutate(`/api/sessions/${order.sessionId}/close-empty`)
                  }
                >
                  Đóng lượt rỗng / toàn món hủy
                </button>
                <button
                  disabled={action.busy}
                  onClick={() =>
                    void action.run(
                      async () =>
                        setInvoices(
                          await apiRequest<OrderInvoicesResponse>(
                            `/api/orders/${order.id}/invoices`,
                          ),
                        ),
                      'Đã tải hóa đơn.',
                    )
                  }
                >
                  Xem hóa đơn
                </button>
              </div>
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
              <button onClick={() => window.print()}>In hóa đơn</button>
              <button onClick={() => setInvoices(null)}>Đóng hóa đơn</button>
            </div>
          </div>
          {invoices.invoices.length === 0 && (
            <p>Đơn này chưa có hóa đơn thanh toán.</p>
          )}
          {invoices.invoices.map((invoice) => (
            <article key={invoice.id}>
              <h3>G18. CAFÉ · {invoice.id}</h3>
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
              <strong>Đã thu: {money(invoice.totalVnd)}</strong>
            </article>
          ))}
        </section>
      )}
    </div>
  );
}
