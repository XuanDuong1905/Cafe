import type { CreateInvoiceBody } from '@cafe/contracts';
import { Router } from 'express';
import { z } from 'zod';

import {
  attachServiceContext,
  requireStaffRole,
  type ServiceRequest,
} from '../service/auth.js';

import type { BillingService } from './service.js';

const invoiceResourceId = z.string().trim().min(1).max(200);
const createInvoiceBody = z.object({
  orderId: invoiceResourceId,
  paymentMethod: z.enum(['CASH', 'BANK_TRANSFER']),
  allocations: z
    .array(
      z.object({
        orderItemId: invoiceResourceId,
        quantity: z.number().int().min(1).max(100),
      }),
    )
    .min(1)
    .max(200)
    .optional(),
});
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

export function createBillingRouter(billingService: BillingService): Router {
  const router = Router();
  router.use(attachServiceContext());

  router.post(
    '/invoices',
    requireStaffRole('SERVER'),
    async (req, res) => {
      const sReq = req as ServiceRequest;
      const body = createInvoiceBody.parse(req.body) as CreateInvoiceBody;
      const result = await billingService.replayInvoice(
        body,
        sReq.staffUser!,
        sReq.idempotencyKey,
      );
      res.status(201).json(result);
    },
  );

  router.post(
    '/orders/:orderId/invoices',
    requireStaffRole('SERVER'),
    async (req, res) => {
      const sReq = req as ServiceRequest;
      const { allocations } = checkoutBody.parse(req.body);
      const result = await billingService.checkoutOrder(
        invoiceResourceId.parse(req.params.orderId),
        sReq.staffUser!,
        sReq.idempotencyKey,
        allocations,
      );
      res.status(201).json(result);
    },
  );

  router.post(
    '/invoices/:invoiceId/confirm',
    requireStaffRole('SERVER'),
    async (req, res) => {
      const sReq = req as ServiceRequest;
      const { paymentMethod } = z
        .object({ paymentMethod: z.enum(['CASH', 'BANK_TRANSFER']) })
        .strict()
        .parse(req.body);
      res.json(
        await billingService.confirmCheckout(
          invoiceResourceId.parse(req.params.invoiceId),
          paymentMethod,
          sReq.staffUser!,
          sReq.idempotencyKey,
        ),
      );
    },
  );

  router.post(
    '/invoices/:invoiceId/cancel',
    requireStaffRole('SERVER'),
    async (req, res) => {
      const sReq = req as ServiceRequest;
      const { reason } = z
        .object({ reason: z.string().trim().min(1).max(1000) })
        .strict()
        .parse(req.body);
      res.json(
        await billingService.cancelCheckout(
          invoiceResourceId.parse(req.params.invoiceId),
          reason,
          sReq.staffUser!,
          sReq.idempotencyKey,
        ),
      );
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
