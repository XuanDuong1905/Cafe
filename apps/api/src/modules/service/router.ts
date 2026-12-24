import type {
  AddOrderItemsBody,
  CreateOrderRequestBody,
  MarkItemUnavailableBody,
  UpdateItemStatusBody,
  UpdateOrderItemBody,
} from '@cafe/contracts';
import { Router } from 'express';
import { z } from 'zod';

import { MemoryRateLimiter } from '../../lib/rate-limit.js';
import {
  attachServiceContext,
  requireStaffRole,
  type ServiceRequest,
} from './auth.js';
import { ServiceError } from './errors.js';
import type { ServiceFlow } from './service.js';

export function createServiceRouter(
  service: ServiceFlow,
  shiftSummary?: (
    staff: NonNullable<ServiceRequest['staffUser']>,
  ) => Promise<{ shiftPaidVnd: number; shiftStartedAt?: string }>,
  options: { orderRateLimitPerMinute?: number } = {},
): Router {
  const router = Router();
  const orderLimiter = new MemoryRateLimiter(10_000);
  const orderLimit = options.orderRateLimitPerMinute ?? 30;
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
  router.get('/order-requests/:id', async (req, res) => {
    const sReq = req as ServiceRequest;
    res.json(
      await service.getRequestStatus(
        String(req.params.id ?? '').trim(),
        sReq.pendingToken,
      ),
    );
  });

  // CN-01, CN-12: Access table & active session info via static QR code
  router.get('/tables/:qrCode/access', async (req, res) => {
    const sReq = req as ServiceRequest;
    const result = await service.accessTableByQr(
      String(req.params.qrCode ?? ''),
      sReq.sessionToken,
    );
    res.json(result);
  });

  // CN-02: Submit initial order request (Redis PENDING) or direct add-on if active session token is valid
  router.post('/orders', async (req, res) => {
    const sReq = req as ServiceRequest;
    const ip = req.ip || 'unknown';
    if (!orderLimiter.consume(`orders:${ip}`, orderLimit, 60_000)) {
      res.status(429).json({
        code: 'RATE_LIMITED',
        message: 'Bạn gửi yêu cầu quá nhanh. Vui lòng thử lại sau ít phút.',
      });
      return;
    }
    const body = z
      .object({
        qrCode: z.string().trim().min(1).max(200).optional(),
        tableId: z.string().trim().min(1).max(200).optional(),
        items,
      })
      .parse(req.body);
    const result = await service.createOrder(body as CreateOrderRequestBody, {
      sessionToken: sReq.sessionToken,
      idempotencyKey: sReq.idempotencyKey,
    });
    res.status(result.statusCode).json(result.payload);
  });

  // CN-04: Reload current order state (e.g. on reconnect)
  router.get('/orders/:orderId', async (req, res) => {
    const sReq = req as ServiceRequest;
    const order = await service.getOrder(
      String(req.params.orderId ?? '').trim(),
      {
        sessionToken: sReq.sessionToken,
        staff: sReq.staffUser,
      },
    );
    res.json(order);
  });

  // QD-07: Cancel a temporary PENDING request before approval
  router.post('/orders/:orderId/cancel', async (req, res) => {
    const sReq = req as ServiceRequest;
    const body = z
      .object({ reason: z.string().trim().min(1).max(1000).optional() })
      .strict()
      .parse(req.body);
    const result = await service.cancelPendingRequest(
      String(req.params.orderId ?? '').trim(),
      {
        pendingToken: sReq.pendingToken,
        staff: sReq.staffUser,
        reason: body.reason,
      },
    );
    res.json(result);
  });

  // CN-02, CN-12: Server approves PENDING request -> PostgreSQL transaction -> KDS
  router.post(
    '/orders/:orderId/approve',
    requireStaffRole('SERVER'),
    async (req, res) => {
      const sReq = req as ServiceRequest;
      const result = await service.approvePendingRequest(
        String(req.params.orderId ?? '').trim(),
        sReq.staffUser!,
        sReq.idempotencyKey,
      );
      res.json(result);
    },
  );

  // CN-03: Add more items to an existing OPEN order
  router.post('/orders/:orderId/items', async (req, res) => {
    const sReq = req as ServiceRequest;
    const order = await service.addItemsToOrder(
      String(req.params.orderId ?? '').trim(),
      z.object({ items }).parse(req.body) as AddOrderItemsBody,
      {
        sessionToken: sReq.sessionToken,
        idempotencyKey: sReq.idempotencyKey,
      },
    );
    res.status(201).json(order);
  });

  // CN-05: Edit quantity/note or cancel an order item (QD-07, QD-08)
  router.patch('/orders/:orderId/items/:itemId', async (req, res) => {
    const sReq = req as ServiceRequest;
    const result = await service.updateOrderItem(
      String(req.params.orderId ?? '').trim(),
      String(req.params.itemId ?? '').trim(),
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
        sessionToken: sReq.sessionToken,
        staff: sReq.staffUser,
      },
    );
    res.json(result);
  });

  // CN-06: Barista updates KDS item progress (CONFIRMED -> PREPARING -> READY)
  router.patch(
    '/order-items/:itemId/status',
    requireStaffRole('BARISTA'),
    async (req, res) => {
      const sReq = req as ServiceRequest;
      const body: UpdateItemStatusBody = z
        .object({ status: z.enum(['PREPARING', 'READY']) })
        .parse(req.body);
      const result = await service.updateItemKdsStatus(
        String(req.params.itemId ?? '').trim(),
        body.status,
        sReq.staffUser!,
      );
      res.json(result);
    },
  );

  // CN-07: Barista reports item unavailable with mandatory reason
  router.post(
    '/order-items/:itemId/unavailable',
    requireStaffRole('BARISTA'),
    async (req, res) => {
      const sReq = req as ServiceRequest;
      const body: MarkItemUnavailableBody = z
        .object({ reason: z.string().trim().min(1).max(1000) })
        .strict()
        .parse(req.body);
      const result = await service.markItemUnavailable(
        String(req.params.itemId ?? '').trim(),
        body.reason,
        sReq.staffUser!,
      );
      res.json(result);
    },
  );

  // CN-08: Server confirms READY -> SERVED
  router.post(
    '/order-items/:itemId/served',
    requireStaffRole('SERVER'),
    async (req, res) => {
      const sReq = req as ServiceRequest;
      const result = await service.markItemServed(
        String(req.params.itemId ?? '').trim(),
        sReq.staffUser!,
      );
      res.json(result);
    },
  );

  // CN-12, QD-10: Close empty or all-cancelled session without billing
  router.post(
    '/sessions/:sessionId/close-empty',
    requireStaffRole('SERVER'),
    async (req, res) => {
      const sReq = req as ServiceRequest;
      z.object({}).strict().parse(req.body);
      const result = await service.closeEmptySession(
        String(req.params.sessionId ?? '').trim(),
        sReq.staffUser!,
      );
      res.json(result);
    },
  );

  // POS & KDS overview endpoints for initial load and reconnect sync
  router.get(
    '/service/pos/overview',
    requireStaffRole('SERVER'),
    async (req, res) => {
      const sReq = req as ServiceRequest;
      const result = await service.getPosOverview(sReq.staffUser!);
      res.json({
        ...result,
        ...(shiftSummary ? await shiftSummary(sReq.staffUser!) : {}),
      });
    },
  );

  router.get(
    '/service/kds/queue',
    requireStaffRole('BARISTA'),
    async (req, res) => {
      const sReq = req as ServiceRequest;
      const result = await service.getKdsQueue(sReq.staffUser!);
      res.json(result);
    },
  );

  return router;
}
