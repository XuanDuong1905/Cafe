export type StaffRole = 'MANAGER' | 'SERVER' | 'BARISTA';

export type ActorType = 'CUSTOMER' | 'STAFF';

export type TableOperationalStatus = 'ACTIVE' | 'INACTIVE';

export type TableStatus = 'EMPTY' | 'OCCUPIED' | 'PAYMENT_PENDING';

export type SessionStatus = 'OPEN' | 'CLOSED';

export type SessionCloseReason = 'PAID_IN_FULL' | 'EMPTY_OR_ALL_CANCELLED';

export type PendingRequestStatus =
  'PENDING' | 'APPROVED' | 'CANCELLED' | 'REJECTED' | 'EXPIRED';

export type OrderStatus = 'OPEN' | 'PAYMENT_PENDING' | 'PAID' | 'CANCELLED';

export type ItemStatus =
  'CONFIRMED' | 'PREPARING' | 'READY' | 'SERVED' | 'UNAVAILABLE' | 'CANCELLED';

export type KdsNextItemStatus = 'PREPARING' | 'READY';

export type OrderItemAuditAction =
  | 'UPDATE_QUANTITY'
  | 'UPDATE_NOTE'
  | 'CANCEL'
  | 'MARK_UNAVAILABLE'
  | 'MARK_PREPARING'
  | 'MARK_READY'
  | 'MARK_SERVED';

export type ApiErrorCode =
  | 'MENU_ITEM_HAS_TRANSACTIONS'
  | 'TABLE_HAS_OPEN_SESSION'
  | 'NOT_FOUND'
  | 'INTERNAL_ERROR'
  | 'VALIDATION_ERROR'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'INVALID_QR'
  | 'TABLE_INACTIVE'
  | 'SESSION_NOT_FOUND'
  | 'SESSION_CLOSED'
  | 'SESSION_ACCESS_DENIED'
  | 'MENU_ITEM_UNAVAILABLE'
  | 'PRICE_CHANGED'
  | 'REQUEST_NOT_FOUND'
  | 'REQUEST_EXPIRED'
  | 'REQUEST_ALREADY_PROCESSED'
  | 'ORDER_NOT_FOUND'
  | 'ORDER_ITEM_NOT_FOUND'
  | 'ORDER_LOCKED_FOR_PAYMENT'
  | 'INVALID_STATE_TRANSITION'
  | 'UNRESOLVED_UNAVAILABLE_ITEMS'
  | 'PAYMENT_CONFIRMATION_REQUIRED'
  | 'SESSION_HAS_BILLABLE_ITEMS'
  | 'CONCURRENT_MODIFICATION'
  | 'IDEMPOTENCY_CONFLICT'
  | 'RATE_LIMITED';

export interface HealthResponse {
  status: 'ok';
}

export interface MenuItem {
  categoryName?: string;
  hasTransactions?: boolean;
  id: string;
  name: string;
  priceVnd: number;
  code?: string;
  available?: boolean;
  description?: string;
  imageUrl?: string | null;
  status?: import('./catalog.js').MenuItemStatus;
  categoryId?: string;
  category?: import('./catalog.js').CategoryDto;
}

export interface MenuResponse {
  items: MenuItem[];
}

export interface ApiError {
  code: ApiErrorCode | string;
  message: string;
  details?: Record<string, unknown>;
}

export interface TableDto {
  hasOpenSession?: boolean;
  area?: string;
  id: string;
  code: string;
  name: string;
  qrCode: string;
  operationalStatus: TableOperationalStatus;
  status: TableStatus;
}

export interface ServiceSessionDto {
  id: string;
  tableId: string;
  tableCode: string;
  status: SessionStatus;
  openedByStaffId: string;
  openedAt: string;
  closedByStaffId?: string | null;
  closedAt?: string | null;
  closeReason?: SessionCloseReason | null;
}

export interface PendingOrderItemDto {
  id: string;
  menuItemId: string;
  name: string;
  quantity: number;
  unitPriceVnd: number;
  note: string;
}

export interface PendingOrderRequestDto {
  id: string;
  tableId: string;
  tableCode: string;
  status: PendingRequestStatus;
  items: PendingOrderItemDto[];
  totalVnd: number;
  createdAt: string;
  expiresAt: string;
  rejectionReason?: string;
  decidedAt?: string;
}

export interface OrderItemAuditLogDto {
  id: string;
  orderItemId: string;
  actorType: ActorType;
  actorId: string;
  action: OrderItemAuditAction;
  reason?: string | null;
  previousQuantity?: number | null;
  newQuantity?: number | null;
  previousNote?: string | null;
  newNote?: string | null;
  createdAt: string;
}

export interface OrderItemDto {
  id: string;
  orderId: string;
  menuItemId: string;
  name: string;
  quantity: number;
  paidQuantity: number;
  unitPriceVnd: number;
  note: string;
  status: ItemStatus;
  unavailableReason?: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface OrderDto {
  id: string;
  sessionId: string;
  tableId: string;
  tableCode: string;
  status: OrderStatus;
  items: OrderItemDto[];
  totalVnd: number;
  paidVnd: number;
  remainingVnd: number;
  createdAt: string;
  updatedAt: string;
}

export interface TableAccessResponse {
  table: TableDto;
  hasOpenSession: boolean;
  hasSessionAccess: boolean;
  session: ServiceSessionDto | null;
  order: OrderDto | null;
}

export interface OrderItemInput {
  menuItemId: string;
  quantity: number;
  expectedPriceVnd?: number;
  note?: string;
}

export interface CreateOrderRequestBody {
  tableId?: string;
  qrCode?: string;
  items: OrderItemInput[];
}

export type CreateOrderResponse =
  | {
      mode: 'PENDING';
      request: PendingOrderRequestDto;
      pendingToken: string;
    }
  | {
      mode: 'DIRECT_ORDER';
      order: OrderDto;
    };

export interface ApproveOrderResponse {
  session: ServiceSessionDto;
  order: OrderDto;
  sessionToken: string;
}

export interface CancelPendingRequestResponse {
  request: PendingOrderRequestDto;
}

export type PendingRequestStatusResponse =
  | ({ mode: 'APPROVED' } & ApproveOrderResponse)
  | {
      mode: 'PENDING' | 'REJECTED' | 'CANCELLED';
      request: PendingOrderRequestDto;
    };

export interface AddOrderItemsBody {
  items: OrderItemInput[];
}

export interface UpdateOrderItemBody {
  quantity?: number;
  note?: string;
  cancel?: boolean;
  reason?: string;
}

export interface UpdateOrderItemResponse {
  order: OrderDto;
  item: OrderItemDto;
  auditLog: OrderItemAuditLogDto;
}

export interface UpdateItemStatusBody {
  status: KdsNextItemStatus;
}

export interface MarkItemUnavailableBody {
  reason: string;
}

export interface OrderItemActionResponse {
  order: OrderDto;
  item: OrderItemDto;
}

export interface CloseEmptySessionBody {
  reason?: string;
}

export interface CloseEmptySessionResponse {
  session: ServiceSessionDto;
  order: OrderDto | null;
  table: TableDto;
}

export interface PosOverviewResponse {
  shiftPaidVnd: number;
  shiftStartedAt?: string;
  tables: TableDto[];
  pendingRequests: PendingOrderRequestDto[];
  openOrders: OrderDto[];
}

export interface KdsQueueItemDto {
  item: OrderItemDto;
  orderId: string;
  sessionId: string;
  tableId: string;
  tableCode: string;
  orderCreatedAt: string;
}

export interface KdsQueueResponse {
  queue: KdsQueueItemDto[];
  ready: KdsQueueItemDto[];
}

export interface SocketRoomJoinPayload {
  room: 'pos' | 'kds' | 'session' | 'pending';
  sessionId?: string;
  sessionToken?: string;
  pendingRequestId?: string;
  pendingToken?: string;
}

export interface SocketJoinAck {
  ok: boolean;
  room?: string;
  error?: ApiError;
}

export interface ClientToServerEvents {
  'room:join': (
    payload: SocketRoomJoinPayload,
    ack?: (res: SocketJoinAck) => void,
  ) => void;
}

export interface ServerToClientEvents {
  'health:ready': (data: HealthResponse) => void;
  'order:pending': (data: { request: PendingOrderRequestDto }) => void;
  'order:confirmed': (data: {
    session: ServiceSessionDto;
    order: OrderDto;
  }) => void;
  'order:updated': (data: { order: OrderDto; reason?: string }) => void;
  'item:updated': (data: {
    orderId: string;
    sessionId: string;
    tableId: string;
    item: OrderItemDto;
  }) => void;
  'session:closed': (data: {
    session: ServiceSessionDto;
    table: TableDto;
  }) => void;
}
