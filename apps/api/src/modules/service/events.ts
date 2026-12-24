import type {
  OrderDto,
  OrderItemDto,
  PendingOrderRequestDto,
  ServiceSessionDto,
  TableDto,
} from '@cafe/contracts';

export interface ServiceEventPublisher {
  emitOrderPending(request: PendingOrderRequestDto): void;
  emitPendingCancelled?(request: PendingOrderRequestDto): void;
  emitOrderConfirmed(payload: {
    session: ServiceSessionDto;
    order: OrderDto;
    pendingRequestId?: string;
  }): void;
  emitOrderUpdated(payload: { order: OrderDto; reason?: string; notifyKds?: boolean }): void;
  emitItemUpdated(payload: {
    orderId: string;
    sessionId: string;
    tableId: string;
    item: OrderItemDto;
    notifyKds?: boolean;
  }): void;
  emitSessionClosed(payload: { session: ServiceSessionDto; table: TableDto }): void;
}

export const NOOP_SERVICE_EVENT_PUBLISHER: ServiceEventPublisher = {
  emitOrderPending: () => undefined,
  emitPendingCancelled: () => undefined,
  emitOrderConfirmed: () => undefined,
  emitOrderUpdated: () => undefined,
  emitItemUpdated: () => undefined,
  emitSessionClosed: () => undefined,
};
