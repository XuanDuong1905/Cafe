import type { OrderItemDto } from '@cafe/contracts';

export function computeOrderTotals(
  items: Pick<
    OrderItemDto,
    'status' | 'quantity' | 'unitPriceVnd' | 'paidQuantity'
  >[],
) {
  let totalVnd = 0;
  let paidVnd = 0;
  for (const item of items) {
    if (item.status === 'CANCELLED' || item.status === 'UNAVAILABLE') continue;
    totalVnd += item.quantity * item.unitPriceVnd;
    paidVnd += item.paidQuantity * item.unitPriceVnd;
  }
  return { totalVnd, paidVnd, remainingVnd: Math.max(0, totalVnd - paidVnd) };
}
