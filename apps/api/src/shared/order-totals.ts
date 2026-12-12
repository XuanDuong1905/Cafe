import type { OrderItemDto } from '@cafe/contracts';
import { ServiceError } from '../modules/service/errors.js';

export const MAX_ORDER_TOTAL_VND = 2_147_483_647;
export function assertOrderTotalVnd(totalVnd: number) {
  if (
    !Number.isSafeInteger(totalVnd) ||
    totalVnd < 0 ||
    totalVnd > MAX_ORDER_TOTAL_VND
  ) {
    throw new ServiceError(
      400,
      'VALIDATION_ERROR',
      `Tổng tiền đơn không được vượt ${MAX_ORDER_TOTAL_VND} VND.`,
      { maxTotalVnd: MAX_ORDER_TOTAL_VND },
    );
  }
}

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
