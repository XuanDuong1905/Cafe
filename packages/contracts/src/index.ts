export type StaffRole = 'MANAGER' | 'SERVER' | 'BARISTA';

export type ItemStatus = 'CONFIRMED' | 'PREPARING' | 'READY' | 'SERVED';

export type OrderItemStatus = ItemStatus | 'PENDING_ACTION' | 'CANCELLED';

export type DishStatus = 'AVAILABLE' | 'OUT_OF_STOCK' | 'DISCONTINUED';

export type SessionStatus = 'OPEN' | 'CLOSED';

export type SessionCloseReason = 'PAID' | 'NO_CHARGE';

export type OrderStatus = 'OPEN' | 'PENDING_PAYMENT' | 'PAID' | 'CANCELLED';

export type OrderBatchSourceType = 'APPROVED_REQUEST' | 'ADD_ON';

export type InvoiceType = 'FULL' | 'SPLIT';

export type InvoiceStatus = 'WAITING' | 'COLLECTED' | 'VOID';

export type PaymentMethod = 'CASH' | 'BANK_TRANSFER';

export interface HealthResponse {
  status: 'ok';
}

export interface MenuItem {
  id: string;
  name: string;
  priceVnd: number;
}

export interface MenuResponse {
  items: MenuItem[];
}

export interface ApiError {
  code: string;
  message: string;
}

export interface ServerToClientEvents {
  'health:ready': (data: HealthResponse) => void;
}

/* ---------- Billing contracts (CN-09, QD-09, QD-10, QD-12) ---------- */

export interface BillingOrderItemSummary {
  orderItemId: string;
  dishId: string;
  dishName: string;
  unitPriceVnd: number;
  quantity: number;
  allocatedQuantity: number;
  remainingQuantity: number;
  lineTotalVnd: number;
  status: OrderItemStatus;
  note: string | null;
}

export interface InvoiceItemDetail {
  invoiceItemId: string;
  orderItemId: string;
  dishName: string;
  quantity: number;
  unitPriceVnd: number;
  lineAmountVnd: number;
}

export interface PaymentRecord {
  paymentId: string;
  invoiceId: string;
  idempotencyKey: string;
  amountVnd: number;
  method: PaymentMethod;
  collectedBy: string;
  paidAt: string;
}

export interface InvoiceDetail {
  invoiceId: string;
  invoiceCode: string;
  orderId: string;
  invoiceType: InvoiceType;
  totalAmountVnd: number;
  status: InvoiceStatus;
  createdBy: string;
  createdAt: string;
  voidedBy: string | null;
  voidedAt: string | null;
  voidReason: string | null;
  items: InvoiceItemDetail[];
  payment: PaymentRecord | null;
}

export interface OrderBillingSummary {
  orderId: string;
  orderCode: string;
  orderStatus: OrderStatus;
  sessionId: string;
  sessionStatus: SessionStatus;
  tableId: string;
  tableName: string;
  area: string;
  totalAmountVnd: number;
  paidAmountVnd: number;
  remainingAmountVnd: number;
  hasPendingActionItems: boolean;
  items: BillingOrderItemSummary[];
  waitingInvoice: InvoiceDetail | null;
  invoices: InvoiceDetail[];
  payments: PaymentRecord[];
}

export interface SplitInvoiceItemInput {
  orderItemId: string;
  quantity: number;
}

export interface CreateInvoiceRequest {
  invoiceType: InvoiceType;
  items?: SplitInvoiceItemInput[];
}

export interface VoidInvoiceRequest {
  reason?: string;
}

export interface CollectPaymentRequest {
  idempotencyKey: string;
  method: PaymentMethod;
}

export interface CollectPaymentResponse {
  idempotentReplay: boolean;
  payment: PaymentRecord;
  invoice: InvoiceDetail;
  orderStatus: OrderStatus;
  sessionStatus: SessionStatus;
  sessionCloseReason: SessionCloseReason | null;
  remainingAmountVnd: number;
}

/* ---------- Reports contracts (CN-14, CN-15, QD-11) ---------- */

export interface OrderSearchItem {
  orderId: string;
  orderCode: string;
  status: OrderStatus;
  tableId: string;
  tableName: string;
  area: string;
  sessionId: string;
  sessionStatus: SessionStatus;
  totalAmountVnd: number;
  paidAmountVnd: number;
  remainingAmountVnd: number;
  activeItemCount: number;
  createdAt: string;
  closedAt: string | null;
}

export interface OrderSearchResponse {
  items: OrderSearchItem[];
  total: number;
  page: number;
  pageSize: number;
}

export interface OrderDetailReport extends OrderBillingSummary {
  createdAt: string;
  updatedAt: string;
  closedAt: string | null;
}

export interface RevenueByMethod {
  CASH: number;
  BANK_TRANSFER: number;
}

export interface RevenueReportResponse {
  fromDate: string;
  toDate: string;
  timezone: 'Asia/Ho_Chi_Minh';
  revenueVnd: number;
  completedOrderCount: number;
  collectedInvoiceCount: number;
  byMethod: RevenueByMethod;
}
