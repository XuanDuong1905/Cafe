import { useRef, useState, type FormEvent } from 'react';
import {
  IconCoffee,
  IconQr,
  IconUsers,
  IconReceipt,
  IconTrending,
} from '../../components/Icons';
import { QRCodeCanvas } from 'qrcode.react';
import { Modal } from '../../components/Modal';
import type {
  AccountDto,
  CategoryDto,
  MenuItem,
  OrderDto,
  OrderDetailResponse,
  OrderInvoicesResponse,
  OrdersReportResponse,
  RevenueReportResponse,
  TableDto,
} from '@cafe/contracts';
import { apiRequest, money } from '../../lib/api';
import { useAction, useResource } from '../../lib/hooks';

type Tab = 'menu-items' | 'tables' | 'accounts' | 'orders' | 'revenue';
type Entity = 'menu-items' | 'tables' | 'accounts';
interface Editor {
  entity: Entity;
  id?: string;
  hasOpenSession?: boolean;
  values: Record<string, string>;
}
const today = () =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date());
function TableQr({ table }: { table: TableDto }) {
  const ref = useRef<HTMLDivElement>(null);
  const url = `${window.location.origin}/menu?qr=${encodeURIComponent(table.qrCode)}`;
  const download = () => {
    const canvas = ref.current?.querySelector('canvas');
    if (!canvas) return;
    const anchor = document.createElement('a');
    anchor.href = canvas.toDataURL('image/png');
    anchor.download = `${table.code}-QR.png`;
    anchor.click();
  };
  return (
    <div className="table-qr" ref={ref}>
      <QRCodeCanvas
        value={url}
        size={112}
        marginSize={4}
        title={`Mã QR ${table.name}`}
      />
      <a href={url} target="_blank" rel="noreferrer">
        Mở thực đơn
      </a>
      <button onClick={download}>Tải QR</button>
    </div>
  );
}
export function Admin() {
  const [tab, setTab] = useState<Tab>('menu-items');
  const menu = useResource<{ items: MenuItem[] }>('/api/admin/menu-items');
  const categories = useResource<{ items: CategoryDto[] }>(
    '/api/admin/categories',
  );
  const tables = useResource<{ items: TableDto[] }>('/api/admin/tables');
  const accounts = useResource<{ items: AccountDto[] }>('/api/admin/accounts');
  const [from, setFrom] = useState(today);
  const [to, setTo] = useState(today);
  const [tableId, setTableId] = useState('');
  const [status, setStatus] = useState('');
  const [query, setQuery] = useState(() =>
    new URLSearchParams({ from: today(), to: today() }).toString(),
  );
  const reports = useResource<OrdersReportResponse>(
    `/api/reports/orders?${query}`,
  );
  const revenue = useResource<RevenueReportResponse>(
    `/api/reports/revenue?${query}`,
  );
  const reload = async () => {
    await Promise.all([
      menu.reload(),
      categories.reload(),
      tables.reload(),
      accounts.reload(),
      reports.reload(),
      revenue.reload(),
    ]);
  };
  const action = useAction(reload);
  const [editor, setEditor] = useState<Editor | null>(null);
  const [details, setDetails] = useState<{
    order: OrderDto;
    invoices: OrderInvoicesResponse;
  } | null>(null);
  const [search, setSearch] = useState('');
  const newEditor = (entity: Entity) =>
    setEditor({
      entity,
      values:
        entity === 'menu-items'
          ? {
              code: '',
              name: '',
              description: '',
              priceVnd: '',
              categoryId: categories.data?.items[0]?.id || '',
              status: 'CON_MON',
            }
          : entity === 'tables'
            ? {
                code: '',
                name: '',
                area: 'Tầng trệt',
                qrCode: '',
                operationalStatus: 'ACTIVE',
              }
            : {
                username: '',
                fullName: '',
                password: '',
                role: 'SERVER',
                isActive: 'true',
              },
    });
  const edit = (entity: Entity, item: object & { id: string }) => {
    const fields =
      entity === 'menu-items'
        ? ['code', 'name', 'description', 'priceVnd', 'categoryId', 'status']
        : entity === 'tables'
          ? ['code', 'name', 'area', 'qrCode', 'operationalStatus']
          : ['username', 'fullName', 'role', 'isActive'];
    const values: Record<string, string> = {};
    for (const key of fields)
      values[key] = String((item as Record<string, unknown>)[key] ?? '');
    if (entity === 'accounts') values.resetPassword = '';
    setEditor({
      entity,
      id: item.id,
      values,
      hasOpenSession:
        entity === 'tables' && Boolean((item as TableDto).hasOpenSession),
    });
  };
  const save = (event: FormEvent) => {
    event.preventDefault();
    if (!editor) return;
    const body: Record<string, unknown> = { ...editor.values };
    if (editor.entity === 'menu-items') body.priceVnd = Number(body.priceVnd);
    if (editor.entity === 'accounts') {
      body.isActive = body.isActive === 'true';
      if (!body.password) delete body.password;
      if (!body.resetPassword) delete body.resetPassword;
    }
    void action.run(async () => {
      await apiRequest(
        `/api/admin/${editor.entity}${editor.id ? `/${editor.id}` : ''}`,
        { method: editor.id ? 'PATCH' : 'POST', body: JSON.stringify(body) },
      );
      setEditor(null);
    });
  };
  const options: Record<string, Array<[string, string]>> = {
    categoryId:
      categories.data?.items.map((item) => [item.id, item.name]) || [],
    status: [
      ['CON_MON', 'Còn món'],
      ['TAM_HET', 'Tạm hết'],
      ['NGUNG_BAN', 'Ngừng bán'],
    ],
    operationalStatus: [
      ['ACTIVE', 'Đang sử dụng'],
      ['INACTIVE', 'Ngừng dùng'],
    ],
    role: [
      ['SERVER', 'Phục vụ'],
      ['BARISTA', 'Pha chế'],
      ['MANAGER', 'Quản lý'],
    ],
    isActive: [
      ['true', 'Hoạt động'],
      ['false', 'Đã khóa'],
    ],
  };
  const labels: Record<string, string> = {
    code: 'Mã',
    name: 'Tên',
    description: 'Mô tả',
    priceVnd: 'Giá bán (VND)',
    categoryId: 'Nhóm món',
    status: 'Tình trạng bán',
    area: 'Khu vực',
    qrCode: 'Mã QR duy nhất',
    operationalStatus: 'Tình trạng bàn',
    username: 'Tên đăng nhập',
    fullName: 'Họ tên',
    password: 'Mật khẩu',
    resetPassword: 'Mật khẩu mới',
    role: 'Vai trò',
    isActive: 'Trạng thái tài khoản',
  };
  const error =
    action.error ||
    (tab === 'menu-items'
      ? menu.error || categories.error
      : tab === 'tables'
        ? tables.error
        : tab === 'accounts'
          ? accounts.error
          : tab === 'orders'
            ? reports.error
            : revenue.error);
  const currentResource = {
    'menu-items': menu,
    tables,
    accounts,
    orders: reports,
    revenue,
  }[tab];
  return (
    <div className="admin-live admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-sidebar-head">QUẢN TRỊ QUÁN</div>
        <nav className="admin-nav" aria-label="Quản trị">
          {(
            [
              ['menu-items', 'Thực đơn'],
              ['tables', 'Bàn & QR'],
              ['accounts', 'Tài khoản'],
              ['orders', 'Tra cứu đơn'],
              ['revenue', 'Doanh thu'],
            ] as [Tab, string][]
          ).map(([key, label]) => (
            <button
              key={key}
              className={`admin-nav-btn${tab === key ? ' active' : ''}`}
              aria-current={tab === key ? 'page' : undefined}
              onClick={() => {
                setTab(key);
                setSearch('');
              }}
            >
              <span className="admin-nav-icon">
                {key === 'menu-items' ? (
                  <IconCoffee size={18} />
                ) : key === 'tables' ? (
                  <IconQr size={18} />
                ) : key === 'accounts' ? (
                  <IconUsers size={18} />
                ) : key === 'orders' ? (
                  <IconReceipt size={18} />
                ) : (
                  <IconTrending size={18} />
                )}
              </span>
              {label}
            </button>
          ))}
        </nav>
      </aside>
      <div className="admin-main">
        <div className="page-heading">
          <div>
            <span className="eyebrow">G18 COFFEE</span>
            <h1>Quản lý quán</h1>
          </div>
          <button disabled={action.busy} onClick={() => void reload()}>
            Tải lại dữ liệu
          </button>
        </div>
        {!currentResource.data && !error && (
          <p role="status">Đang tải dữ liệu quản trị…</p>
        )}
        {error && (
          <p role="alert" className="notice error">
            {error}
          </p>
        )}
        {action.message && (
          <p role="status" className="notice success">
            {action.message}
          </p>
        )}
        {['menu-items', 'tables', 'accounts'].includes(tab) && (
          <div className="admin-toolbar">
            <label>
              Tìm kiếm
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
            </label>
            <button
              className="primary-button"
              disabled={action.busy}
              onClick={() => newEditor(tab as Entity)}
            >
              Thêm mới
            </button>
          </div>
        )}
        {tab === 'menu-items' && (
          <section className="panel table-scroll">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Mã / Tên món</th>
                  <th>Nhóm</th>
                  <th>Giá</th>
                  <th>Tình trạng</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {menu.data?.items
                  .filter((item) =>
                    `${item.code} ${item.name}`
                      .toLowerCase()
                      .includes(search.toLowerCase()),
                  )
                  .map((item) => (
                    <tr key={item.id}>
                      <td>
                        <b>{item.name}</b>
                        <p>{item.code}</p>
                      </td>
                      <td>{item.category?.name}</td>
                      <td>{money(item.priceVnd)}</td>
                      <td>
                        {
                          options.status.find(
                            ([value]) => value === item.status,
                          )?.[1]
                        }
                      </td>
                      <td>
                        <div className="inline-actions">
                          <button
                            disabled={action.busy}
                            onClick={() => edit('menu-items', item)}
                          >
                            Sửa
                          </button>
                          <button
                            disabled={action.busy || item.hasTransactions}
                            title={
                              item.hasTransactions
                                ? 'Món đã có giao dịch; hãy chuyển sang ngừng bán.'
                                : undefined
                            }
                            onClick={() => {
                              if (window.confirm(`Xóa món ${item.name}?`))
                                void action.run(() =>
                                  apiRequest(
                                    `/api/admin/menu-items/${item.id}`,
                                    {
                                      method: 'DELETE',
                                    },
                                  ),
                                );
                            }}
                          >
                            Xóa
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </section>
        )}
        {tab === 'tables' && (
          <section className="panel table-scroll">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Bàn</th>
                  <th>Khu vực</th>
                  <th>Trạng thái</th>
                  <th>QR</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {tables.data?.items
                  .filter((item) =>
                    `${item.code} ${item.name} ${item.area}`
                      .toLowerCase()
                      .includes(search.toLowerCase()),
                  )
                  .map((item) => (
                    <tr key={item.id}>
                      <td>
                        {item.name}
                        <p>{item.code}</p>
                      </td>
                      <td>{item.area}</td>
                      <td>
                        {item.operationalStatus} · {item.status}
                      </td>
                      <td>
                        <TableQr table={item} />
                      </td>
                      <td>
                        <div className="inline-actions">
                          <button
                            disabled={action.busy}
                            onClick={() => edit('tables', item)}
                          >
                            Sửa
                          </button>
                          <button
                            disabled={action.busy}
                            onClick={() => {
                              const suffix = Array.from(
                                crypto.getRandomValues(new Uint8Array(16)),
                                (byte) => byte.toString(16).padStart(2, '0'),
                              ).join('');
                              const table = { ...item, qrCode: `QR-${suffix}` };
                              edit('tables', table);
                            }}
                          >
                            Tạo QR mới
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
            <p>
              Để dùng QR trên điện thoại, mở trang quản lý bằng địa chỉ mạng LAN
              hoặc tên miền mà điện thoại truy cập được trước khi tải QR.
            </p>
          </section>
        )}
        {tab === 'accounts' && (
          <section className="panel table-scroll">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Tài khoản</th>
                  <th>Họ tên</th>
                  <th>Vai trò</th>
                  <th>Trạng thái</th>
                  <th>Thao tác</th>
                </tr>
              </thead>
              <tbody>
                {accounts.data?.items
                  .filter((item) =>
                    `${item.username} ${item.fullName}`
                      .toLowerCase()
                      .includes(search.toLowerCase()),
                  )
                  .map((item) => (
                    <tr key={item.id}>
                      <td>{item.username}</td>
                      <td>{item.fullName}</td>
                      <td>{item.role}</td>
                      <td>{item.isActive ? 'Hoạt động' : 'Đã khóa'}</td>
                      <td>
                        <button
                          disabled={action.busy}
                          onClick={() => edit('accounts', item)}
                        >
                          Sửa / khóa
                        </button>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </section>
        )}
        {(tab === 'orders' || tab === 'revenue') && (
          <>
            <form
              className="admin-toolbar"
              onSubmit={(event) => {
                event.preventDefault();
                setQuery(
                  new URLSearchParams({
                    from,
                    to,
                    ...(tab === 'orders' && tableId ? { tableId } : {}),
                    ...(tab === 'orders' && status ? { status } : {}),
                  }).toString(),
                );
              }}
            >
              <label>
                Từ ngày
                <input
                  type="date"
                  value={from}
                  onChange={(event) => setFrom(event.target.value)}
                  required
                />
              </label>
              <label>
                Đến ngày
                <input
                  type="date"
                  value={to}
                  onChange={(event) => setTo(event.target.value)}
                  min={from}
                  required
                />
              </label>
              {tab === 'orders' && (
                <>
                  <label>
                    Bàn
                    <select
                      value={tableId}
                      onChange={(event) => setTableId(event.target.value)}
                    >
                      <option value="">Tất cả</option>
                      {tables.data?.items.map((item) => (
                        <option key={item.id} value={item.id}>
                          {item.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    Trạng thái
                    <select
                      value={status}
                      onChange={(event) => setStatus(event.target.value)}
                    >
                      <option value="">Tất cả</option>
                      {['OPEN', 'PAYMENT_PENDING', 'PAID', 'CANCELLED'].map(
                        (value) => (
                          <option key={value}>{value}</option>
                        ),
                      )}
                    </select>
                  </label>
                </>
              )}
              <button className="primary-button">Áp dụng</button>
            </form>
            <p>Thời gian thống kê theo giờ Việt Nam (UTC+7).</p>
          </>
        )}
        {tab === 'orders' && (
          <section className="panel table-scroll">
            <table className="admin-table">
              <thead>
                <tr>
                  <th>Đơn / Bàn</th>
                  <th>Thời gian tạo</th>
                  <th>Trạng thái</th>
                  <th>Tổng</th>
                  <th>Đã thu</th>
                  <th>Chi tiết</th>
                </tr>
              </thead>
              <tbody>
                {reports.data?.items.map((item) => (
                  <tr key={item.id}>
                    <td>
                      {item.id}
                      <p>{item.tableCode}</p>
                    </td>
                    <td>
                      {new Date(item.createdAt).toLocaleString('vi-VN', {
                        timeZone: 'Asia/Ho_Chi_Minh',
                      })}
                    </td>
                    <td>{item.status}</td>
                    <td>{money(item.totalVnd)}</td>
                    <td>{money(item.paidVnd)}</td>
                    <td>
                      <button
                        disabled={action.busy}
                        onClick={() =>
                          void action.run(async () => {
                            const order = await apiRequest<OrderDetailResponse>(
                              `/api/reports/orders/${item.id}`,
                            );
                            setDetails({
                              order,
                              invoices: {
                                orderId: order.id,
                                totalVnd: order.totalVnd,
                                paidVnd: order.paidVnd,
                                remainingVnd: order.remainingVnd,
                                invoices: order.invoices,
                              },
                            });
                          }, 'Đã tải chi tiết đơn.')
                        }
                      >
                        Xem
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
            {reports.data?.totalCount === 0 && <p>Không có đơn phù hợp.</p>}
          </section>
        )}
        {tab === 'revenue' && revenue.data && (
          <>
            <div className="stats-row">
              <div className="stat-card">
                <span>Doanh thu đã thu</span>
                <b>{money(revenue.data.totalRevenueVnd)}</b>
              </div>
              <div className="stat-card">
                <span>Giao dịch thu tiền</span>
                <b>{revenue.data.paymentCount}</b>
              </div>
              <div className="stat-card">
                <span>Đơn hoàn tất</span>
                <b>{revenue.data.completedOrderCount}</b>
              </div>
            </div>
            <section className="panel table-scroll">
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Ngày</th>
                    <th>Doanh thu</th>
                    <th>Giao dịch</th>
                    <th>Đơn hoàn tất</th>
                  </tr>
                </thead>
                <tbody>
                  {revenue.data.daily.map((day) => (
                    <tr key={day.date}>
                      <td>{day.date}</td>
                      <td>{money(day.revenueVnd)}</td>
                      <td>{day.paymentCount}</td>
                      <td>{day.completedOrderCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
            <section className="panel table-scroll">
              <h2>Chi tiết đơn có khoản thu trong kỳ</h2>
              <table className="admin-table">
                <thead>
                  <tr>
                    <th>Đơn / Bàn</th>
                    <th>Trạng thái</th>
                    <th>Tổng đơn</th>
                    <th>Đã thu trong kỳ</th>
                    <th>Số hóa đơn trong kỳ</th>
                  </tr>
                </thead>
                <tbody>
                  {revenue.data.orders.map((order) => (
                    <tr key={order.id}>
                      <td>
                        {order.id} · {order.tableCode}
                      </td>
                      <td>{order.status}</td>
                      <td>{money(order.totalVnd)}</td>
                      <td>{money(order.collectedVndInPeriod)}</td>
                      <td>{order.invoiceCount}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!revenue.data.orders.length && (
                <p>Không có khoản thu trong kỳ.</p>
              )}
            </section>
          </>
        )}
        {editor && (
          <Modal
            titleId="editor-title"
            onClose={() => {
              if (!action.busy) setEditor(null);
            }}
          >
            <h2 id="editor-title">{editor.id ? 'Chỉnh sửa' : 'Thêm mới'}</h2>
            <form onSubmit={save}>
              {Object.entries(editor.values).map(([field, value], index) => (
                <label key={field}>
                  {labels[field]}
                  {options[field] ? (
                    <select
                      value={value}
                      required
                      onChange={(event) =>
                        setEditor({
                          ...editor,
                          values: {
                            ...editor.values,
                            [field]: event.target.value,
                          },
                        })
                      }
                    >
                      {options[field].map(([key, label]) => (
                        <option
                          key={key}
                          value={key}
                          disabled={
                            field === 'operationalStatus' &&
                            key === 'INACTIVE' &&
                            editor.hasOpenSession
                          }
                        >
                          {label}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      autoFocus={index === 0}
                      type={
                        ['password', 'resetPassword'].includes(field)
                          ? 'password'
                          : field === 'priceVnd'
                            ? 'number'
                            : 'text'
                      }
                      min={field === 'priceVnd' ? 0 : undefined}
                      step={field === 'priceVnd' ? 1 : undefined}
                      minLength={field === 'password' ? 8 : undefined}
                      maxLength={field === 'description' ? 2000 : 200}
                      autoComplete={
                        field === 'password' ? 'new-password' : 'off'
                      }
                      required={
                        field !== 'description' &&
                        (!['password', 'resetPassword'].includes(field) ||
                          !editor.id)
                      }
                      value={value}
                      onChange={(event) =>
                        setEditor({
                          ...editor,
                          values: {
                            ...editor.values,
                            [field]: event.target.value,
                          },
                        })
                      }
                    />
                  )}
                </label>
              ))}
              {action.error && (
                <p role="alert" className="notice error">
                  {action.error}
                </p>
              )}
              <div className="inline-actions">
                <button className="primary-button" disabled={action.busy}>
                  Lưu
                </button>
                <button
                  type="button"
                  disabled={action.busy}
                  onClick={() => setEditor(null)}
                >
                  Hủy
                </button>
              </div>
            </form>
          </Modal>
        )}
        {details && (
          <Modal titleId="detail-title" onClose={() => setDetails(null)}>
            <h2 id="detail-title">
              {details.order.tableCode} · {details.order.id}
            </h2>
            {details.order.items.map((item) => (
              <p key={item.id}>
                {item.name} × {item.quantity} · {item.status} ·{' '}
                {money(item.unitPriceVnd)}
              </p>
            ))}
            <h3>Hóa đơn</h3>
            {details.invoices.invoices.map((invoice) => (
              <div key={invoice.id}>
                <p>
                  {invoice.id} · {invoice.paymentMethod} ·{' '}
                  {money(invoice.totalVnd)}
                </p>
                {invoice.allocations.map((line) => (
                  <small key={line.id}>
                    {line.itemName} × {line.quantity} ·{' '}
                  </small>
                ))}
              </div>
            ))}
            <button onClick={() => setDetails(null)}>Đóng</button>
          </Modal>
        )}
      </div>
    </div>
  );
}
