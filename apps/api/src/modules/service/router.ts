import type {
  AddOrderItemsBody,
  CreateOrderRequestBody,
  MarkItemUnavailableBody,
  UpdateItemStatusBody,
  UpdateOrderItemBody,
} from '@cafe/contracts';
import {
  Router,
  type NextFunction,
  type Request,
  type Response,
} from 'express';

import {
  attachServiceContext,
  requireStaffRole,
  type ServiceRequest,
} from './auth.js';
import { ServiceError } from './errors.js';
import { z } from 'zod';
import type { ServiceFlow } from './service.js';

function asyncHandler(
  handler: (req: ServiceRequest, res: Response) => Promise<void>,
): (req: Request, res: Response, next: NextFunction) => void {
  return (req, res, next) => {
    handler(req as ServiceRequest, res).catch((error: unknown) => {
      if (error instanceof ServiceError) {
        res.status(error.statusCode).json(error.toApiError());
        return;
      }
      next(error);
    });
  };
}

export function createServiceRouter(
  service: ServiceFlow,
  shiftSummary?: (
    staff: NonNullable<ServiceRequest['staffUser']>,
  ) => Promise<{ shiftPaidVnd: number; shiftStartedAt?: string }>,
): Router {
  const router = Router();
  router.use(attachServiceContext());
  router.use((req, _res, next) => {
    if (
      ['POST', 'PATCH'].includes(req.method) &&
      (req.body === null ||
        typeof req.body !== 'object' ||
        Array.isArray(req.body))
    ) {
      next(
        new ServiceError(
          400,
          'VALIDATION_ERROR',
          'Nội dung yêu cầu phải là một đối tượng JSON.',
        ),
      );
      return;
    }
    next();
  });
  const items = z
    .array(
      z.object({
        menuItemId: z.string().trim().min(1).max(200),
        quantity: z.number().int().min(1).max(100),
        expectedPriceVnd: z.number().int().nonnegative().optional(),
        note: z.string().max(1000).optional(),
      }),
    )
    .min(1)
    .max(100);
  router.get(
    '/order-requests/:id',
    asyncHandler(async (req, res) => {
      res.json(
        await service.getRequestStatus(String(req.params.id), req.pendingToken),
      );
    }),
  );

  // CN-01, CN-12: Access table & active session info via static QR code
  router.get(
    '/tables/:qrCode/access',
    asyncHandler(async (req, res) => {
      const result = await service.accessTableByQr(
        String(req.params.qrCode ?? ''),
        req.sessionToken,
      );
      res.json(result);
    }),
  );

  // CN-02: Submit initial order request (Redis PENDING) or direct add-on if active session token is valid
  router.post(
    '/orders',
    asyncHandler(async (req, res) => {
      const body = z
        .object({
          qrCode: z.string().min(1).max(200).optional(),
          tableId: z.string().min(1).max(200).optional(),
          items,
        })
        .parse(req.body);
      const result = await service.createOrder(body as CreateOrderRequestBody, {
        sessionToken: req.sessionToken,
        idempotencyKey: req.idempotencyKey,
      });
      res.status(result.statusCode).json(result.payload);
    }),
  );

  // CN-04: Reload current order state (e.g. on reconnect)
  router.get(
    '/orders/:orderId',
    asyncHandler(async (req, res) => {
      const order = await service.getOrder(String(req.params.orderId ?? ''), {
        sessionToken: req.sessionToken,
        staff: req.staffUser,
      });
      res.json(order);
    }),
  );

  // QD-07: Cancel a temporary PENDING request before approval
  router.post(
    '/orders/:orderId/cancel',
    asyncHandler(async (req, res) => {
      const result = await service.cancelPendingRequest(
        String(req.params.orderId ?? ''),
        {
          pendingToken: req.pendingToken,
          staff: req.staffUser,
        },
      );
      res.json(result);
    }),
  );

  // CN-02, CN-12: Server approves PENDING request -> PostgreSQL transaction -> KDS
  router.post(
    '/orders/:orderId/approve',
    requireStaffRole('SERVER'),
    asyncHandler(async (req, res) => {
      const result = await service.approvePendingRequest(
        String(req.params.orderId ?? ''),
        req.staffUser!,
        req.idempotencyKey,
      );
      res.json(result);
    }),
  );

  // CN-03: Add more items to an existing OPEN order
  router.post(
    '/orders/:orderId/items',
    asyncHandler(async (req, res) => {
      const order = await service.addItemsToOrder(
        String(req.params.orderId ?? ''),
        z.object({ items }).parse(req.body) as AddOrderItemsBody,
        {
          sessionToken: req.sessionToken,
          idempotencyKey: req.idempotencyKey,
        },
      );
      res.status(201).json(order);
    }),
  );

  // CN-05: Edit quantity/note or cancel an order item (QD-07, QD-08)
  router.patch(
    '/orders/:orderId/items/:itemId',
    asyncHandler(async (req, res) => {
      const result = await service.updateOrderItem(
        String(req.params.orderId ?? ''),
        String(req.params.itemId ?? ''),
        z
          .object({
            quantity: z.number().int().min(1).max(100).optional(),
            note: z.string().max(1000).optional(),
            cancel: z.boolean().optional(),
            reason: z.string().max(1000).optional(),
          })
          .strict()
          .refine(
            (body) =>
              body.cancel !== true ||
              (body.quantity === undefined && body.note === undefined),
            { message: 'Yêu cầu hủy món không được kèm số lượng hoặc ghi chú.' },
          )
          .parse(req.body) as UpdateOrderItemBody,
        {
          sessionToken: req.sessionToken,
          staff: req.staffUser,
        },
      );
      res.json(result);
    }),
  );

  // CN-06: Barista updates KDS item progress (CONFIRMED -> PREPARING -> READY)
  router.patch(
    '/order-items/:itemId/status',
    requireStaffRole('BARISTA'),
    asyncHandler(async (req, res) => {
      const body: UpdateItemStatusBody = z
        .object({ status: z.enum(['PREPARING', 'READY']) })
        .parse(req.body);
      const result = await service.updateItemKdsStatus(
        String(req.params.itemId ?? ''),
        body.status,
        req.staffUser!,
      );
      res.json(result);
    }),
  );

  // CN-07: Barista reports item unavailable with mandatory reason
  router.post(
    '/order-items/:itemId/unavailable',
    requireStaffRole('BARISTA'),
    asyncHandler(async (req, res) => {
      const body: MarkItemUnavailableBody = z
        .object({ reason: z.string().trim().min(1).max(1000) })
        .strict()
        .parse(req.body);
      const result = await service.markItemUnavailable(
        String(req.params.itemId ?? ''),
        body.reason,
        req.staffUser!,
      );
      res.json(result);
    }),
  );

  // CN-08: Server confirms READY -> SERVED
  router.post(
    '/order-items/:itemId/served',
    requireStaffRole('SERVER'),
    asyncHandler(async (req, res) => {
      const result = await service.markItemServed(
        String(req.params.itemId ?? ''),
        req.staffUser!,
      );
      res.json(result);
    }),
  );

  // CN-12, QD-10: Close empty or all-cancelled session without billing
  router.post(
    '/sessions/:sessionId/close-empty',
    requireStaffRole('SERVER'),
    asyncHandler(async (req, res) => {
      z.object({}).strict().parse(req.body);
      const result = await service.closeEmptySession(
        String(req.params.sessionId ?? ''),
        req.staffUser!,
      );
      res.json(result);
    }),
  );

  // POS & KDS overview endpoints for initial load and reconnect sync
  router.get(
    '/service/pos/overview',
    requireStaffRole('SERVER'),
    asyncHandler(async (req, res) => {
      const result = await service.getPosOverview(req.staffUser!);
      res.json({
        ...result,
        ...(shiftSummary ? await shiftSummary(req.staffUser!) : {}),
      });
    }),
  );

  router.get(
    '/service/kds/queue',
    requireStaffRole('BARISTA'),
    asyncHandler(async (req, res) => {
      const result = await service.getKdsQueue(req.staffUser!);
      res.json(result);
    }),
  );

  return router;
}
