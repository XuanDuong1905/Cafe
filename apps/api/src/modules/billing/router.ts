import type {
  CollectPaymentRequest,
  CreateInvoiceRequest,
  VoidInvoiceRequest,
} from '@cafe/contracts';
import type { PrismaClient } from '@prisma/client';
import { Router } from 'express';

import { parsePositiveBigInt } from '../../lib/http-error.js';
import { requireStaffRole, type StaffRequest } from '../../lib/staff-auth.js';
import {
  collectPayment,
  createInvoice,
  getOrderBillingSummary,
  type PendingTableChecker,
  voidInvoice,
} from './service.js';

export function createBillingRouter(
  prisma: PrismaClient,
  hasPendingRequestsForTable?: PendingTableChecker,
): Router {
  const router = Router();

  router.get(
    '/billing/orders/:orderId',
    requireStaffRole(prisma, ['SERVER', 'MANAGER']),
    async (request: StaffRequest, response, next) => {
      try {
        const orderId = parsePositiveBigInt(String(request.params.orderId), 'orderId');
        const summary = await getOrderBillingSummary(prisma, orderId);
        response.json(summary);
      } catch (error) {
        next(error);
      }
    },
  );

  router.post(
    '/billing/orders/:orderId/invoices',
    requireStaffRole(prisma, ['SERVER']),
    async (request: StaffRequest, response, next) => {
      try {
        const orderId = parsePositiveBigInt(String(request.params.orderId), 'orderId');
        const body = (request.body ?? {}) as CreateInvoiceRequest;
        const invoice = await createInvoice(prisma, orderId, request.staff!.userId, body);
        response.status(201).json(invoice);
      } catch (error) {
        next(error);
      }
    },
  );

  router.post(
    '/billing/invoices/:invoiceId/void',
    requireStaffRole(prisma, ['SERVER']),
    async (request: StaffRequest, response, next) => {
      try {
        const invoiceId = parsePositiveBigInt(String(request.params.invoiceId), 'invoiceId');
        const body = (request.body ?? {}) as VoidInvoiceRequest;
        const invoice = await voidInvoice(prisma, invoiceId, request.staff!.userId, body.reason);
        response.json(invoice);
      } catch (error) {
        next(error);
      }
    },
  );

  router.post(
    '/billing/invoices/:invoiceId/payments',
    requireStaffRole(prisma, ['SERVER']),
    async (request: StaffRequest, response, next) => {
      try {
        const invoiceId = parsePositiveBigInt(String(request.params.invoiceId), 'invoiceId');
        const body = (request.body ?? {}) as CollectPaymentRequest;
        const result = await collectPayment(
          prisma,
          invoiceId,
          request.staff!.userId,
          body,
          hasPendingRequestsForTable,
        );
        response.status(result.idempotentReplay ? 200 : 201).json(result);
      } catch (error) {
        next(error);
      }
    },
  );

  return router;
}
