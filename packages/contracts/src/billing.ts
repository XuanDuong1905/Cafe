import type { OrderDto, ServiceSessionDto, TableDto } from './index.js';

export type PaymentMethod = 'CASH' | 'BANK_TRANSFER';

export interface InvoiceAllocationInput {
  orderItemId: string;
  quantity: number;
}

export interface CreateInvoiceBody {
  orderId: string;
  paymentMethod: PaymentMethod;
  allocations?: InvoiceAllocationInput[];
}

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
  status?: 'PAID';
  receipt?: InvoiceReceiptDto;
  id: string;
  orderId: string;
  paymentMethod: PaymentMethod;
  totalVnd: number;
  collectedByStaffId: string;
  paidAt: string;
  createdAt: string;
  allocations: InvoiceAllocationDto[];
}

export interface CreateInvoiceResponse {
  receipt: InvoiceReceiptDto;
  invoice: InvoiceDto;
  order: OrderDto;
  session: ServiceSessionDto;
  table: TableDto;
  closedSession: boolean;
}
export interface InvoiceReceiptDto {
  txCode: string;
  orderId: string;
  tableName: string;
  printedAt: string;
  cashierName: string;
  paymentMethod: PaymentMethod;
  statusLabel: 'Đã thu hóa đơn' | 'Đã thanh toán đủ';
  lines: Array<{
    name: string;
    quantity: number;
    unitPriceVnd: number;
    lineTotalVnd: number;
  }>;
  subtotalVnd: number;
  taxVnd: number;
  totalVnd: number;
}

export interface OrderInvoicesResponse {
  orderId: string;
  totalVnd: number;
  paidVnd: number;
  remainingVnd: number;
  invoices: InvoiceDto[];
  pendingInvoice: PendingInvoiceDto | null;
  cancelledInvoices: CancelledInvoiceDto[];
}

interface CheckoutInvoiceDto {
  id: string;
  orderId: string;
  totalVnd: number;
  allocations: InvoiceAllocationDto[];
  createdAt: string;
  createdByStaffId: string;
}

export interface PendingInvoiceDto extends CheckoutInvoiceDto {
  status: 'PENDING';
}

export interface CancelledInvoiceDto extends CheckoutInvoiceDto {
  status: 'CANCELLED';
  reason: string;
  cancelledAt: string;
  cancelledByStaffId: string;
}

export interface InvoiceCheckoutResponse {
  invoice: PendingInvoiceDto;
  order: OrderDto;
  table: TableDto;
}

export interface InvoiceCancellationResponse {
  invoice: CancelledInvoiceDto;
  order: OrderDto;
  table: TableDto;
}
