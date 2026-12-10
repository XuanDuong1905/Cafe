import type {
  OrderDto,
  ServiceSessionDto,
  TableDto,
} from './index.js';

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
  invoice: InvoiceDto;
  order: OrderDto;
  session: ServiceSessionDto;
  table: TableDto;
  closedSession: boolean;
}

export interface OrderInvoicesResponse {
  orderId: string;
  totalVnd: number;
  paidVnd: number;
  remainingVnd: number;
  invoices: InvoiceDto[];
}
