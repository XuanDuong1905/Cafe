import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import type {
  AdminTableDto,
  CatalogMenuItemDto,
  CategoryDto,
  ItemStatus,
  MenuItemStatus,
  OrderStatus,
  StaffAccountDto,
  StaffRole,
} from '@cafe/contracts';

import {
  createAdminAccount,
  createAdminMenuItem,
  createAdminTable,
  deleteAdminMenuItem,
  fetchAdminAccounts,
  fetchAdminMenu,
  fetchAdminTables,
  fetchOrderDetail,
  fetchOrdersReport,
  fetchRevenueReport,
  regenerateAdminTableQr,
  updateAdminAccount,
  updateAdminMenuItem,
  updateAdminTable,
  type AdminOrderDetailResult,
  type OrderReportRowDto,
  type PaymentMethod,
  type RevenueReportResponse,
} from './api';
import { ApiClientError, ROLE_LABELS } from './auth-store';
import { QrCodeModal } from './QrCodeModal';
import './admin.css';

type AdminScreen = 'overview' | 'menu' | 'tables' | 'accounts' | 'orders' | 'revenue';

export interface AdminProps {
  currentUser?: StaffAccountDto | null;
  onLogout?: () => void;
}

const NAV_ITEMS: Array<{ id: AdminScreen; label: string }> = [
  { id: 'overview', label: 'Tổng quan' },
  { id: 'menu', label: 'Thực đơn & Giá bán' },
  { id: 'tables', label: 'Bàn & Mã QR' },
  { id: 'accounts', label: 'Tài khoản nhân viên' },
  { id: 'orders', label: 'Tra cứu đơn hàng' },
  { id: 'revenue', label: 'Thống kê doanh thu' },
];

const MENU_STATUS_LABELS: Record<MenuItemStatus, string> = {
  CON_MON: 'Còn món',
  TAM_HET: 'Tạm hết',
  NGUNG_BAN: 'Ngừng bán',
};

const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  OPEN: 'Đang mở',
  PAYMENT_PENDING: 'Chờ thanh toán',
  PAID: 'Đã thanh toán',
  CANCELLED: 'Đã hủy',
};

const ITEM_STATUS_LABELS: Record<ItemStatus, string> = {
  CONFIRMED: 'Chờ pha chế',
  PREPARING: 'Đang pha chế',
  READY: 'Đã pha xong',
  SERVED: 'Đã giao',
  UNAVAILABLE: 'Chờ xử lý (hết)',
  CANCELLED: 'Đã hủy',
};

const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  CASH: 'Tiền mặt',
  BANK_TRANSFER: 'Chuyển khoản',
};

function fmtVnd(amount: number): string {
  return `${amount.toLocaleString('vi-VN')}đ`;
}

function fmtDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString('vi-VN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getTodayIso(): string {
  const now = new Date();
  const offset = now.getTimezoneOffset() * 60_000;
  return new Date(now.getTime() - offset).toISOString().slice(0, 10);
}

function getDaysAgoIso(days: number): string {
  const d = new Date(Date.now() - days * 86_400_000);
  const offset = d.getTimezoneOffset() * 60_000;
  return new Date(d.getTime() - offset).toISOString().slice(0, 10);
}

function getErrorMessage(err: unknown, fallback: string): string {
  if (err instanceof ApiClientError) return err.message;
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

export function Admin({ currentUser, onLogout }: AdminProps) {
  const [screen, setScreen] = useState<AdminScreen>('overview');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Overview state (Q-01)
  const [overviewLoading, setOverviewLoading] = useState(false);
  const [overviewTodayRevenue, setOverviewTodayRevenue] = useState<RevenueReportResponse | null>(null);
  const [overviewRecentOrders, setOverviewRecentOrders] = useState<OrderReportRowDto[]>([]);
  const [overviewIsMock, setOverviewIsMock] = useState(false);

  // Menu state
  const [dishes, setDishes] = useState<CatalogMenuItemDto[]>([]);
  const [categories, setCategories] = useState<CategoryDto[]>([]);
  const [menuLoading, setMenuLoading] = useState(false);
  const [menuSearch, setMenuSearch] = useState('');
  const [menuCategoryFilter, setMenuCategoryFilter] = useState('ALL');
  const [menuStatusFilter, setMenuStatusFilter] = useState<'ALL' | MenuItemStatus>('ALL');

  // Dish modal state
  const [dishModalMode, setDishModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingDish, setEditingDish] = useState<CatalogMenuItemDto | null>(null);
  const [dishCode, setDishCode] = useState('');
  const [dishName, setDishName] = useState('');
  const [dishCategoryId, setDishCategoryId] = useState('');
  const [dishPrice, setDishPrice] = useState('35000');
  const [dishStatus, setDishStatus] = useState<MenuItemStatus>('CON_MON');
  const [dishDesc, setDishDesc] = useState('');
  const [dishSaving, setDishSaving] = useState(false);

  // Tables state
  const [tables, setTables] = useState<AdminTableDto[]>([]);
  const [tablesLoading, setTablesLoading] = useState(false);
  const [qrTable, setQrTable] = useState<AdminTableDto | null>(null);

  // Table modal state
  const [tableModalMode, setTableModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingTable, setEditingTable] = useState<AdminTableDto | null>(null);
  const [tableCode, setTableCode] = useState('');
  const [tableName, setTableName] = useState('');
  const [tableArea, setTableArea] = useState('Tầng trệt');
  const [tableQr, setTableQr] = useState('');
  const [tableSaving, setTableSaving] = useState(false);

  // Accounts state
  const [accounts, setAccounts] = useState<StaffAccountDto[]>([]);
  const [accountsLoading, setAccountsLoading] = useState(false);
  const [accountSearch, setAccountSearch] = useState('');
  const [accountRoleFilter, setAccountRoleFilter] = useState<'ALL' | StaffRole>('ALL');
  const [confirmLockAccount, setConfirmLockAccount] = useState<StaffAccountDto | null>(null);

  // Account modal state
  const [accountModalMode, setAccountModalMode] = useState<'create' | 'edit' | null>(null);
  const [editingAccount, setEditingAccount] = useState<StaffAccountDto | null>(null);
  const [accUsername, setAccUsername] = useState('');
  const [accFullName, setAccFullName] = useState('');
  const [accRole, setAccRole] = useState<StaffRole>('SERVER');
  const [accPassword, setAccPassword] = useState('');
  const [accSaving, setAccSaving] = useState(false);

  // Orders report state
  const [orderCodeFilter, setOrderCodeFilter] = useState('');
  const [orderFrom, setOrderFrom] = useState(() => getDaysAgoIso(7));
  const [orderTo, setOrderTo] = useState(() => getTodayIso());
  const [orderTableId, setOrderTableId] = useState('');
  const [orderStatus, setOrderStatus] = useState<'' | OrderStatus>('');
  const [orderRows, setOrderRows] = useState<OrderReportRowDto[]>([]);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [ordersIsMock, setOrdersIsMock] = useState(false);

  // Order detail modal state (Q-05 / FR-A14 read-only)
  const [orderDetailOpen, setOrderDetailOpen] = useState(false);
  const [orderDetailLoading, setOrderDetailLoading] = useState(false);
  const [orderDetailError, setOrderDetailError] = useState('');
  const [orderDetail, setOrderDetail] = useState<AdminOrderDetailResult | null>(null);

  // Revenue report state
  const [revFrom, setRevFrom] = useState(() => getDaysAgoIso(7));
  const [revTo, setRevTo] = useState(() => getTodayIso());
  const [revenueData, setRevenueData] = useState<RevenueReportResponse | null>(null);
  const [revenueLoading, setRevenueLoading] = useState(false);
  const [revenueIsMock, setRevenueIsMock] = useState(false);

  const loadMenu = useCallback(async () => {
    setMenuLoading(true);
    try {
      const res = await fetchAdminMenu();
      setDishes(res.items);
      setCategories(res.categories);
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Không thể tải danh sách thực đơn.'));
    } finally {
      setMenuLoading(false);
    }
  }, []);

  const loadTables = useCallback(async () => {
    setTablesLoading(true);
    try {
      const res = await fetchAdminTables();
      setTables(res.items);
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Không thể tải danh sách bàn.'));
    } finally {
      setTablesLoading(false);
    }
  }, []);

  const loadAccounts = useCallback(async () => {
    setAccountsLoading(true);
    try {
      const res = await fetchAdminAccounts();
      setAccounts(res.items);
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Không thể tải danh sách tài khoản nhân viên.'));
    } finally {
      setAccountsLoading(false);
    }
  }, []);

  const loadOrdersReport = useCallback(
    async (filters?: {
      from?: string;
      to?: string;
      tableId?: string;
      status?: '' | OrderStatus;
      orderCode?: string;
    }) => {
      setOrdersLoading(true);
      setError('');
      try {
        const f = filters ?? {
          from: orderFrom,
          to: orderTo,
          tableId: orderTableId,
          status: orderStatus,
          orderCode: orderCodeFilter,
        };
        const res = await fetchOrdersReport({
          from: f.from || undefined,
          to: f.to || undefined,
          tableId: f.tableId || undefined,
          status: f.status || undefined,
          orderCode: f.orderCode || undefined,
        });
        setOrderRows(res.data.items);
        setOrdersIsMock(res.isMock);
      } catch (err: unknown) {
        // NFR-A08: Do not present stale query results when a report query fails or is invalid
        setOrderRows([]);
        setError(getErrorMessage(err, 'Không thể tải danh sách đơn hàng.'));
      } finally {
        setOrdersLoading(false);
      }
    },
    [orderFrom, orderTo, orderTableId, orderStatus, orderCodeFilter],
  );

  const openOrderDetailModal = useCallback(async (orderId: string) => {
    setOrderDetailOpen(true);
    setOrderDetailLoading(true);
    setOrderDetailError('');
    setOrderDetail(null);
    try {
      const detail = await fetchOrderDetail(orderId);
      setOrderDetail(detail);
    } catch (err: unknown) {
      setOrderDetailError(getErrorMessage(err, 'Không thể tải chi tiết đơn hàng.'));
    } finally {
      setOrderDetailLoading(false);
    }
  }, []);

  const loadRevenueReport = useCallback(
    async (range?: { from: string; to: string }) => {
      const target = range ?? { from: revFrom, to: revTo };
      setRevenueLoading(true);
      setError('');
      try {
        const res = await fetchRevenueReport(target);
        setRevenueData(res.data);
        setRevenueIsMock(res.isMock);
      } catch (err: unknown) {
        setRevenueData(null);
        setError(getErrorMessage(err, 'Không thể tải thống kê doanh thu.'));
      } finally {
        setRevenueLoading(false);
      }
    },
    [revFrom, revTo],
  );

  const loadOverview = useCallback(async () => {
    setOverviewLoading(true);
    setError('');
    const today = getTodayIso();
    try {
      const [menuRes, tablesRes, revRes, ordersRes] = await Promise.all([
        fetchAdminMenu(),
        fetchAdminTables(),
        fetchRevenueReport({ from: today, to: today }),
        fetchOrdersReport({ from: getDaysAgoIso(7), to: today }),
      ]);
      setDishes(menuRes.items);
      setCategories(menuRes.categories);
      setTables(tablesRes.items);
      setOverviewTodayRevenue(revRes.data);
      setOverviewRecentOrders(ordersRes.data.items.slice(0, 5));
      setOverviewIsMock(revRes.isMock || ordersRes.isMock);
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Không thể tải dữ liệu tổng quan quản trị.'));
    } finally {
      setOverviewLoading(false);
    }
  }, []);

  useEffect(() => {
    if (screen === 'overview') {
      void loadOverview();
    } else if (screen === 'menu') {
      void loadMenu();
    } else if (screen === 'tables') {
      void loadTables();
    } else if (screen === 'accounts') {
      void loadAccounts();
    } else if (screen === 'orders') {
      void loadTables();
      void loadOrdersReport({
        from: orderFrom,
        to: orderTo,
        tableId: orderTableId,
        status: orderStatus,
        orderCode: orderCodeFilter,
      });
    } else if (screen === 'revenue') {
      void loadRevenueReport({ from: revFrom, to: revTo });
    }
    // Load initial data when switching admin tabs; filter changes apply on explicit submit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [screen]);

  const switchScreen = (next: AdminScreen) => {
    setScreen(next);
    setNotice('');
    setError('');
  };

  // ==================== MENU HANDLERS ====================
  const filteredDishes = useMemo(() => {
    const q = menuSearch.trim().toLowerCase();
    return dishes.filter((item) => {
      if (menuCategoryFilter !== 'ALL' && item.categoryId !== menuCategoryFilter) return false;
      if (menuStatusFilter !== 'ALL' && item.status !== menuStatusFilter) return false;
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !item.code.toLowerCase().includes(q) &&
        !item.description.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [dishes, menuSearch, menuCategoryFilter, menuStatusFilter]);

  const openCreateDishModal = () => {
    setEditingDish(null);
    setDishCode('');
    setDishName('');
    setDishCategoryId(categories[0]?.id ?? '');
    setDishPrice('35000');
    setDishStatus('CON_MON');
    setDishDesc('');
    setDishModalMode('create');
    setError('');
    setNotice('');
  };

  const openEditDishModal = (dish: CatalogMenuItemDto) => {
    setEditingDish(dish);
    setDishCode(dish.code);
    setDishName(dish.name);
    setDishCategoryId(dish.categoryId);
    setDishPrice(String(dish.priceVnd));
    setDishStatus(dish.status);
    setDishDesc(dish.description);
    setDishModalMode('edit');
    setError('');
    setNotice('');
  };

  const handleSaveDish = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setNotice('');
    const parsedPrice = Number(dishPrice);
    if (!Number.isInteger(parsedPrice) || parsedPrice <= 0) {
      setError('Giá bán phải là số nguyên dương (VND).');
      return;
    }

    setDishSaving(true);
    try {
      if (dishModalMode === 'create') {
        const { item } = await createAdminMenuItem({
          code: dishCode.trim() || undefined,
          name: dishName,
          description: dishDesc,
          priceVnd: parsedPrice,
          status: dishStatus,
          categoryId: dishCategoryId,
        });
        setDishes((prev) => [...prev, item]);
        setNotice(`Đã thêm món "${item.name}" (${fmtVnd(item.priceVnd)}).`);
      } else if (dishModalMode === 'edit' && editingDish) {
        const { item } = await updateAdminMenuItem(editingDish.id, {
          code: dishCode.trim() || undefined,
          name: dishName,
          description: dishDesc,
          priceVnd: parsedPrice,
          status: dishStatus,
          categoryId: dishCategoryId,
        });
        setDishes((prev) => prev.map((d) => (d.id === item.id ? item : d)));
        setNotice(
          `Đã cập nhật "${item.name}" (${fmtVnd(item.priceVnd)}). Đơn đã tạo trước đó vẫn giữ nguyên đơn giá cũ.`,
        );
      }
      setDishModalMode(null);
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Không thể lưu thông tin món.'));
    } finally {
      setDishSaving(false);
    }
  };

  const handleCycleDishStatus = async (dish: CatalogMenuItemDto) => {
    const cycle: MenuItemStatus[] = ['CON_MON', 'TAM_HET', 'NGUNG_BAN'];
    const nextStatus = cycle[(cycle.indexOf(dish.status) + 1) % cycle.length] ?? 'CON_MON';
    setError('');
    setNotice('');
    try {
      const { item } = await updateAdminMenuItem(dish.id, { status: nextStatus });
      setDishes((prev) => prev.map((d) => (d.id === item.id ? item : d)));
      setNotice(`Đã chuyển "${item.name}" sang trạng thái ${MENU_STATUS_LABELS[item.status]}.`);
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Không thể cập nhật tình trạng món.'));
    }
  };

  const handleDeleteDish = async (dish: CatalogMenuItemDto) => {
    setError('');
    setNotice('');
    try {
      await deleteAdminMenuItem(dish.id);
      setDishes((prev) => prev.filter((d) => d.id !== dish.id));
      setNotice(`Đã xóa món "${dish.name}" khỏi thực đơn.`);
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Không thể xóa món.'));
    }
  };

  // ==================== TABLE HANDLERS ====================
  const openCreateTableModal = () => {
    setEditingTable(null);
    setTableCode('');
    setTableName('');
    setTableArea('Tầng trệt');
    setTableQr('');
    setTableModalMode('create');
    setError('');
    setNotice('');
  };

  const openEditTableModal = (table: AdminTableDto) => {
    setEditingTable(table);
    setTableCode(table.code);
    setTableName(table.name);
    setTableArea(table.area);
    setTableQr(table.qrCode);
    setTableModalMode('edit');
    setError('');
    setNotice('');
  };

  const handleSaveTable = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setNotice('');
    setTableSaving(true);
    try {
      if (tableModalMode === 'create') {
        const { table } = await createAdminTable({
          code: tableCode,
          name: tableName,
          area: tableArea,
          qrCode: tableQr.trim() || undefined,
        });
        setTables((prev) => [...prev, table]);
        setNotice(`Đã thêm ${table.name} với mã QR ${table.qrCode}.`);
      } else if (tableModalMode === 'edit' && editingTable) {
        const { table } = await updateAdminTable(editingTable.id, {
          code: tableCode,
          name: tableName,
          area: tableArea,
          qrCode: tableQr,
        });
        setTables((prev) => prev.map((t) => (t.id === table.id ? table : t)));
        setNotice(`Đã cập nhật thông tin ${table.name}.`);
      }
      setTableModalMode(null);
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Không thể lưu thông tin bàn.'));
    } finally {
      setTableSaving(false);
    }
  };

  const handleToggleTableStatus = async (table: AdminTableDto) => {
    setError('');
    setNotice('');
    const nextStatus = table.operationalStatus === 'ACTIVE' ? 'INACTIVE' : 'ACTIVE';
    try {
      const { table: updated } = await updateAdminTable(table.id, {
        operationalStatus: nextStatus,
      });
      setTables((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      setNotice(
        `Đã chuyển ${updated.name} sang trạng thái ${updated.operationalStatus === 'ACTIVE' ? 'Đang dùng' : 'Ngừng dùng'
        }.`,
      );
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Không thể đổi trạng thái bàn.'));
    }
  };

  const handleRegenerateQr = async (table: AdminTableDto) => {
    setError('');
    setNotice('');
    try {
      const { table: updated } = await regenerateAdminTableQr(table.id);
      setTables((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      if (editingTable?.id === updated.id) {
        setEditingTable(updated);
        setTableQr(updated.qrCode);
      }
      setNotice(`Đã tạo lại mã QR mới cho ${updated.name}: ${updated.qrCode}.`);
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Không thể tạo lại mã QR cho bàn.'));
    }
  };

  // ==================== ACCOUNT HANDLERS ====================
  const filteredAccounts = useMemo(() => {
    const q = accountSearch.trim().toLowerCase();
    return accounts.filter((acc) => {
      if (accountRoleFilter !== 'ALL' && acc.role !== accountRoleFilter) return false;
      if (q && !acc.username.toLowerCase().includes(q) && !acc.fullName.toLowerCase().includes(q)) {
        return false;
      }
      return true;
    });
  }, [accounts, accountSearch, accountRoleFilter]);
  const openCreateAccountModal = () => {
    setEditingAccount(null);
    setAccUsername('');
    setAccFullName('');
    setAccRole('SERVER');
    setAccPassword('');
    setAccountModalMode('create');
    setError('');
    setNotice('');
  };

  const openEditAccountModal = (acc: StaffAccountDto) => {
    setEditingAccount(acc);
    setAccUsername(acc.username);
    setAccFullName(acc.fullName);
    setAccRole(acc.role);
    setAccPassword('');
    setAccountModalMode('edit');
    setError('');
    setNotice('');
  };

  const handleSaveAccount = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setNotice('');
    setAccSaving(true);
    try {
      if (accountModalMode === 'create') {
        const { account } = await createAdminAccount({
          username: accUsername,
          fullName: accFullName,
          role: accRole,
          password: accPassword,
        });
        setAccounts((prev) => [...prev, account]);
        setNotice(`Đã tạo tài khoản "${account.username}" (${ROLE_LABELS[account.role]}).`);
      } else if (accountModalMode === 'edit' && editingAccount) {
        const res = await updateAdminAccount(editingAccount.id, {
          fullName: accFullName,
          role: accRole,
          password: accPassword.trim() ? accPassword : undefined,
        });
        setAccounts((prev) => prev.map((a) => (a.id === res.account.id ? res.account : a)));
        const revokedMsg =
          res.revokedSessionsCount && res.revokedSessionsCount > 0
            ? ` (đã thu hồi ${res.revokedSessionsCount} phiên đăng nhập cũ)`
            : '';
        setNotice(`Đã cập nhật tài khoản "${res.account.username}"${revokedMsg}.`);
      }
      setAccountModalMode(null);
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Không thể lưu tài khoản nhân viên.'));
    } finally {
      setAccSaving(false);
    }
  };

  const handleToggleAccountActive = async (account: StaffAccountDto) => {
    setError('');
    setNotice('');
    const nextActive = !account.isActive;
    try {
      const res = await updateAdminAccount(account.id, { isActive: nextActive });
      setAccounts((prev) => prev.map((a) => (a.id === res.account.id ? res.account : a)));
      if (nextActive) {
        setNotice(`Đã mở khóa tài khoản "${res.account.username}".`);
      } else {
        const count = res.revokedSessionsCount ?? 0;
        setNotice(
          `Đã khóa tài khoản "${res.account.username}" và thu hồi ngay ${count} phiên đang hoạt động.`,
        );
      }
    } catch (err: unknown) {
      setError(getErrorMessage(err, 'Không thể cập nhật trạng thái tài khoản.'));
    }
  };

  const maxDailyRevenue = useMemo(() => {
    if (!revenueData || revenueData.daily.length === 0) return 1;
    return Math.max(1, ...revenueData.daily.map((d) => d.revenueVnd));
  }, [revenueData]);

  const activeDishCount = useMemo(
    () => dishes.filter((d) => d.status === 'CON_MON').length,
    [dishes],
  );
  const openTablesCount = useMemo(
    () => tables.filter((t) => t.hasOpenSession).length,
    [tables],
  );

  return (
    <div className="admin-shell">
      <aside className="admin-sidebar">
        <h4>Quản trị hệ thống</h4>
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`admin-nav-btn${screen === item.id ? ' active' : ''}`}
            onClick={() => switchScreen(item.id)}
          >
            {item.label}
          </button>
        ))}

        {currentUser && (
          <div className="admin-sidebar-footer">
            <div className="admin-user-summary">
              <strong>{currentUser.fullName}</strong>
              <span>
                @{currentUser.username} · {ROLE_LABELS[currentUser.role]}
              </span>
            </div>
            {onLogout && (
              <button type="button" className="btn danger" onClick={onLogout}>
                Đăng xuất
              </button>
            )}
          </div>
        )}
      </aside>

      <div className="admin-main">
        {notice && <div className="notice-box">{notice}</div>}
        {error && <div className="notice-box error">{error}</div>}

        {/* ==================== 0. OVERVIEW (Q-01) ==================== */}
        {screen === 'overview' && (
          <>
            <div className="admin-header">
              <div>
                <h2>Tổng quan quản lý</h2>
                <p>Theo dõi nhanh hoạt động hôm nay của quán G18 Coffee và truy cập nhanh các chức năng quản trị.</p>
              </div>
              <div className="admin-header-actions">
                <button
                  type="button"
                  className="btn"
                  onClick={() => void loadOverview()}
                  disabled={overviewLoading}
                >
                  {overviewLoading ? 'Đang tải…' : 'Tải lại'}
                </button>
              </div>
            </div>

            {overviewIsMock && (
              <div className="notice-box warn">
                Số liệu doanh thu & đơn gần đây đang dùng dữ liệu mẫu tạm theo DTO TV2 (tự chuyển sang dữ liệu thật
                khi nhánh TV2 merge).
              </div>
            )}

            <div className="kpi-row">
              <div className="kpi">
                <div className="label">Doanh thu đã thu hôm nay</div>
                <div className="value">{fmtVnd(overviewTodayRevenue?.totalRevenueVnd ?? 0)}</div>
              </div>
              <div className="kpi">
                <div className="label">Đơn đã thanh toán hôm nay</div>
                <div className="value">{overviewTodayRevenue?.completedOrderCount ?? 0}</div>
              </div>
              <div className="kpi">
                <div className="label">Bàn đang phục vụ</div>
                <div className="value">
                  {openTablesCount} / {tables.filter((t) => t.operationalStatus === 'ACTIVE').length}
                </div>
              </div>
              <div className="kpi">
                <div className="label">Món đang bán</div>
                <div className="value">{activeDishCount}</div>
              </div>
            </div>

            <div className="overview-section-head">
              <h3>Đơn hàng gần đây</h3>
              <button type="button" className="btn" onClick={() => switchScreen('orders')}>
                Xem tất cả đơn →
              </button>
            </div>
            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Mã đơn</th>
                    <th>Bàn</th>
                    <th>Thời điểm tạo</th>
                    <th>Trạng thái</th>
                    <th>Tổng đơn</th>
                    <th>Đã thu</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {overviewRecentOrders.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="empty-table-cell">
                        Chưa có đơn hàng gần đây.
                      </td>
                    </tr>
                  ) : (
                    overviewRecentOrders.map((o) => (
                      <tr key={o.id}>
                        <td>
                          <code>{o.id}</code>
                        </td>
                        <td>{o.tableCode}</td>
                        <td>{fmtDateTime(o.createdAt)}</td>
                        <td>
                          <span
                            className={`tag${
                              o.status === 'PAID'
                                ? ''
                                : o.status === 'CANCELLED'
                                  ? ' red'
                                  : ' amber'
                            }`}
                          >
                            {ORDER_STATUS_LABELS[o.status]}
                          </span>
                        </td>
                        <td>{fmtVnd(o.totalVnd)}</td>
                        <td>{fmtVnd(o.paidVnd)}</td>
                        <td>
                          <button
                            type="button"
                            className="btn"
                            onClick={() => void openOrderDetailModal(o.id)}
                          >
                            Xem chi tiết
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* ==================== 1. MENU & PRICING ==================== */}
        {screen === 'menu' && (
          <>
            <div className="admin-header">
              <div>
                <h2>Thực đơn & Giá bán</h2>
                <p>Thêm, chỉnh sửa món, cập nhật giá bán và tình trạng phục vụ (Còn món / Tạm hết / Ngừng bán).</p>
              </div>
              <div className="admin-header-actions">
                <button type="button" className="btn" onClick={() => void loadMenu()} disabled={menuLoading}>
                  Tải lại
                </button>
                <button type="button" className="btn primary" onClick={openCreateDishModal}>
                  + Thêm món mới
                </button>
              </div>
            </div>

            <div className="filter-bar">
              <input
                type="search"
                placeholder="Tìm theo tên, mã hoặc mô tả…"
                value={menuSearch}
                onChange={(e) => setMenuSearch(e.target.value)}
              />
              <select value={menuCategoryFilter} onChange={(e) => setMenuCategoryFilter(e.target.value)}>
                <option value="ALL">Tất cả nhóm món</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
              <select
                value={menuStatusFilter}
                onChange={(e) => setMenuStatusFilter(e.target.value as 'ALL' | MenuItemStatus)}
              >
                <option value="ALL">Tất cả tình trạng</option>
                <option value="CON_MON">Còn món</option>
                <option value="TAM_HET">Tạm hết</option>
                <option value="NGUNG_BAN">Ngừng bán</option>
              </select>
            </div>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Nhóm</th>
                    <th>Mã</th>
                    <th>Tên món & Mô tả</th>
                    <th>Giá bán</th>
                    <th>Tình trạng</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {menuLoading && dishes.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="empty-table-cell">
                        Đang tải thực đơn…
                      </td>
                    </tr>
                  ) : filteredDishes.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="empty-table-cell">
                        Không có món nào khớp điều kiện lọc.
                      </td>
                    </tr>
                  ) : (
                    filteredDishes.map((d) => (
                      <tr key={d.id}>
                        <td>{d.categoryName}</td>
                        <td>
                          <code>{d.code}</code>
                        </td>
                        <td>
                          <strong>{d.name}</strong>
                          {d.description && <span className="dish-desc">{d.description}</span>}
                        </td>
                        <td>{fmtVnd(d.priceVnd)}</td>
                        <td>
                          <span
                            className={`tag${d.status === 'CON_MON' ? '' : d.status === 'TAM_HET' ? ' amber' : ' red'}`}
                          >
                            {MENU_STATUS_LABELS[d.status]}
                          </span>
                        </td>
                        <td className="action-cell">
                          <button type="button" className="btn" onClick={() => openEditDishModal(d)}>
                            Sửa
                          </button>
                          <button type="button" className="btn" onClick={() => void handleCycleDishStatus(d)}>
                            Đổi tình trạng
                          </button>
                          <button type="button" className="btn danger" onClick={() => void handleDeleteDish(d)}>
                            Xóa
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* ==================== 2. TABLES & QR ==================== */}
        {screen === 'tables' && (
          <>
            <div className="admin-header">
              <div>
                <h2>Bàn & Mã QR</h2>
                <p>Quản lý danh mục bàn, tạo/tải mã QR định danh bàn trỏ tới /menu?qr=&lt;mã&gt;.</p>
              </div>
              <div className="admin-header-actions">
                <button type="button" className="btn" onClick={() => void loadTables()} disabled={tablesLoading}>
                  Tải lại
                </button>
                <button type="button" className="btn primary" onClick={openCreateTableModal}>
                  + Thêm bàn mới
                </button>
              </div>
            </div>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Mã</th>
                    <th>Tên bàn</th>
                    <th>Khu vực</th>
                    <th>Mã QR</th>
                    <th>Lượt hiện tại</th>
                    <th>Trạng thái</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {tablesLoading && tables.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="empty-table-cell">
                        Đang tải danh sách bàn…
                      </td>
                    </tr>
                  ) : tables.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="empty-table-cell">
                        Chưa có bàn nào.
                      </td>
                    </tr>
                  ) : (
                    tables.map((t) => (
                      <tr key={t.id}>
                        <td>
                          <code>{t.code}</code>
                        </td>
                        <td>
                          <strong>{t.name}</strong>
                        </td>
                        <td>{t.area}</td>
                        <td>
                          <code>{t.qrCode}</code>
                        </td>
                        <td>
                          {t.hasOpenSession ? (
                            <span className="tag amber">Đang có khách</span>
                          ) : (
                            <span className="muted-inline">Trống</span>
                          )}
                        </td>
                        <td>
                          <span className={`tag${t.operationalStatus === 'ACTIVE' ? '' : ' red'}`}>
                            {t.operationalStatus === 'ACTIVE' ? 'Đang dùng' : 'Ngừng dùng'}
                          </span>
                        </td>
                        <td className="action-cell">
                          <button type="button" className="btn" onClick={() => setQrTable(t)}>
                            Xem & Tải QR
                          </button>
                          <button type="button" className="btn" onClick={() => openEditTableModal(t)}>
                            Sửa
                          </button>
                          <button
                            type="button"
                            className={`btn ${t.operationalStatus === 'ACTIVE' ? 'danger' : 'primary'}`}
                            onClick={() => void handleToggleTableStatus(t)}
                          >
                            {t.operationalStatus === 'ACTIVE' ? 'Ngừng dùng' : 'Kích hoạt lại'}
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* ==================== 3. STAFF ACCOUNTS ==================== */}
        {screen === 'accounts' && (
          <>
            <div className="admin-header">
              <div>
                <h2>Tài khoản nhân viên</h2>
                <p>Cấp tài khoản, phân vai trò và khóa/mở khóa (khóa sẽ thu hồi ngay mọi phiên đang hoạt động).</p>
              </div>
              <div className="admin-header-actions">
                <button
                  type="button"
                  className="btn"
                  onClick={() => void loadAccounts()}
                  disabled={accountsLoading}
                >
                  Tải lại
                </button>
                <button type="button" className="btn primary" onClick={openCreateAccountModal}>
                  + Tạo tài khoản
                </button>
              </div>
            </div>

            <div className="filter-bar">
              <input
                type="search"
                placeholder="Tìm tên đăng nhập hoặc họ tên…"
                value={accountSearch}
                onChange={(e) => setAccountSearch(e.target.value)}
              />
              <select
                value={accountRoleFilter}
                onChange={(e) => setAccountRoleFilter(e.target.value as 'ALL' | StaffRole)}
              >
                <option value="ALL">Tất cả vai trò</option>
                <option value="MANAGER">Quản lý</option>
                <option value="SERVER">Phục vụ</option>
                <option value="BARISTA">Pha chế</option>
              </select>
            </div>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Tên đăng nhập</th>
                    <th>Họ tên</th>
                    <th>Vai trò</th>
                    <th>Trạng thái</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {accountsLoading && accounts.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="empty-table-cell">
                        Đang tải danh sách tài khoản…
                      </td>
                    </tr>
                  ) : filteredAccounts.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="empty-table-cell">
                        Không có tài khoản nhân viên nào khớp bộ lọc.
                      </td>
                    </tr>
                  ) : (
                    filteredAccounts.map((a) => {
                      const isSelf = currentUser?.id === a.id;
                      return (
                        <tr key={a.id}>
                          <td>
                            <code>{a.username}</code>
                            {isSelf && <span className="muted-inline"> (bạn)</span>}
                          </td>
                          <td>
                            <strong>{a.fullName}</strong>
                          </td>
                          <td>
                            <span className="tag blue">{ROLE_LABELS[a.role]}</span>
                          </td>
                          <td>
                            <span className={`tag${a.isActive ? '' : ' red'}`}>
                              {a.isActive ? 'Hoạt động' : 'Bị khóa'}
                            </span>
                          </td>
                          <td className="action-cell">
                            <button type="button" className="btn" onClick={() => openEditAccountModal(a)}>
                              Sửa / Đổi vai trò
                            </button>
                            <button
                              type="button"
                              className={`btn ${a.isActive ? 'danger' : 'primary'}`}
                              disabled={isSelf && a.isActive}
                              title={isSelf && a.isActive ? 'Không thể tự khóa tài khoản đang đăng nhập' : undefined}
                              onClick={() => {
                                if (a.isActive) {
                                  setConfirmLockAccount(a);
                                } else {
                                  void handleToggleAccountActive(a);
                                }
                              }}
                            >
                              {a.isActive ? 'Khóa tài khoản' : 'Mở khóa'}
                            </button>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* ==================== 4. ORDERS REPORT ==================== */}
        {screen === 'orders' && (
          <>
            <div className="admin-header">
              <div>
                <h2>Tra cứu đơn hàng</h2>
                <p>Lọc đơn hàng theo khoảng ngày tạo, bàn và trạng thái.</p>
              </div>
            </div>

            {ordersIsMock && (
              <div className="notice-box warn">
                Đang hiển thị dữ liệu mẫu tạm theo DTO của TV2 (endpoint <code>GET /api/reports/orders</code> sẽ tự
                động chạy dữ liệu thật sau khi ghép nhánh TV2).
              </div>
            )}

            <div className="filter-bar">
              <input
                type="search"
                placeholder="Mã đơn (vd: ORD-...)"
                value={orderCodeFilter}
                onChange={(e) => setOrderCodeFilter(e.target.value)}
              />
              <label>
                Từ ngày:{' '}
                <input type="date" value={orderFrom} onChange={(e) => setOrderFrom(e.target.value)} />
              </label>
              <label>
                Đến ngày:{' '}
                <input type="date" value={orderTo} onChange={(e) => setOrderTo(e.target.value)} />
              </label>
              <select value={orderTableId} onChange={(e) => setOrderTableId(e.target.value)}>
                <option value="">Tất cả bàn</option>
                {tables.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name} ({t.code})
                  </option>
                ))}
              </select>
              <select
                value={orderStatus}
                onChange={(e) => setOrderStatus(e.target.value as '' | OrderStatus)}
              >
                <option value="">Tất cả trạng thái</option>
                <option value="OPEN">Đang mở</option>
                <option value="PAYMENT_PENDING">Chờ thanh toán</option>
                <option value="PAID">Đã thanh toán</option>
                <option value="CANCELLED">Đã hủy</option>
              </select>
              <button
                type="button"
                className="btn primary"
                disabled={ordersLoading}
                onClick={() => void loadOrdersReport()}
              >
                {ordersLoading ? 'Đang tra cứu…' : 'Tra cứu'}
              </button>
            </div>

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Mã đơn</th>
                    <th>Bàn</th>
                    <th>Thời điểm tạo</th>
                    <th>Trạng thái</th>
                    <th>Tổng đơn</th>
                    <th>Đã thu</th>
                    <th>Còn lại</th>
                    <th>Số hóa đơn</th>
                    <th>Thao tác</th>
                  </tr>
                </thead>
                <tbody>
                  {ordersLoading && orderRows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="empty-table-cell">
                        Đang tải đơn hàng…
                      </td>
                    </tr>
                  ) : orderRows.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="empty-table-cell">
                        Không tìm thấy đơn phù hợp.
                      </td>
                    </tr>
                  ) : (
                    orderRows.map((o) => (
                      <tr key={o.id}>
                        <td>
                          <code>{o.id}</code>
                        </td>
                        <td>{o.tableCode}</td>
                        <td>{fmtDateTime(o.createdAt)}</td>
                        <td>
                          <span
                            className={`tag${o.status === 'PAID'
                              ? ''
                              : o.status === 'CANCELLED'
                                ? ' red'
                                : ' amber'
                              }`}
                          >
                            {ORDER_STATUS_LABELS[o.status]}
                          </span>
                        </td>
                        <td>{fmtVnd(o.totalVnd)}</td>
                        <td>{fmtVnd(o.paidVnd)}</td>
                        <td>{fmtVnd(o.remainingVnd)}</td>
                        <td>{o.invoiceCount}</td>
                        <td>
                          <button
                            type="button"
                            className="btn"
                            onClick={() => void openOrderDetailModal(o.id)}
                          >
                            Xem chi tiết
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}

        {/* ==================== 5. REVENUE REPORT ==================== */}
        {screen === 'revenue' && (
          <>
            <div className="admin-header">
              <div>
                <h2>Thống kê doanh thu</h2>
                <p>Tổng hợp số tiền đã thu thực tế theo giờ Việt Nam (+07:00), phân biệt giao dịch thu và đơn hoàn tất.</p>
              </div>
            </div>

            {revenueIsMock && (
              <div className="notice-box warn">
                Đang hiển thị dữ liệu mẫu tạm theo DTO của TV2 (endpoint <code>GET /api/reports/revenue</code> sẽ tự
                động chạy dữ liệu thật sau khi ghép nhánh TV2).
              </div>
            )}

            <div className="filter-bar">
              <label>
                Từ ngày:{' '}
                <input type="date" value={revFrom} onChange={(e) => setRevFrom(e.target.value)} />
              </label>
              <label>
                Đến ngày:{' '}
                <input type="date" value={revTo} onChange={(e) => setRevTo(e.target.value)} />
              </label>
              <button
                type="button"
                className="btn primary"
                disabled={revenueLoading}
                onClick={() => void loadRevenueReport({ from: revFrom, to: revTo })}
              >
                {revenueLoading ? 'Đang tổng hợp…' : 'Xem thống kê'}
              </button>
            </div>

            <div className="kpi-row">
              <div className="kpi">
                <div className="label">Tổng doanh thu đã thu</div>
                <div className="value">{fmtVnd(revenueData?.totalRevenueVnd ?? 0)}</div>
              </div>
              <div className="kpi">
                <div className="label">Số đơn hoàn tất (PAID)</div>
                <div className="value">{revenueData?.completedOrderCount ?? 0}</div>
              </div>
              <div className="kpi">
                <div className="label">Số giao dịch thu tiền</div>
                <div className="value">{revenueData?.paymentCount ?? 0}</div>
              </div>
            </div>

            {revenueData && revenueData.daily.length > 0 && (
              <div className="rev-chart-card">
                <h3>Biểu đồ doanh thu theo ngày</h3>
                <div className="rev-chart-list">
                  {revenueData.daily.map((point) => {
                    const pct = Math.round((point.revenueVnd / maxDailyRevenue) * 100);
                    return (
                      <div className="rev-chart-row" key={point.date}>
                        <code>{point.date}</code>
                        <div className="rev-chart-track">
                          <div className="rev-chart-fill" style={{ width: `${pct}%` }} />
                        </div>
                        <span className="rev-chart-value">{fmtVnd(point.revenueVnd)}</span>
                      </div>
                    );
                  })}
                </div>
                <p className="rev-note">
                  Ghi chú: Doanh thu được tổng hợp theo thời điểm xác nhận thu tiền (giờ Việt Nam +07:00), không tính
                  đơn đang mở hoặc đơn đã hủy.
                </p>
              </div>
            )}

            <div className="table-wrap">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Ngày (+07:00)</th>
                    <th>Doanh thu đã thu</th>
                    <th>Số giao dịch thu</th>
                    <th>Số đơn hoàn tất</th>
                  </tr>
                </thead>
                <tbody>
                  {!revenueData || revenueData.daily.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="empty-table-cell">
                        Không có giao dịch thanh toán nào trong khoảng thời gian đã chọn.
                      </td>
                    </tr>
                  ) : (
                    revenueData.daily.map((point) => (
                      <tr key={point.date}>
                        <td>
                          <code>{point.date}</code>
                        </td>
                        <td>
                          <strong>{fmtVnd(point.revenueVnd)}</strong>
                        </td>
                        <td>{point.paymentCount}</td>
                        <td>{point.completedOrderCount}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>

      {/* ==================== DISH CREATE / EDIT MODAL ==================== */}
      {dishModalMode && (
        <div className="tv3-modal-backdrop" role="presentation" onClick={() => setDishModalMode(null)}>
          <div
            className="tv3-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="dish-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="tv3-modal-header">
              <h3 id="dish-modal-title">
                {dishModalMode === 'create' ? 'Thêm món mới' : `Chỉnh sửa: ${editingDish?.name ?? ''}`}
              </h3>
              <button
                type="button"
                className="tv3-modal-close"
                aria-label="Đóng"
                onClick={() => setDishModalMode(null)}
              >
                ×
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveDish(e)}>
              <div className="tv3-form-grid">
                <label className="form-field full">
                  Tên món *
                  <input
                    type="text"
                    required
                    value={dishName}
                    onChange={(e) => setDishName(e.target.value)}
                    placeholder="Ví dụ: Cà phê muối"
                  />
                </label>

                <label className="form-field">
                  Nhóm món *
                  <select
                    required
                    value={dishCategoryId}
                    onChange={(e) => setDishCategoryId(e.target.value)}
                  >
                    {categories.map((cat) => (
                      <option key={cat.id} value={cat.id}>
                        {cat.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="form-field">
                  Giá bán (VND) *
                  <input
                    type="number"
                    min={1000}
                    step={1000}
                    required
                    value={dishPrice}
                    onChange={(e) => setDishPrice(e.target.value)}
                  />
                </label>

                <label className="form-field">
                  Mã món
                  <input
                    type="text"
                    value={dishCode}
                    onChange={(e) => setDishCode(e.target.value)}
                    placeholder="Tự sinh nếu bỏ trống"
                  />
                </label>

                <label className="form-field">
                  Tình trạng phục vụ
                  <select
                    value={dishStatus}
                    onChange={(e) => setDishStatus(e.target.value as MenuItemStatus)}
                  >
                    <option value="CON_MON">Còn món</option>
                    <option value="TAM_HET">Tạm hết</option>
                    <option value="NGUNG_BAN">Ngừng bán</option>
                  </select>
                </label>

                <label className="form-field full">
                  Mô tả món
                  <textarea
                    rows={3}
                    value={dishDesc}
                    onChange={(e) => setDishDesc(e.target.value)}
                    placeholder="Thành phần, hương vị nổi bật…"
                  />
                </label>
              </div>

              <div className="tv3-modal-actions">
                <button type="button" className="btn" onClick={() => setDishModalMode(null)}>
                  Hủy
                </button>
                <button type="submit" className="btn primary" disabled={dishSaving}>
                  {dishSaving ? 'Đang lưu…' : 'Lưu món'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== TABLE CREATE / EDIT MODAL ==================== */}
      {tableModalMode && (
        <div className="tv3-modal-backdrop" role="presentation" onClick={() => setTableModalMode(null)}>
          <div
            className="tv3-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="table-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="tv3-modal-header">
              <h3 id="table-modal-title">
                {tableModalMode === 'create' ? 'Thêm bàn mới' : `Chỉnh sửa ${editingTable?.name ?? ''}`}
              </h3>
              <button
                type="button"
                className="tv3-modal-close"
                aria-label="Đóng"
                onClick={() => setTableModalMode(null)}
              >
                ×
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveTable(e)}>
              <div className="tv3-form-grid">
                <label className="form-field">
                  Mã bàn *
                  <input
                    type="text"
                    required
                    value={tableCode}
                    onChange={(e) => setTableCode(e.target.value.toUpperCase())}
                    placeholder="Ví dụ: B07"
                  />
                </label>

                <label className="form-field">
                  Tên hiển thị *
                  <input
                    type="text"
                    required
                    value={tableName}
                    onChange={(e) => setTableName(e.target.value)}
                    placeholder="Ví dụ: Bàn 07"
                  />
                </label>

                <label className="form-field">
                  Khu vực *
                  <input
                    type="text"
                    required
                    value={tableArea}
                    onChange={(e) => setTableArea(e.target.value)}
                    placeholder="Ví dụ: Tầng trệt, Ban công"
                  />
                </label>

                <label className="form-field">
                  Mã QR
                  <input
                    type="text"
                    value={tableQr}
                    onChange={(e) => setTableQr(e.target.value.toUpperCase())}
                    placeholder={tableCode ? `Mặc định: QR-${tableCode}` : 'Ví dụ: QR-B07'}
                  />
                </label>
              </div>

              <div className="tv3-modal-actions">
                {tableModalMode === 'edit' && editingTable && (
                  <button
                    type="button"
                    className="btn"
                    onClick={() => void handleRegenerateQr(editingTable)}
                  >
                    Tạo lại mã QR mới
                  </button>
                )}
                <button type="button" className="btn" onClick={() => setTableModalMode(null)}>
                  Hủy
                </button>
                <button type="submit" className="btn primary" disabled={tableSaving}>
                  {tableSaving ? 'Đang lưu…' : 'Lưu bàn'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== ACCOUNT CREATE / EDIT MODAL ==================== */}
      {accountModalMode && (
        <div className="tv3-modal-backdrop" role="presentation" onClick={() => setAccountModalMode(null)}>
          <div
            className="tv3-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="account-modal-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="tv3-modal-header">
              <h3 id="account-modal-title">
                {accountModalMode === 'create'
                  ? 'Tạo tài khoản nhân viên'
                  : `Cập nhật tài khoản: ${editingAccount?.username ?? ''}`}
              </h3>
              <button
                type="button"
                className="tv3-modal-close"
                aria-label="Đóng"
                onClick={() => setAccountModalMode(null)}
              >
                ×
              </button>
            </div>

            <form onSubmit={(e) => void handleSaveAccount(e)}>
              <div className="tv3-form-grid">
                <label className="form-field">
                  Tên đăng nhập *
                  <input
                    type="text"
                    required
                    disabled={accountModalMode === 'edit'}
                    value={accUsername}
                    onChange={(e) => setAccUsername(e.target.value.toLowerCase())}
                    placeholder="Ví dụ: pos.minh"
                  />
                </label>

                <label className="form-field">
                  Vai trò *
                  <select
                    value={accRole}
                    disabled={editingAccount?.id === currentUser?.id}
                    onChange={(e) => setAccRole(e.target.value as StaffRole)}
                  >
                    <option value="SERVER">Phục vụ (POS)</option>
                    <option value="BARISTA">Pha chế (KDS)</option>
                    <option value="MANAGER">Quản lý (Admin)</option>
                  </select>
                </label>

                <label className="form-field full">
                  Họ và tên *
                  <input
                    type="text"
                    required
                    value={accFullName}
                    onChange={(e) => setAccFullName(e.target.value)}
                    placeholder="Ví dụ: Nguyễn Văn Minh"
                  />
                </label>

                <label className="form-field full">
                  {accountModalMode === 'create' ? 'Mật khẩu *' : 'Đặt lại mật khẩu (tùy chọn)'}
                  <input
                    type="password"
                    required={accountModalMode === 'create'}
                    minLength={6}
                    value={accPassword}
                    onChange={(e) => setAccPassword(e.target.value)}
                    placeholder={
                      accountModalMode === 'create'
                        ? 'Tối thiểu 6 ký tự'
                        : 'Để trống nếu giữ nguyên mật khẩu cũ'
                    }
                  />
                  {accountModalMode === 'edit' && (
                    <span className="form-hint">
                      Đổi vai trò hoặc đặt lại mật khẩu của nhân viên khác sẽ thu hồi các phiên đang mở của họ.
                    </span>
                  )}
                </label>
              </div>

              <div className="tv3-modal-actions">
                <button type="button" className="btn" onClick={() => setAccountModalMode(null)}>
                  Hủy
                </button>
                <button type="submit" className="btn primary" disabled={accSaving}>
                  {accSaving ? 'Đang lưu…' : 'Lưu tài khoản'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================== CONFIRM LOCK ACCOUNT MODAL (Q-04) ==================== */}
      {confirmLockAccount && (
        <div
          className="tv3-modal-backdrop"
          role="presentation"
          onClick={() => setConfirmLockAccount(null)}
        >
          <div
            className="tv3-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="lock-account-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="tv3-modal-header">
              <h3 id="lock-account-title">Xác nhận khóa tài khoản</h3>
              <button
                type="button"
                className="tv3-modal-close"
                aria-label="Đóng"
                onClick={() => setConfirmLockAccount(null)}
              >
                ×
              </button>
            </div>
            <p className="auth-gate-subtitle">
              Bạn có chắc chắn muốn khóa tài khoản <strong>{confirmLockAccount.fullName}</strong> (
              <code>{confirmLockAccount.username}</code> — {ROLE_LABELS[confirmLockAccount.role]})?
            </p>
            <div className="notice-box warn">
              Mọi phiên đăng nhập đang hoạt động của tài khoản này sẽ bị thu hồi ngay lập tức. Lịch sử
              giao dịch trước đó vẫn được giữ nguyên (QD-02).
            </div>
            <div className="tv3-modal-actions">
              <button type="button" className="btn" onClick={() => setConfirmLockAccount(null)}>
                Hủy
              </button>
              <button
                type="button"
                className="btn danger"
                onClick={() => {
                  const target = confirmLockAccount;
                  setConfirmLockAccount(null);
                  void handleToggleAccountActive(target);
                }}
              >
                Xác nhận khóa tài khoản
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== ORDER DETAIL READ-ONLY MODAL (Q-05 / FR-A14) ==================== */}
      {orderDetailOpen && (
        <div
          className="tv3-modal-backdrop"
          role="presentation"
          onClick={() => setOrderDetailOpen(false)}
        >
          <div
            className="tv3-modal wide"
            role="dialog"
            aria-modal="true"
            aria-labelledby="order-detail-title"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="tv3-modal-header">
              <h3 id="order-detail-title">
                Chi tiết đơn hàng {orderDetail ? `— ${orderDetail.order.id}` : ''}
              </h3>
              <button
                type="button"
                className="tv3-modal-close"
                aria-label="Đóng"
                onClick={() => setOrderDetailOpen(false)}
              >
                ×
              </button>
            </div>

            {orderDetailLoading && <p className="auth-gate-subtitle">Đang tải chi tiết đơn hàng…</p>}
            {orderDetailError && <div className="notice-box error">{orderDetailError}</div>}

            {orderDetail && (
              <>
                {orderDetail.isMock && (
                  <div className="notice-box warn">
                    Đang xem chi tiết dữ liệu mẫu tạm (sẽ tự động lấy từ <code>GET /api/orders/:id</code> và{' '}
                    <code>/invoices</code> sau khi ghép nhánh TV2).
                  </div>
                )}

                <div className="order-detail-meta">
                  <div>
                    <span>Mã đơn</span>
                    <strong>
                      <code>{orderDetail.order.id}</code>
                    </strong>
                  </div>
                  <div>
                    <span>Bàn / Lượt</span>
                    <strong>
                      {orderDetail.order.tableCode} · <code>{orderDetail.order.sessionId}</code>
                    </strong>
                  </div>
                  <div>
                    <span>Thời điểm tạo</span>
                    <strong>{fmtDateTime(orderDetail.order.createdAt)}</strong>
                  </div>
                  <div>
                    <span>Trạng thái</span>
                    <strong>{ORDER_STATUS_LABELS[orderDetail.order.status]}</strong>
                  </div>
                  <div>
                    <span>Tổng đơn</span>
                    <strong>{fmtVnd(orderDetail.order.totalVnd)}</strong>
                  </div>
                  <div>
                    <span>Đã thu / Còn lại</span>
                    <strong>
                      {fmtVnd(orderDetail.order.paidVnd)} / {fmtVnd(orderDetail.order.remainingVnd)}
                    </strong>
                  </div>
                </div>

                <div className="order-detail-section">
                  <h4>Danh sách dòng món (đơn giá đã chốt)</h4>
                  <div className="table-wrap">
                    <table className="data-table">
                      <thead>
                        <tr>
                          <th>Tên món & Ghi chú</th>
                          <th>SL</th>
                          <th>Đã trả</th>
                          <th>Đơn giá chốt</th>
                          <th>Thành tiền</th>
                          <th>Trạng thái</th>
                        </tr>
                      </thead>
                      <tbody>
                        {orderDetail.order.items.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="empty-table-cell">
                              Đơn hàng chưa có dòng món.
                            </td>
                          </tr>
                        ) : (
                          orderDetail.order.items.map((item) => (
                            <tr key={item.id}>
                              <td>
                                <strong>{item.name}</strong>
                                {item.note && <span className="dish-desc">Ghi chú: {item.note}</span>}
                                {item.unavailableReason && (
                                  <span className="dish-desc">Lý do: {item.unavailableReason}</span>
                                )}
                              </td>
                              <td>{item.quantity}</td>
                              <td>{item.paidQuantity}</td>
                              <td>{fmtVnd(item.unitPriceVnd)}</td>
                              <td>
                                {item.status === 'CANCELLED'
                                  ? '0đ'
                                  : fmtVnd(item.quantity * item.unitPriceVnd)}
                              </td>
                              <td>
                                <span
                                  className={`tag${
                                    item.status === 'SERVED'
                                      ? ''
                                      : item.status === 'CANCELLED' || item.status === 'UNAVAILABLE'
                                        ? ' red'
                                        : ' amber'
                                  }`}
                                >
                                  {ITEM_STATUS_LABELS[item.status]}
                                </span>
                              </td>
                            </tr>
                          ))
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="order-detail-section">
                  <h4>Hóa đơn & giao dịch thanh toán ({orderDetail.invoices.length})</h4>
                  {orderDetail.invoices.length === 0 ? (
                    <p className="auth-gate-subtitle">Chưa phát sinh hóa đơn thanh toán nào cho đơn này.</p>
                  ) : (
                    <div className="invoice-list">
                      {orderDetail.invoices.map((inv) => (
                        <div className="invoice-card" key={inv.id}>
                          <div className="invoice-card-head">
                            <div>
                              <code>{inv.id}</code> ·{' '}
                              <span className="tag blue">{PAYMENT_METHOD_LABELS[inv.paymentMethod]}</span>
                            </div>
                            <strong>{fmtVnd(inv.totalVnd)}</strong>
                          </div>
                          <div className="muted-inline">
                            Thu lúc: {fmtDateTime(inv.paidAt)} · Người thu: <code>{inv.collectedByStaffId}</code>
                          </div>
                          {inv.allocations.length > 0 && (
                            <ul className="invoice-allocs">
                              {inv.allocations.map((alloc) => (
                                <li key={alloc.id}>
                                  {alloc.itemName} × {alloc.quantity} ({fmtVnd(alloc.unitPriceVnd)}) ={' '}
                                  {fmtVnd(alloc.lineTotalVnd)}
                                </li>
                              ))}
                            </ul>
                          )}
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                <p className="rev-note">
                  Chế độ xem lịch sử chỉ đọc (FR-A14): Không chỉnh sửa hoặc xóa giao dịch từ màn hình tra cứu.
                </p>
              </>
            )}

            <div className="tv3-modal-actions">
              <button type="button" className="btn" onClick={() => setOrderDetailOpen(false)}>
                Đóng
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ==================== QR CODE MODAL ==================== */}
      {qrTable && <QrCodeModal table={qrTable} onClose={() => setQrTable(null)} />}
    </div>
  );
}
