import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from 'react';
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
  OrderDetailResponse,
  OrdersReportResponse,
  RevenueReportResponse,
  TableDto,
} from '@cafe/contracts';
import { apiRequest, errorMessage, money } from '../../lib/api';
import {
  formatItemStatus,
  formatMenuStatus,
  formatOrderCode,
  formatOrderStatus,
  formatPaymentMethod,
  formatRole,
  formatTableState,
} from '../../lib/format';
import { useAction, useResource } from '../../lib/hooks';
import { shakeElement, useTween } from '../../lib/motion';
import { useMenuImageMap } from '../../lib/useMenuImages';
import { DrinkPhoto } from '../customer/menu-ui';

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
        size={96}
        marginSize={3}
        title={`Mã QR ${table.name}`}
      />
      <div className="table-qr-actions">
        <a href={url} target="_blank" rel="noreferrer">
          Mở thực đơn
        </a>
        <button type="button" className="btn sm" onClick={download}>
          Tải QR
        </button>
      </div>
    </div>
  );
}

export function Admin() {
  const [tab, setTab] = useState<Tab>('menu-items');
  const menuImages = useMenuImageMap();
  const menu = useResource<{ items: MenuItem[] }>(
    '/api/admin/menu-items',
    tab === 'menu-items',
  );
  const categories = useResource<{ items: CategoryDto[] }>(
    '/api/admin/categories',
    tab === 'menu-items',
  );
  const tables = useResource<{ items: TableDto[] }>(
    '/api/admin/tables',
    tab === 'tables' || tab === 'orders',
  );
  const accounts = useResource<{ items: AccountDto[] }>(
    '/api/admin/accounts',
    tab === 'accounts',
  );
  const [ordersFrom, setOrdersFrom] = useState(today);
  const [ordersTo, setOrdersTo] = useState(today);
  const [tableId, setTableId] = useState('');
  const [status, setStatus] = useState('');
  const [orderIdFilter, setOrderIdFilter] = useState('');
  const [ordersQuery, setOrdersQuery] = useState(() =>
    new URLSearchParams({ from: today(), to: today() }).toString(),
  );
  const [revenueFrom, setRevenueFrom] = useState(today);
  const [revenueTo, setRevenueTo] = useState(today);
  const [revenueQuery, setRevenueQuery] = useState(() =>
    new URLSearchParams({ from: today(), to: today() }).toString(),
  );
  const reports = useResource<OrdersReportResponse>(
    `/api/reports/orders?${ordersQuery}`,
    tab === 'orders',
  );
  const revenue = useResource<RevenueReportResponse>(
    `/api/reports/revenue?${revenueQuery}`,
    tab === 'revenue',
  );

  const reload = async () => {
    if (tab === 'menu-items') {
      await Promise.all([menu.reload(), categories.reload()]);
    } else if (tab === 'tables') {
      await tables.reload();
    } else if (tab === 'accounts') {
      await accounts.reload();
    } else if (tab === 'orders') {
      await reports.reload();
    } else {
      await revenue.reload();
    }
  };

  const action = useAction(reload);
  const [editor, setEditor] = useState<Editor | null>(null);
  const editorFormRef = useRef<HTMLFormElement>(null);
  const [deleteTarget, setDeleteTarget] = useState<MenuItem | null>(null);
  const [detailBusy, setDetailBusy] = useState(false);
  const [detailError, setDetailError] = useState('');
  const [details, setDetails] = useState<OrderDetailResponse | null>(null);
  const [search, setSearch] = useState('');

  const defaultCategoryId = categories.data?.items[0]?.id || '';
  useEffect(() => {
    if (
      editor?.entity === 'menu-items' &&
      !editor.values.categoryId &&
      defaultCategoryId
    ) {
      setEditor((prev) =>
        prev && prev.entity === 'menu-items' && !prev.values.categoryId
          ? {
              ...prev,
              values: { ...prev.values, categoryId: defaultCategoryId },
            }
          : prev,
      );
    }
  }, [editor?.entity, editor?.values.categoryId, defaultCategoryId]);

  const newEditor = (entity: Entity) => {
    action.clear();
    setEditor({
      entity,
      values:
        entity === 'menu-items'
          ? {
              code: '',
              priceVnd: '',
              name: '',
              categoryId: defaultCategoryId,
              status: 'CON_MON',
              description: '',
              imageUrl: '',
            }
          : entity === 'tables'
            ? {
                code: '',
                area: 'Tầng trệt',
                name: '',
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
  };

  const edit = (entity: Entity, item: object & { id: string }) => {
    action.clear();
    const fields =
      entity === 'menu-items'
        ? ['code', 'priceVnd', 'name', 'categoryId', 'status', 'description', 'imageUrl']
        : entity === 'tables'
          ? ['code', 'area', 'name', 'qrCode', 'operationalStatus']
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

  const openOrderDetail = async (orderId: string) => {
    if (detailBusy) return;
    setDetailBusy(true);
    setDetailError('');
    try {
      const order = await apiRequest<OrderDetailResponse>(
        `/api/reports/orders/${orderId}`,
      );
      setDetails(order);
    } catch (err) {
      setDetailError(errorMessage(err));
    } finally {
      setDetailBusy(false);
    }
  };

  const save = (event: FormEvent) => {
    event.preventDefault();
    if (!editor) return;
    const body: Record<string, unknown> = { ...editor.values };
    if (editor.entity === 'menu-items') {
      body.priceVnd = Number(body.priceVnd);
      if (!body.imageUrl) body.imageUrl = null;
    }
    if (editor.entity === 'accounts') {
      body.isActive = body.isActive === 'true';
      if (!body.password) delete body.password;
      if (!body.resetPassword) delete body.resetPassword;
    }
    void action.run(async () => {
      try {
        await apiRequest(
          `/api/admin/${editor.entity}${editor.id ? `/${editor.id}` : ''}`,
          { method: editor.id ? 'PATCH' : 'POST', body: JSON.stringify(body) },
        );
        setEditor(null);
      } catch (err) {
        shakeElement(editorFormRef.current);
        throw err;
      }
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
    imageUrl: 'Ảnh món (URL)',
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
    detailError ||
    (tab === 'menu-items'
      ? menu.error || categories.error
      : tab === 'tables'
        ? tables.error
        : tab === 'accounts'
          ? accounts.error
          : tab === 'orders'
            ? (reports.loading ? '' : reports.error)
            : revenue.error);

  const isLocalhostOrigin =
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';

  const normalizedSearch = search.trim().toLocaleLowerCase('vi');
  const filteredMenu = (menu.data?.items ?? []).filter((item) =>
    `${item.code} ${item.name}`.toLocaleLowerCase('vi').includes(normalizedSearch),
  );
  const filteredTables = (tables.data?.items ?? []).filter((item) =>
    `${item.code} ${item.name} ${item.area}`
      .toLocaleLowerCase('vi')
      .includes(normalizedSearch),
  );
  const filteredAccounts = (accounts.data?.items ?? []).filter((item) =>
    `${item.username} ${item.fullName}`
      .toLocaleLowerCase('vi')
      .includes(normalizedSearch),
  );

  const currentResource = {
    'menu-items': menu,
    tables,
    accounts,
    orders: reports,
    revenue,
  }[tab];

  const totalPeriodRevenue = revenue.data?.totalRevenueVnd ?? 0;
  const animatedRevenue = useTween(totalPeriodRevenue, 420);

  return (
    <div className="admin-live admin-shell">
      <aside className="admin-sidebar">
        <div className="admin-sidebar-head">Quản trị quán</div>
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
              type="button"
              className={`admin-nav-btn${tab === key ? ' active' : ''}`}
              aria-current={tab === key ? 'page' : undefined}
              onClick={() => {
                setTab(key);
                setSearch('');
                setDetailError('');
                action.clear();
              }}
            >
              <span className="admin-nav-icon">
                {key === 'menu-items' ? (
                  <IconCoffee size={17} />
                ) : key === 'tables' ? (
                  <IconQr size={17} />
                ) : key === 'accounts' ? (
                  <IconUsers size={17} />
                ) : key === 'orders' ? (
                  <IconReceipt size={17} />
                ) : (
                  <IconTrending size={17} />
                )}
              </span>
              {label}
            </button>
          ))}
        </nav>
      </aside>

      <div className="admin-main">
        <div className="page-heading">
          <h1>
            <span className="admin-rise">
              <span className="admin-rise-inner">Quản lý quán</span>
            </span>
          </h1>
          <button
            type="button"
            className="btn secondary sm"
            disabled={action.busy || (tab === 'orders' && reports.loading)}
            onClick={() => void reload()}
          >
            Tải lại dữ liệu
          </button>
        </div>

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
          <div className="admin-toolbar flat">
            <div className="admin-toolbar-fields">
              <label>
                Tìm kiếm
                <input
                  value={search}
                  placeholder="Lọc theo mã hoặc tên…"
                  onChange={(event) => setSearch(event.target.value)}
                />
              </label>
            </div>
            <button
              type="button"
              className="primary-button"
              disabled={action.busy}
              onClick={() => newEditor(tab as Entity)}
            >
              Thêm mới
            </button>
          </div>
        )}

        {(tab === 'orders' ? reports.loading : !currentResource.data) && !error && (
          <div className="admin-loading-shell">
            <p role="status" className="admin-loading-text">
              Đang tải dữ liệu quản trị…
            </p>
            <div className="admin-skeleton-panel" aria-hidden="true">
              <div className="admin-skeleton-row admin-shimmer" />
              <div
                className="admin-skeleton-row admin-shimmer"
                style={{ '--d': '60ms' } as CSSProperties}
              />
              <div
                className="admin-skeleton-row admin-shimmer"
                style={{ '--d': '120ms' } as CSSProperties}
              />
              <div
                className="admin-skeleton-row admin-shimmer"
                style={{ '--d': '180ms' } as CSSProperties}
              />
            </div>
          </div>
        )}

        {tab === 'menu-items' && menu.data && (
          <section className="panel table-panel">
            <div className="table-scroll">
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
                  {filteredMenu.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="table-empty-cell">
                        Không có món phù hợp với từ khóa tìm kiếm.
                      </td>
                    </tr>
                  ) : (
                    filteredMenu.map((item) => {
                      const st = formatMenuStatus(item.status);
                      return (
                        <tr key={item.id}>
                          <td>
                            <div className="cell-primary">
                              <b>{item.name}</b>
                              <p>{item.code}</p>
                            </div>
                          </td>
                          <td>{item.category?.name}</td>
                          <td className="cell-num">{money(item.priceVnd)}</td>
                          <td>
                            <span className={`status-pill ${st.tone}`}>
                              {st.label}
                            </span>
                          </td>
                          <td>
                            <div className="inline-actions">
                              <button
                                type="button"
                                className="btn sm"
                                disabled={action.busy}
                                onClick={() => edit('menu-items', item)}
                              >
                                Sửa
                              </button>
                              <button
                                type="button"
                                className="btn danger sm"
                                disabled={action.busy || item.hasTransactions}
                                title={
                                  item.hasTransactions
                                    ? 'Món đã có giao dịch; hãy chuyển sang ngừng bán.'
                                    : undefined
                                }
                                onClick={() => {
                                  action.clear();
                                  setDeleteTarget(item);
                                }}
                              >
                                Xóa
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {tab === 'tables' && tables.data && (
          <>
            {isLocalhostOrigin && (
              <p className="notice amber" role="status">
                Bạn đang mở trang quản lý tại <code>{window.location.origin}</code>. Mã
                QR tải từ địa chỉ localhost sẽ không quét được trên điện thoại; hãy mở
                bằng địa chỉ IP mạng LAN hoặc tên miền công khai trước khi in QR.
              </p>
            )}
            <section className="panel table-panel">
              <div className="table-scroll">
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
                    {filteredTables.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="table-empty-cell">
                          Không có bàn phù hợp với từ khóa tìm kiếm.
                        </td>
                      </tr>
                    ) : (
                      filteredTables.map((item) => {
                        const state = formatTableState(
                          item.operationalStatus,
                          item.status,
                        );
                        return (
                          <tr key={item.id}>
                            <td>
                              <div className="cell-primary">
                                <b>{item.name}</b>
                                <p>{item.code}</p>
                              </div>
                            </td>
                            <td>{item.area}</td>
                            <td>
                              <span className={`status-pill ${state.tone}`}>
                                {state.label}
                              </span>
                            </td>
                            <td>
                              <TableQr table={item} />
                            </td>
                            <td>
                              <div className="inline-actions">
                                <button
                                  type="button"
                                  className="btn sm"
                                  disabled={action.busy}
                                  onClick={() => edit('tables', item)}
                                >
                                  Sửa
                                </button>
                                <button
                                  type="button"
                                  className="btn sm"
                                  disabled={action.busy}
                                  onClick={() => {
                                    const suffix = Array.from(
                                      crypto.getRandomValues(
                                        new Uint8Array(16),
                                      ),
                                      (byte) =>
                                        byte.toString(16).padStart(2, '0'),
                                    ).join('');
                                    const nextTable = {
                                      ...item,
                                      qrCode: `QR-${suffix}`,
                                    };
                                    edit('tables', nextTable);
                                  }}
                                >
                                  Tạo QR mới
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
              {!isLocalhostOrigin && (
                <p className="table-panel-note">
                  Để quét QR trên điện thoại, mở trang quản lý bằng địa chỉ mạng LAN
                  hoặc tên miền mà điện thoại truy cập được trước khi tải ảnh QR.
                </p>
              )}
            </section>
          </>
        )}

        {tab === 'accounts' && accounts.data && (
          <section className="panel table-panel">
            <div className="table-scroll">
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
                  {filteredAccounts.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="table-empty-cell">
                        Không có tài khoản phù hợp với từ khóa tìm kiếm.
                      </td>
                    </tr>
                  ) : (
                    filteredAccounts.map((item) => (
                      <tr key={item.id}>
                        <td className="mono-code">{item.username}</td>
                        <td>{item.fullName}</td>
                        <td className="cell-role">
                          {formatRole(item.role)}
                        </td>
                        <td>
                          <span
                            className={`status-pill ${item.isActive ? 'green' : 'red'}`}
                          >
                            {item.isActive ? 'Hoạt động' : 'Đã khóa'}
                          </span>
                        </td>
                        <td>
                          <button
                            type="button"
                            className="btn sm"
                            disabled={action.busy}
                            onClick={() => edit('accounts', item)}
                          >
                            Sửa / khóa
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {(tab === 'orders' || tab === 'revenue') && (
          <>
            <form
              className="admin-toolbar"
              onSubmit={(event) => {
                event.preventDefault();
                if (tab === 'orders') {
                  if (reports.loading) return;
                  const orderId = orderIdFilter.trim();
                  const query = new URLSearchParams({
                    ...(orderId ? { orderId } : {}),
                    ...(ordersFrom ? { from: ordersFrom } : {}),
                    ...(ordersTo ? { to: ordersTo } : {}),
                    ...(tableId ? { tableId } : {}),
                    ...(status ? { status } : {}),
                  }).toString();
                  if (query === ordersQuery) void reports.reload();
                  else setOrdersQuery(query);
                } else {
                  setRevenueQuery(
                    new URLSearchParams({
                      from: revenueFrom,
                      to: revenueTo,
                    }).toString(),
                  );
                }
              }}
            >
              <div className="admin-toolbar-fields">
                {tab === 'orders' && (
                  <label>
                    Mã đơn
                    <input
                      type="search"
                      value={orderIdFilter}
                      maxLength={200}
                      placeholder="ORD-ABC123"
                      onChange={(event) => setOrderIdFilter(event.target.value)}
                    />
                  </label>
                )}
                <label>
                  Từ ngày
                  <input
                    type="date"
                    value={tab === 'orders' ? ordersFrom : revenueFrom}
                    onChange={(event) =>
                      tab === 'orders'
                        ? setOrdersFrom(event.target.value)
                        : setRevenueFrom(event.target.value)
                    }
                    required={tab === 'revenue'}
                  />
                </label>
                <label>
                  Đến ngày
                  <input
                    type="date"
                    value={tab === 'orders' ? ordersTo : revenueTo}
                    onChange={(event) =>
                      tab === 'orders'
                        ? setOrdersTo(event.target.value)
                        : setRevenueTo(event.target.value)
                    }
                    min={tab === 'orders' ? ordersFrom : revenueFrom}
                    required={tab === 'revenue'}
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
                        {(
                          [
                            ['OPEN', 'Đang phục vụ'],
                            ['PAYMENT_PENDING', 'Chờ thanh toán'],
                            ['PAID', 'Đã thanh toán'],
                            ['CANCELLED', 'Đã hủy'],
                          ] as const
                        ).map(([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>
                  </>
                )}
              </div>
              <button type="submit" className="primary-button" disabled={tab === 'orders' && reports.loading}>
                Áp dụng
              </button>
            </form>
            <p className="admin-footnote">
              Thời gian thống kê theo giờ Việt Nam (UTC+7).
              {tab === 'orders' && ' Xóa cả hai ngày để tìm mã trong toàn bộ lịch sử.'}
            </p>
          </>
        )}
        {tab === 'orders' && !reports.loading && !reports.error && reports.data && (
          <section className="panel table-panel">
            <div className="table-scroll">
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
                  {reports.data?.items.map((item) => {
                    const st = formatOrderStatus(item.status);
                    return (
                      <tr key={item.id}>
                        <td>
                          <div className="cell-primary">
                            <b className="mono-code" title={item.id}>
                              {formatOrderCode(item.id)}
                            </b>
                            <p>{item.tableCode}</p>
                          </div>
                        </td>
                        <td className="tabular">
                          {new Date(item.createdAt).toLocaleString('vi-VN', {
                            timeZone: 'Asia/Ho_Chi_Minh',
                          })}
                        </td>
                        <td>
                          <span className={`status-pill ${st.tone}`}>
                            {st.label}
                          </span>
                        </td>
                        <td className="cell-num">{money(item.totalVnd)}</td>
                        <td className="cell-num">{money(item.paidVnd)}</td>
                        <td>
                          <button
                            type="button"
                            className="btn sm"
                            disabled={detailBusy}
                            onClick={() => void openOrderDetail(item.id)}
                          >
                            Xem
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {reports.data?.totalCount === 0 && (
              <p className="table-panel-note">
                Không có đơn phù hợp trong khoảng lọc đã chọn.
              </p>
            )}
          </section>
        )}

        {tab === 'revenue' && revenue.data && (
          <div className="admin-section-enter" key="revenue-view">
            <div className="stats-row">
              <div
                className="stat-card is-primary"
                style={{ '--d': '0ms' } as CSSProperties}
              >
                <span>Doanh thu đã thu</span>
                <b>{money(animatedRevenue)}</b>
              </div>
              <div
                className="stat-card"
                style={{ '--d': '55ms' } as CSSProperties}
              >
                <span>Giao dịch thu tiền</span>
                <b>{revenue.data.paymentCount}</b>
              </div>
              <div
                className="stat-card"
                style={{ '--d': '110ms' } as CSSProperties}
              >
                <span>Đơn hoàn tất</span>
                <b>{revenue.data.completedOrderCount}</b>
              </div>
            </div>

            <section className="panel table-panel">
              <div className="table-panel-head">
                <h2>Doanh thu theo ngày</h2>
              </div>
              <div className="table-scroll">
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
                    {revenue.data.daily.map((day) => {
                      const share =
                        totalPeriodRevenue > 0
                          ? Math.round(
                              (day.revenueVnd / totalPeriodRevenue) * 100,
                            )
                          : 0;
                      return (
                        <tr key={day.date}>
                          <td className="tabular">{day.date}</td>
                          <td>
                            <div className="rev-value-cell">
                              <span className="cell-num">
                                {money(day.revenueVnd)}
                              </span>
                              {share > 0 && (
                                <span className="rev-share-wrap">
                                  <span
                                    className="rev-bar-track"
                                    aria-hidden="true"
                                  >
                                    <span
                                      className="rev-bar-fill"
                                      style={{ width: `${share}%` }}
                                    />
                                  </span>
                                  <span className="rev-share tabular">
                                    {share}%
                                  </span>
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="cell-num">{day.paymentCount}</td>
                          <td className="cell-num">
                            {day.completedOrderCount}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {!revenue.data.daily.length && (
                <p className="table-panel-note">
                  Chưa có dữ liệu doanh thu theo ngày trong kỳ này.
                </p>
              )}
            </section>

            <section className="panel table-panel">
              <div className="table-panel-head">
                <h2>Chi tiết đơn có khoản thu trong kỳ</h2>
              </div>
              <div className="table-scroll">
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
                    {revenue.data.orders.map((order) => {
                      const st = formatOrderStatus(order.status);
                      return (
                        <tr key={order.id}>
                          <td className="mono-code" title={order.id}>
                            {formatOrderCode(order.id)} · {order.tableCode}
                          </td>
                          <td>
                            <span className={`status-pill ${st.tone}`}>
                              {st.label}
                            </span>
                          </td>
                          <td className="cell-num">{money(order.totalVnd)}</td>
                          <td className="cell-num">
                            {money(order.collectedVndInPeriod)}
                          </td>
                          <td className="cell-num">{order.invoiceCount}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {!revenue.data.orders.length && (
                <p className="table-panel-note">
                  Không có khoản thu nào trong khoảng thời gian đã chọn.
                </p>
              )}
            </section>
          </div>
        )}

        {editor && (
          <Modal
            titleId="editor-title"
            className="admin-dialog editor-dialog"
            surfaceClassName="admin-dialog-surface"
            onClose={() => {
              if (!action.busy) {
                action.clear();
                setEditor(null);
              }
            }}
          >
            <span className="admin-sheet-handle" aria-hidden="true" />
            <h2 id="editor-title">{editor.id ? 'Chỉnh sửa' : 'Thêm mới'}</h2>
            <form
              ref={editorFormRef}
              className="editor-form-grid"
              onSubmit={save}
            >
              {Object.entries(editor.values).map(([field, value], index) => {
                const trimmedImg = field === 'imageUrl' ? value.trim() : '';
                const previewableImage =
                  trimmedImg &&
                  (trimmedImg.startsWith('/') ||
                    trimmedImg.startsWith('https://'));
                const fullWidth = [
                  'name',
                  'description',
                  'imageUrl',
                  'password',
                  'resetPassword',
                ].includes(field);
                return (
                  <label
                    key={field}
                    className={fullWidth ? 'editor-field-full' : undefined}
                  >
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
                      <>
                        <input
                          autoFocus={index === 0}
                          type={
                            ['password', 'resetPassword'].includes(field)
                              ? 'password'
                              : field === 'priceVnd'
                                ? 'number'
                                : 'text'
                          }
                          min={field === 'priceVnd' ? 1 : undefined}
                          max={field === 'priceVnd' ? 10_000_000 : undefined}
                          step={field === 'priceVnd' ? 1 : undefined}
                          minLength={
                            ['password', 'resetPassword'].includes(field)
                              ? 8
                              : undefined
                          }
                          maxLength={
                            field === 'description'
                              ? 2000
                              : field === 'imageUrl'
                                ? 1000
                                : 200
                          }
                          placeholder={
                            field === 'imageUrl'
                              ? '/drinks/... hoặc https://...'
                              : field === 'resetPassword'
                                ? 'Để trống nếu không đổi mật khẩu'
                                : undefined
                          }
                          autoComplete={
                            ['password', 'resetPassword'].includes(field)
                              ? 'new-password'
                              : 'off'
                          }
                          required={
                            field !== 'description' &&
                            field !== 'imageUrl' &&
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
                        {previewableImage && (
                          <div className="editor-image-preview">
                            <img src={trimmedImg} alt="Xem trước ảnh món" />
                          </div>
                        )}
                      </>
                    )}
                  </label>
                );
              })}
              {action.error && (
                <p role="alert" className="notice error">
                  {action.error}
                </p>
              )}
              <div className="inline-actions">
                <button
                  type="submit"
                  className="primary-button"
                  disabled={action.busy}
                >
                  Lưu
                </button>
                <button
                  type="button"
                  className="btn secondary"
                  disabled={action.busy}
                  onClick={() => {
                    action.clear();
                    setEditor(null);
                  }}
                >
                  Hủy
                </button>
              </div>
            </form>
          </Modal>
        )}

        {deleteTarget && (
          <Modal
            titleId="confirm-delete-title"
            className="admin-dialog"
            surfaceClassName="admin-dialog-surface"
            onClose={() => {
              if (!action.busy) setDeleteTarget(null);
            }}
          >
            <span className="admin-sheet-handle" aria-hidden="true" />
            <h2 id="confirm-delete-title">Xác nhận xóa món</h2>
            <p className="confirm-delete-copy">
              Bạn có chắc muốn xóa món <strong>{deleteTarget.name}</strong> (
              <span className="mono-code">{deleteTarget.code}</span>)? Thao tác
              này không thể hoàn tác.
            </p>
            <div className="detail-modal-foot inline-actions">
              <button
                type="button"
                className="btn secondary"
                disabled={action.busy}
                onClick={() => setDeleteTarget(null)}
              >
                Hủy
              </button>
              <button
                type="button"
                className="btn danger"
                disabled={action.busy}
                onClick={() => {
                  const id = deleteTarget.id;
                  void action.run(async () => {
                    await apiRequest(`/api/admin/menu-items/${id}`, {
                      method: 'DELETE',
                    });
                    setDeleteTarget(null);
                  }, 'Đã xóa món khỏi thực đơn.');
                }}
              >
                Xóa món
              </button>
            </div>
          </Modal>
        )}

        {details && (
          <Modal
            titleId="detail-title"
            className="admin-dialog"
            surfaceClassName="admin-dialog-surface"
            onClose={() => setDetails(null)}
          >
            <span className="admin-sheet-handle" aria-hidden="true" />
            <h2 id="detail-title" title={details.id}>
              {details.tableCode} · {formatOrderCode(details.id)}
            </h2>
            <div className="detail-list">
              {details.items.map((item) => {
                const st = formatItemStatus(item.status);
                const cancelled = item.status === 'CANCELLED';
                return (
                  <div className="detail-item-row" key={item.id}>
                    <div className="detail-item-lead">
                      <DrinkPhoto
                        name={item.name}
                        imageUrl={menuImages.get(item.menuItemId)}
                        sizeClass="is-order"
                        dim={cancelled}
                      />
                      <p>
                        <strong>{item.name}</strong> × {item.quantity} ·{' '}
                        <span className={`status-pill ${st.tone}`}>
                          {st.label}
                        </span>
                      </p>
                    </div>
                    <span className="cell-num">
                      {money(item.unitPriceVnd * item.quantity)}
                    </span>
                  </div>
                );
              })}
            </div>
            <h3 className="detail-section-title">Hóa đơn</h3>
            {details.invoices.length === 0 && (
              <p className="pos-empty">Chưa có hóa đơn cho đơn này.</p>
            )}
            {details.invoices.map((invoice) => (
              <div className="detail-invoice-card" key={invoice.id}>
                <p>
                  <span className="mono-code" title={invoice.id}>
                    {formatOrderCode(invoice.id)}
                  </span>{' '}
                  · {formatPaymentMethod(invoice.paymentMethod)} ·{' '}
                  {money(invoice.totalVnd)}
                </p>
                <small>
                  {invoice.allocations
                    .map((line) => `${line.itemName} × ${line.quantity}`)
                    .join(' · ')}
                </small>
              </div>
            ))}
            <div className="detail-modal-foot">
              <button
                type="button"
                className="btn secondary"
                onClick={() => setDetails(null)}
              >
                Đóng
              </button>
            </div>
          </Modal>
        )}
      </div>
    </div>
  );
}
