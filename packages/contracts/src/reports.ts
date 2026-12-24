import type {
  OrderStatus,
  OrderDto,
  OrderItemDto,
  TableDto,
  PaymentMethod,
  InvoiceDto,
} from './index.js';

export interface OrdersReportQuery {
  orderId?: string;
  from?: string;
  to?: string;
  tableId?: string;
  status?: OrderStatus;
  limit?: number;
  offset?: number;
}

export function formatOrderCode(id?: string): string {
  if (!id) return '';
  if (id.length <= 12) return id;
  return `#${id.slice(-6).toUpperCase()}`;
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
  orders: RevenueOrderDto[];
  from: string;
  to: string;
  timezone: '+07:00';
  totalRevenueVnd: number;
  paymentCount: number;
  completedOrderCount: number;
  daily: RevenueDailyPointDto[];
}
export interface RevenueOrderDto {
  id: string;
  tableCode: string;
  status: OrderStatus;
  createdAt: string;
  totalVnd: number;
  paidVnd: number;
  collectedVndInPeriod: number;
  invoiceCount: number;
}
export interface OrderDetailResponse extends OrderDto {
  code: string;
  table: TableDto;
  cashierName: string | null;
  paymentMethod: PaymentMethod | null;
  invoiceCount: number;
  lines: OrderItemDto[];
  invoices: InvoiceDto[];
}
