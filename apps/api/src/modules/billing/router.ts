import type { CreateInvoiceBody } from '@cafe/contracts';
import { Router } from 'express';
import { z } from 'zod';

import {
  attachServiceContext,
  requireStaffRole,
  type ServiceRequest,
} from '../service/auth.js';

import type { BillingService } from './service.js';

const createInvoiceBody = z.object({
  orderId: z.string().trim().min(1).max(200),
  paymentMethod: z.enum(['CASH', 'BANK_TRANSFER']),
  allocations: z
    .array(
      z.object({
        orderItemId: z.string().trim().min(1).max(200),
        quantity: z.number().int().min(1).max(100),
      }),
    )
    .min(1)
    .max(200)
    .optional(),
});

export function createBillingRouter(billingService: BillingService): Router {
  const router = Router();
  router.use(attachServiceContext());

  router.post(
    '/invoices',
    requireStaffRole('SERVER'),
    async (req, res) => {
      const sReq = req as ServiceRequest;
      const body = createInvoiceBody.parse(req.body) as CreateInvoiceBody;
      const result = await billingService.createInvoice(
        body,
        sReq.staffUser!,
        sReq.idempotencyKey,
      );
      res.status(201).json(result);
    },
  );

  router.get(
    '/orders/:orderId/invoices',
    requireStaffRole('SERVER', 'MANAGER'),
    async (req, res) => {
      const result = await billingService.listOrderInvoices(
        String(req.params.orderId ?? '').trim(),
      );
      res.json(result);
    },
  );

  return router;
}
