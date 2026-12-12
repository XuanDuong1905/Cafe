import type { OrderStatus } from '@cafe/contracts';
import { Router, type NextFunction, type Response } from 'express';

import {
  attachServiceContext,
  requireStaffRole,
  type ServiceRequest,
} from '../service/auth.js';

import type { ReportsService } from './service.js';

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

function readQueryString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim().length > 0
    ? value.trim()
    : undefined;
}

export function createReportsRouter(reportsService: ReportsService): Router {
  const router = Router();
  router.use(attachServiceContext());
  router.get(
    '/reports/orders/:orderId',
    requireStaffRole('MANAGER'),
    asyncHandler(async (req, res) => {
      res.json(
        await reportsService.getOrderDetails(String(req.params.orderId)),
      );
    }),
  );

  router.get(
    '/reports/orders',
    requireStaffRole('MANAGER'),
    asyncHandler(async (req, res) => {
      const result = await reportsService.getOrdersReport({
        from: readQueryString(req.query.from),
        to: readQueryString(req.query.to),
        tableId: readQueryString(req.query.tableId),
        status: readQueryString(req.query.status) as OrderStatus | undefined,
      });
      res.json(result);
    }),
  );

  router.get(
    '/reports/revenue',
    requireStaffRole('MANAGER'),
    asyncHandler(async (req, res) => {
      const result = await reportsService.getRevenueReport({
        from: readQueryString(req.query.from),
        to: readQueryString(req.query.to),
      });
      res.json(result);
    }),
  );

  return router;
}
