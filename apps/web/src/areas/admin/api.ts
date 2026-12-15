import type {
  AdminMenuItemResponse,
  AdminMenuItemsResponse,
  AdminTableResponse,
  AdminTablesResponse,
  CreateMenuItemBody,
  CreateStaffAccountBody,
  CreateTableBody,
  DeleteMenuItemResponse,
  OrderDto,
  OrderStatus,
  StaffAccountResponse,
  StaffAccountsResponse,
  UpdateMenuItemBody,
  UpdateStaffAccountBody,
  UpdateTableBody,
} from '@cafe/contracts';

import { ApiClientError, staffApiFetch } from './auth-store';

/**
 * Report DTOs aligned 1:1 with TV2's `packages/contracts/src/reports.ts`.
 * Kept locally in TV3's admin area to avoid Git conflicts before TV2 merges.
 */
export interface OrdersReportQuery {
  from?: string;
  to?: string;
  tableId?: string;
  status?: OrderStatus;
  orderCode?: string;
}

export interface OrderReportRowDto {
  id: string;
  sessionId: string;
  tableId: string;
  tableCode: string;
  status: OrderStatus;
  totalVnd: number;
  paidVnd: number;
  remainingVnd: number;
  invoiceCount: number;
  itemCount: number;
  createdAt: string;
  paidAt: string | null;
}

export interface OrdersReportResponse {
  items: OrderReportRowDto[];
  totalCount: number;
}

export interface RevenueReportQuery {
  from: string;
  to: string;
}

export interface RevenueDailyPointDto {
  date: string;
  revenueVnd: number;
  paymentCount: number;
  completedOrderCount: number;
}

export interface RevenueReportResponse {
  from: string;
  to: string;
  timezone: '+07:00';
  totalRevenueVnd: number;
  paymentCount: number;
  completedOrderCount: number;
  daily: RevenueDailyPointDto[];
}

export interface ReportResult<T> {
  data: T;
  isMock: boolean;
}

/**
 * Billing invoice DTOs aligned 1:1 with TV2's `packages/contracts/src/billing.ts`.
 * Kept locally in TV3's admin area to avoid Git conflicts before TV2 merges.
 */
export type PaymentMethod = 'CASH' | 'BANK_TRANSFER';

export interface InvoiceAllocationDto {
  id: string;
  invoiceId: string;
  orderItemId: string;
  itemName: string;
  quantity: number;
  unitPriceVnd: number;
  lineTotalVnd: number;
}

export interface InvoiceDto {
  id: string;
  orderId: string;
  paymentMethod: PaymentMethod;
  totalVnd: number;
  collectedByStaffId: string;
  paidAt: string;
  createdAt: string;
  allocations: InvoiceAllocationDto[];
}

export interface OrderInvoicesResponse {
  orderId: string;
  totalVnd: number;
  paidVnd: number;
  remainingVnd: number;
  invoices: InvoiceDto[];
}

export interface AdminOrderDetailResult {
  order: OrderDto;
  invoices: InvoiceDto[];
  isMock: boolean;
}

// ==================== MENU ITEMS ====================
export function fetchAdminMenu(): Promise<AdminMenuItemsResponse> {
  return staffApiFetch<AdminMenuItemsResponse>('/api/admin/menu-items');
}

export function createAdminMenuItem(body: CreateMenuItemBody): Promise<AdminMenuItemResponse> {
  return staffApiFetch<AdminMenuItemResponse>('/api/admin/menu-items', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function updateAdminMenuItem(
  itemId: string,
  body: UpdateMenuItemBody,
): Promise<AdminMenuItemResponse> {
  return staffApiFetch<AdminMenuItemResponse>(`/api/admin/menu-items/${encodeURIComponent(itemId)}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export function deleteAdminMenuItem(itemId: string): Promise<DeleteMenuItemResponse> {
  return staffApiFetch<DeleteMenuItemResponse>(`/api/admin/menu-items/${encodeURIComponent(itemId)}`, {
    method: 'DELETE',
  });
}

// ==================== TABLES & QR ====================
export function fetchAdminTables(): Promise<AdminTablesResponse> {
  return staffApiFetch<AdminTablesResponse>('/api/admin/tables');
}

export function createAdminTable(body: CreateTableBody): Promise<AdminTableResponse> {
  return staffApiFetch<AdminTableResponse>('/api/admin/tables', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function updateAdminTable(
  tableId: string,
  body: UpdateTableBody,
): Promise<AdminTableResponse> {
  return staffApiFetch<AdminTableResponse>(`/api/admin/tables/${encodeURIComponent(tableId)}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

export function regenerateAdminTableQr(tableId: string): Promise<AdminTableResponse> {
  return staffApiFetch<AdminTableResponse>(
    `/api/admin/tables/${encodeURIComponent(tableId)}/regenerate-qr`,
    { method: 'POST' },
  );
}

// ==================== STAFF ACCOUNTS ====================
export function fetchAdminAccounts(): Promise<StaffAccountsResponse> {
  return staffApiFetch<StaffAccountsResponse>('/api/admin/accounts');
}

export function createAdminAccount(body: CreateStaffAccountBody): Promise<StaffAccountResponse> {
  return staffApiFetch<StaffAccountResponse>('/api/admin/accounts', {
    method: 'POST',
    body: JSON.stringify(body),
  });
}

export function updateAdminAccount(
  accountId: string,
  body: UpdateStaffAccountBody,
): Promise<StaffAccountResponse> {
  return staffApiFetch<StaffAccountResponse>(`/api/admin/accounts/${encodeURIComponent(accountId)}`, {
    method: 'PATCH',
    body: JSON.stringify(body),
  });
}

// ==================== REPORTS (LIVE TV2 API WITH MOCK FALLBACK) ====================
const MOCK_ORDER_ROWS: OrderReportRowDto[] = [
  {
    id: 'ORD-20261209-01',
    sessionId: 'sess-mock-1',
    tableId: 'tbl-01',
    tableCode: 'B01',
    status: 'PAID',
    totalVnd: 95000,
    paidVnd: 95000,
    remainingVnd: 0,
    invoiceCount: 2,
    itemCount: 3,
    createdAt: '2026-12-09T09:15:00+07:00',
    paidAt: '2026-12-09T09:52:00+07:00',
  },
  {
    id: 'ORD-20261210-01',
    sessionId: 'sess-mock-2',
    tableId: 'tbl-04',
    tableCode: 'B04',
    status: 'OPEN',
    totalVnd: 70000,
    paidVnd: 35000,
    remainingVnd: 35000,
    invoiceCount: 1,
    itemCount: 2,
    createdAt: '2026-12-10T10:05:00+07:00',
    paidAt: null,
  },
  {
    id: 'ORD-20261210-02',
    sessionId: 'sess-mock-3',
    tableId: 'tbl-02',
    tableCode: 'B02',
    status: 'PAID',
    totalVnd: 120000,
    paidVnd: 120000,
    remainingVnd: 0,
    invoiceCount: 1,
    itemCount: 3,
    createdAt: '2026-12-10T14:10:00+07:00',
    paidAt: '2026-12-10T14:40:00+07:00',
  },
  {
    id: 'ORD-20261210-03',
    sessionId: 'sess-mock-4',
    tableId: 'tbl-03',
    tableCode: 'B03',
    status: 'CANCELLED',
    totalVnd: 0,
    paidVnd: 0,
    remainingVnd: 0,
    invoiceCount: 0,
    itemCount: 1,
    createdAt: '2026-12-10T15:20:00+07:00',
    paidAt: null,
  },
];

const MOCK_REVENUE_DAILY: RevenueDailyPointDto[] = [
  { date: '2026-12-09', revenueVnd: 95000, paymentCount: 2, completedOrderCount: 1 },
  { date: '2026-12-10', revenueVnd: 155000, paymentCount: 2, completedOrderCount: 1 },
];

const MOCK_ORDER_DETAILS: Record<string, { order: OrderDto; invoices: InvoiceDto[] }> = {
  'ORD-20261209-01': {
    order: {
      id: 'ORD-20261209-01',
      sessionId: 'sess-mock-1',
      tableId: 'tbl-01',
      tableCode: 'B01',
      status: 'PAID',
      totalVnd: 95000,
      paidVnd: 95000,
      remainingVnd: 0,
      createdAt: '2026-12-09T09:15:00+07:00',
      updatedAt: '2026-12-09T09:52:00+07:00',
      items: [
        {
          id: 'oit-mock-1',
          orderId: 'ORD-20261209-01',
          menuItemId: 'menu-cf-sua',
          name: 'Cà phê sữa đá',
          quantity: 2,
          paidQuantity: 2,
          unitPriceVnd: 30000,
          note: 'Ít đá',
          status: 'SERVED',
          createdAt: '2026-12-09T09:15:00+07:00',
          updatedAt: '2026-12-09T09:24:00+07:00',
        },
        {
          id: 'oit-mock-2',
          orderId: 'ORD-20261209-01',
          menuItemId: 'menu-tra-dao',
          name: 'Trà đào cam sả',
          quantity: 1,
          paidQuantity: 1,
          unitPriceVnd: 35000,
          note: '',
          status: 'SERVED',
          createdAt: '2026-12-09T09:15:00+07:00',
          updatedAt: '2026-12-09T09:26:00+07:00',
        },
      ],
    },
    invoices: [
      {
        id: 'INV-20261209-01',
        orderId: 'ORD-20261209-01',
        paymentMethod: 'CASH',
        totalVnd: 30000,
        collectedByStaffId: 'staff-server-1',
        paidAt: '2026-12-09T09:40:00+07:00',
        createdAt: '2026-12-09T09:40:00+07:00',
        allocations: [
          {
            id: 'alloc-mock-1',
            invoiceId: 'INV-20261209-01',
            orderItemId: 'oit-mock-1',
            itemName: 'Cà phê sữa đá',
            quantity: 1,
            unitPriceVnd: 30000,
            lineTotalVnd: 30000,
          },
        ],
      },
      {
        id: 'INV-20261209-02',
        orderId: 'ORD-20261209-01',
        paymentMethod: 'BANK_TRANSFER',
        totalVnd: 65000,
        collectedByStaffId: 'staff-server-1',
        paidAt: '2026-12-09T09:52:00+07:00',
        createdAt: '2026-12-09T09:52:00+07:00',
        allocations: [
          {
            id: 'alloc-mock-2',
            invoiceId: 'INV-20261209-02',
            orderItemId: 'oit-mock-1',
            itemName: 'Cà phê sữa đá',
            quantity: 1,
            unitPriceVnd: 30000,
            lineTotalVnd: 30000,
          },
          {
            id: 'alloc-mock-3',
            invoiceId: 'INV-20261209-02',
            orderItemId: 'oit-mock-2',
            itemName: 'Trà đào cam sả',
            quantity: 1,
            unitPriceVnd: 35000,
            lineTotalVnd: 35000,
          },
        ],
      },
    ],
  },
  'ORD-20261210-01': {
    order: {
      id: 'ORD-20261210-01',
      sessionId: 'sess-mock-2',
      tableId: 'tbl-04',
      tableCode: 'B04',
      status: 'OPEN',
      totalVnd: 70000,
      paidVnd: 35000,
      remainingVnd: 35000,
      createdAt: '2026-12-10T10:05:00+07:00',
      updatedAt: '2026-12-10T10:20:00+07:00',
      items: [
        {
          id: 'oit-mock-3',
          orderId: 'ORD-20261210-01',
          menuItemId: 'menu-tra-dao',
          name: 'Trà đào cam sả',
          quantity: 2,
          paidQuantity: 1,
          unitPriceVnd: 35000,
          note: 'Ít ngọt',
          status: 'SERVED',
          createdAt: '2026-12-10T10:05:00+07:00',
          updatedAt: '2026-12-10T10:15:00+07:00',
        },
      ],
    },
    invoices: [
      {
        id: 'INV-20261210-01',
        orderId: 'ORD-20261210-01',
        paymentMethod: 'CASH',
        totalVnd: 35000,
        collectedByStaffId: 'staff-server-1',
        paidAt: '2026-12-10T10:20:00+07:00',
        createdAt: '2026-12-10T10:20:00+07:00',
        allocations: [
          {
            id: 'alloc-mock-4',
            invoiceId: 'INV-20261210-01',
            orderItemId: 'oit-mock-3',
            itemName: 'Trà đào cam sả',
            quantity: 1,
            unitPriceVnd: 35000,
            lineTotalVnd: 35000,
          },
        ],
      },
    ],
  },
  'ORD-20261210-02': {
    order: {
      id: 'ORD-20261210-02',
      sessionId: 'sess-mock-3',
      tableId: 'tbl-02',
      tableCode: 'B02',
      status: 'PAID',
      totalVnd: 120000,
      paidVnd: 120000,
      remainingVnd: 0,
      createdAt: '2026-12-10T14:10:00+07:00',
      updatedAt: '2026-12-10T14:40:00+07:00',
      items: [
        {
          id: 'oit-mock-4',
          orderId: 'ORD-20261210-02',
          menuItemId: 'menu-matcha',
          name: 'Matcha Latte',
          quantity: 2,
          paidQuantity: 2,
          unitPriceVnd: 45000,
          note: '',
          status: 'SERVED',
          createdAt: '2026-12-10T14:10:00+07:00',
          updatedAt: '2026-12-10T14:22:00+07:00',
        },
        {
          id: 'oit-mock-5',
          orderId: 'ORD-20261210-02',
          menuItemId: 'menu-cf-sua',
          name: 'Cà phê sữa đá',
          quantity: 1,
          paidQuantity: 1,
          unitPriceVnd: 30000,
          note: '',
          status: 'SERVED',
          createdAt: '2026-12-10T14:10:00+07:00',
          updatedAt: '2026-12-10T14:22:00+07:00',
        },
      ],
    },
    invoices: [
      {
        id: 'INV-20261210-02',
        orderId: 'ORD-20261210-02',
        paymentMethod: 'BANK_TRANSFER',
        totalVnd: 120000,
        collectedByStaffId: 'staff-server-1',
        paidAt: '2026-12-10T14:40:00+07:00',
        createdAt: '2026-12-10T14:40:00+07:00',
        allocations: [
          {
            id: 'alloc-mock-5',
            invoiceId: 'INV-20261210-02',
            orderItemId: 'oit-mock-4',
            itemName: 'Matcha Latte',
            quantity: 2,
            unitPriceVnd: 45000,
            lineTotalVnd: 90000,
          },
          {
            id: 'alloc-mock-6',
            invoiceId: 'INV-20261210-02',
            orderItemId: 'oit-mock-5',
            itemName: 'Cà phê sữa đá',
            quantity: 1,
            unitPriceVnd: 30000,
            lineTotalVnd: 30000,
          },
        ],
      },
    ],
  },
  'ORD-20261210-03': {
    order: {
      id: 'ORD-20261210-03',
      sessionId: 'sess-mock-4',
      tableId: 'tbl-03',
      tableCode: 'B03',
      status: 'CANCELLED',
      totalVnd: 0,
      paidVnd: 0,
      remainingVnd: 0,
      createdAt: '2026-12-10T15:20:00+07:00',
      updatedAt: '2026-12-10T15:25:00+07:00',
      items: [
        {
          id: 'oit-mock-6',
          orderId: 'ORD-20261210-03',
          menuItemId: 'menu-bac-xiu',
          name: 'Bạc xỉu',
          quantity: 1,
          paidQuantity: 0,
          unitPriceVnd: 32000,
          note: '',
          status: 'CANCELLED',
          createdAt: '2026-12-10T15:20:00+07:00',
          updatedAt: '2026-12-10T15:25:00+07:00',
        },
      ],
    },
    invoices: [],
  },
};

export async function fetchOrderDetail(orderId: string): Promise<AdminOrderDetailResult> {
  const encodedId = encodeURIComponent(orderId);
  try {
    const order = await staffApiFetch<OrderDto>(`/api/orders/${encodedId}`);
    let invoices: InvoiceDto[] = [];
    try {
      const invRes = await staffApiFetch<OrderInvoicesResponse>(`/api/orders/${encodedId}/invoices`);
      invoices = invRes.invoices;
    } catch (invErr: unknown) {
      if (!(invErr instanceof ApiClientError && invErr.status === 404)) {
        throw invErr;
      }
    }
    return { order, invoices, isMock: false };
  } catch (error: unknown) {
    if (error instanceof ApiClientError && error.status === 404 && MOCK_ORDER_DETAILS[orderId]) {
      const mock = MOCK_ORDER_DETAILS[orderId];
      return { order: mock.order, invoices: mock.invoices, isMock: true };
    }
    throw error;
  }
}

export async function fetchOrdersReport(
  query: OrdersReportQuery,
): Promise<ReportResult<OrdersReportResponse>> {
  if (query.from && query.to && query.from > query.to) {
    throw new ApiClientError(
      400,
      'VALIDATION_ERROR',
      'Khoảng ngày không hợp lệ: Ngày bắt đầu không được lớn hơn ngày kết thúc.',
    );
  }

  const params = new URLSearchParams();
  if (query.from) params.set('from', query.from);
  if (query.to) params.set('to', query.to);
  if (query.tableId) params.set('tableId', query.tableId);
  if (query.status) params.set('status', query.status);

  const codeFilter = query.orderCode?.trim().toLowerCase() ?? '';
  const qs = params.toString();
  const url = `/api/reports/orders${qs ? `?${qs}` : ''}`;

  try {
    const data = await staffApiFetch<OrdersReportResponse>(url);
    if (!codeFilter) {
      return { data, isMock: false };
    }
    const items = data.items.filter((row) => row.id.toLowerCase().includes(codeFilter));
    return { data: { items, totalCount: items.length }, isMock: false };
  } catch (error: unknown) {
    if (error instanceof ApiClientError && error.status === 404) {
      const filtered = MOCK_ORDER_ROWS.filter((row) => {
        const createdDay = row.createdAt.slice(0, 10);
        if (query.from && createdDay < query.from) return false;
        if (query.to && createdDay > query.to) return false;
        if (query.tableId && row.tableId !== query.tableId) return false;
        if (query.status && row.status !== query.status) return false;
        if (codeFilter && !row.id.toLowerCase().includes(codeFilter)) return false;
        return true;
      });
      return {
        data: { items: filtered, totalCount: filtered.length },
        isMock: true,
      };
    }
    throw error;
  }
}

export async function fetchRevenueReport(
  query: RevenueReportQuery,
): Promise<ReportResult<RevenueReportResponse>> {
  if (!query.from || !query.to) {
    throw new ApiClientError(400, 'VALIDATION_ERROR', 'Vui lòng chọn đầy đủ ngày bắt đầu và ngày kết thúc.');
  }
  if (query.from > query.to) {
    throw new ApiClientError(
      400,
      'VALIDATION_ERROR',
      'Khoảng ngày không hợp lệ: Ngày bắt đầu không được lớn hơn ngày kết thúc.',
    );
  }

  const params = new URLSearchParams({ from: query.from, to: query.to });
  const url = `/api/reports/revenue?${params.toString()}`;

  try {
    const data = await staffApiFetch<RevenueReportResponse>(url);
    return { data, isMock: false };
  } catch (error: unknown) {
    if (error instanceof ApiClientError && error.status === 404) {
      const daily = MOCK_REVENUE_DAILY.filter(
        (point) => point.date >= query.from && point.date <= query.to,
      );
      const totalRevenueVnd = daily.reduce((sum, p) => sum + p.revenueVnd, 0);
      const paymentCount = daily.reduce((sum, p) => sum + p.paymentCount, 0);
      const completedOrderCount = daily.reduce((sum, p) => sum + p.completedOrderCount, 0);
      return {
        data: {
          from: query.from,
          to: query.to,
          timezone: '+07:00',
          totalRevenueVnd,
          paymentCount,
          completedOrderCount,
          daily,
        },
        isMock: true,
      };
    }
    throw error;
  }
}
