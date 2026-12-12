import type { OrderStatus } from './index.js';

export interface OrdersReportQuery {
  from?: string;
  to?: string;
  tableId?: string;
  status?: OrderStatus;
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
