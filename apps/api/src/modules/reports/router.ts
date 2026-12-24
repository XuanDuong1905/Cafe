import type { OrderStatus } from '@cafe/contracts';
import { Router } from 'express';

import { attachServiceContext, requireStaffRole } from '../service/auth.js';
import { ServiceError } from '../service/errors.js';

import type { ReportsService } from './service.js';

function readQueryString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim().length > 0
    ? value.trim()
    : undefined;
}

function readQueryInt(value: unknown): number | undefined {
  const raw = readQueryString(value);
  if (raw === undefined) return undefined;
  return /^\d+$/.test(raw) ? Number(raw) : Number.NaN;
}

export function createReportsRouter(reportsService: ReportsService): Router {
  const router = Router();
  router.use(attachServiceContext());
  router.get(
    '/reports/orders/:orderId',
    requireStaffRole('MANAGER'),
    async (req, res) => {
      res.json(
        await reportsService.getOrderDetails(
          String(req.params.orderId ?? '').trim(),
        ),
      );
    },
  );

  router.get(
    '/reports/orders',
    requireStaffRole('MANAGER'),
    async (req, res) => {
      const orderId = req.query.orderId;
      if (orderId !== undefined && typeof orderId !== 'string')
        throw new ServiceError(400, 'VALIDATION_ERROR', 'Chỉ nhập một mã đơn hàng.');
      const result = await reportsService.getOrdersReport({
        orderId,
        from: readQueryString(req.query.from),
        to: readQueryString(req.query.to),
        tableId: readQueryString(req.query.tableId),
        status: readQueryString(req.query.status) as OrderStatus | undefined,
        limit: readQueryInt(req.query.limit),
        offset: readQueryInt(req.query.offset),
      });
      res.json(result);
    },
  );

  router.get(
    '/reports/revenue',
    requireStaffRole('MANAGER'),
    async (req, res) => {
      const result = await reportsService.getRevenueReport({
        from: readQueryString(req.query.from),
        to: readQueryString(req.query.to),
      });
      res.json(result);
    },
  );

  return router;
}
