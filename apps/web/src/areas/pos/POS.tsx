import { useState } from 'react';
import type {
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
  const data = resource.data;
  const order =
    data?.openOrders.find((order) => order.id === selected) ||
    data?.openOrders[0];
  const mutate = (path: string, body: object = {}) =>
    action.run(() =>
      apiRequest(path, { method: 'POST', body: JSON.stringify(body) }),
    );
  return (
    <div>
      <div className="page-heading">
        <h1>Phục vụ · POS</h1>
        <span role="status">{live}</span>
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
      <section className="panel">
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
                className="primary-button"
                onClick={() => void mutate(`/api/orders/${request.id}/approve`)}
              >
                Duyệt yêu cầu
              </button>
              <button
                disabled={action.busy}
                onClick={() => void mutate(`/api/orders/${request.id}/cancel`)}
              >
                Từ chối
              </button>
            </div>
          </article>
        ))}
      </section>
      <section className="panel">
        <h2>Đơn đang phục vụ</h2>
        <div className="order-picker">
          {data?.openOrders.map((item) => (
            <button
              className={order?.id === item.id ? 'selected' : ''}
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
              <div className="bill-line" key={item.id}>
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
                className="primary-button"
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
                    await apiRequest('/api/invoices', {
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
            {invoices?.orderId === order.id && (
              <div>
                <h3>Hóa đơn đã thu</h3>
                {invoices.invoices.map((invoice) => (
                  <p key={invoice.id}>
                    {invoice.id} · {money(invoice.totalVnd)} ·{' '}
                    {invoice.paymentMethod} ·{' '}
                    {new Date(invoice.paidAt).toLocaleString('vi-VN')}
                  </p>
                ))}
              </div>
            )}
          </>
        ) : (
          <p>Chưa có đơn đang phục vụ.</p>
        )}
      </section>
    </div>
  );
}
