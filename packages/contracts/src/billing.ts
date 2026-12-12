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
  statusLabel: 'Đã thanh toán đủ';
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
}
