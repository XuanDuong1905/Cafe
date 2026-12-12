import type { InvoiceDto, InvoiceReceiptDto } from '@cafe/contracts';

export function buildReceipt(
  invoice: InvoiceDto,
  tableName: string,
  cashierName: string,
): InvoiceReceiptDto {
  return {
    txCode: invoice.id,
    orderId: invoice.orderId,
    tableName,
    printedAt: invoice.paidAt,
    cashierName,
    paymentMethod: invoice.paymentMethod,
    statusLabel: 'Đã thanh toán đủ',
    lines: invoice.allocations.map((line) => ({
      name: line.itemName,
      quantity: line.quantity,
      unitPriceVnd: line.unitPriceVnd,
      lineTotalVnd: line.lineTotalVnd,
    })),
    subtotalVnd: invoice.totalVnd,
    taxVnd: 0,
    totalVnd: invoice.totalVnd,
  };
}
