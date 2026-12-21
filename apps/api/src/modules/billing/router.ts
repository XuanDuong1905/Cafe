import type { CreateInvoiceBody } from '@cafe/contracts';
import { Router, type NextFunction, type Response } from 'express';
import { z } from 'zod';

import {
  attachServiceContext,
  requireStaffRole,
  type ServiceRequest,
} from '../service/auth.js';

import type { BillingService } from './service.js';

const invoiceResourceId = z.string().trim().min(1).max(200);
const checkoutBody = z
  .object({
    allocations: z
      .array(
        z
          .object({
            orderItemId: invoiceResourceId,
            quantity: z.number().int().min(1).max(100),
          })
          .strict(),
      )
      .min(1)
      .max(100)
      .optional(),
  })
  .strict();

function asyncHandler(
  handler: (request: ServiceRequest, response: Response) => Promise<void>,
) {
  return (
    request: ServiceRequest,
    response: Response,
    next: NextFunction,
  ): void => {
    void handler(request, response).catch(next);
  };
}

export function createBillingRouter(billingService: BillingService): Router {
  const router = Router();
  router.use(attachServiceContext());

  router.post(
    '/invoices',
    requireStaffRole('SERVER'),
    asyncHandler(async (req, res) => {
      const result = await billingService.replayInvoice(
        req.body as CreateInvoiceBody,
        req.staffUser!,
        req.idempotencyKey,
      );
      res.status(201).json(result);
    }),
  );

  router.post(
    '/orders/:orderId/invoices',
    requireStaffRole('SERVER'),
    asyncHandler(async (req, res) => {
      const { allocations } = checkoutBody.parse(req.body);
      const result = await billingService.checkoutOrder(
        invoiceResourceId.parse(req.params.orderId),
        req.staffUser!,
        req.idempotencyKey,
        allocations,
      );
      res.status(201).json(result);
    }),
  );

  router.post(
    '/invoices/:invoiceId/confirm',
    requireStaffRole('SERVER'),
    asyncHandler(async (req, res) => {
      const { paymentMethod } = z
        .object({ paymentMethod: z.enum(['CASH', 'BANK_TRANSFER']) })
        .strict()
        .parse(req.body);
      res.json(
        await billingService.confirmCheckout(
          invoiceResourceId.parse(req.params.invoiceId),
          paymentMethod,
          req.staffUser!,
          req.idempotencyKey,
        ),
      );
    }),
  );

  router.post(
    '/invoices/:invoiceId/cancel',
    requireStaffRole('SERVER'),
    asyncHandler(async (req, res) => {
      const { reason } = z
        .object({ reason: z.string().trim().min(1).max(1000) })
        .strict()
        .parse(req.body);
      res.json(
        await billingService.cancelCheckout(
          invoiceResourceId.parse(req.params.invoiceId),
          reason,
          req.staffUser!,
          req.idempotencyKey,
        ),
      );
    }),
  );

  router.get(
    '/orders/:orderId/invoices',
    requireStaffRole('SERVER', 'MANAGER'),
    asyncHandler(async (req, res) => {
      const result = await billingService.listOrderInvoices(
        String(req.params.orderId ?? ''),
      );
      res.json(result);
    }),
  );

  return router;
}
