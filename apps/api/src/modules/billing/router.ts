import type { CreateInvoiceBody } from '@cafe/contracts';
import { Router, type NextFunction, type Response } from 'express';

import {
  attachServiceContext,
  requireStaffRole,
  type ServiceRequest,
} from '../service/auth.js';

import type { BillingService } from './service.js';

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
      const result = await billingService.createInvoice(
        req.body as CreateInvoiceBody,
        req.staffUser!,
        req.idempotencyKey,
      );
      res.status(201).json(result);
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
