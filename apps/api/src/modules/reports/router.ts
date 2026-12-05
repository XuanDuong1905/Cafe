import type { OrderStatus } from '@cafe/contracts';
import type { PrismaClient } from '@prisma/client';
import { Router } from 'express';

import { HttpError, parsePositiveBigInt } from '../../lib/http-error.js';
import { requireStaffRole } from '../../lib/staff-auth.js';
import { getOrderDetailReport, getRevenueReport, searchOrders } from './service.js';

function getSingleQuery(value: unknown): string | undefined {
  if (typeof value === 'string') return value;
  if (Array.isArray(value) && typeof value[0] === 'string') return value[0];
  return undefined;
}

function parseOptionalPositiveInt(raw: string | undefined, fieldName: string): number | undefined {
  if (raw === undefined || raw.trim() === '') return undefined;
  if (!/^\d+$/.test(raw.trim())) {
    throw new HttpError(400, 'INVALID_QUERY', `Tham số ${fieldName} phải là số nguyên dương.`);
  }
  const num = Number(raw.trim());
  if (!Number.isSafeInteger(num) || num <= 0) {
    throw new HttpError(400, 'INVALID_QUERY', `Tham số ${fieldName} phải là số nguyên dương.`);
  }
  return num;
}

export function createReportsRouter(prisma: PrismaClient): Router {
  const router = Router();

  router.get(
    '/reports/orders',
    requireStaffRole(prisma, ['MANAGER']),
    async (request, response, next) => {
      try {
        const orderCode = getSingleQuery(request.query.orderCode);
        const rawTableId = getSingleQuery(request.query.tableId);
        const status = getSingleQuery(request.query.status) as OrderStatus | undefined;
        const fromDate = getSingleQuery(request.query.fromDate);
        const toDate = getSingleQuery(request.query.toDate);
        const page = parseOptionalPositiveInt(getSingleQuery(request.query.page), 'page');
        const pageSize = parseOptionalPositiveInt(getSingleQuery(request.query.pageSize), 'pageSize');

        const result = await searchOrders(prisma, {
          orderCode,
          tableId: rawTableId ? parsePositiveBigInt(rawTableId, 'tableId') : undefined,
          status,
          fromDate,
          toDate,
          page,
          pageSize,
        });

        response.json(result);
      } catch (error) {
        next(error);
      }
    },
  );

  router.get(
    '/reports/orders/:orderId',
    requireStaffRole(prisma, ['MANAGER']),
    async (request, response, next) => {
      try {
        const orderId = parsePositiveBigInt(String(request.params.orderId), 'orderId');
        const detail = await getOrderDetailReport(prisma, orderId);
        response.json(detail);
      } catch (error) {
        next(error);
      }
    },
  );

  router.get(
    '/reports/revenue',
    requireStaffRole(prisma, ['MANAGER']),
    async (request, response, next) => {
      try {
        const fromDate = getSingleQuery(request.query.fromDate);
        const toDate = getSingleQuery(request.query.toDate);

        if (!fromDate || !toDate) {
          throw new HttpError(
            400,
            'MISSING_DATE_RANGE',
            'Cần cung cấp đầy đủ fromDate và toDate theo định dạng YYYY-MM-DD.',
          );
        }

        const report = await getRevenueReport(prisma, fromDate, toDate);
        response.json(report);
      } catch (error) {
        next(error);
      }
    },
  );

  return router;
}
