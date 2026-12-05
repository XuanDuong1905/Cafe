import type { ApiError, HealthResponse } from '@cafe/contracts';
import type { PrismaClient } from '@prisma/client';
import express, { type ErrorRequestHandler, type Express } from 'express';

import { HttpError } from './lib/http-error.js';
import { createBillingRouter } from './modules/billing/router.js';
import type { PendingTableChecker } from './modules/billing/service.js';
import { createCatalogRouter } from './modules/catalog/router.js';
import { createReportsRouter } from './modules/reports/router.js';

export interface CreateAppOptions {
  hasPendingRequestsForTable?: PendingTableChecker;
}

export function createApp(prisma: PrismaClient, options?: CreateAppOptions): Express {
  const app = express();

  app.disable('x-powered-by');
  app.use(express.json());

  app.get('/api/health', (_request, response) => {
    response.json({ status: 'ok' } satisfies HealthResponse);
  });

  app.use('/api', createCatalogRouter(prisma));
  app.use('/api', createBillingRouter(prisma, options?.hasPendingRequestsForTable));
  app.use('/api', createReportsRouter(prisma));

  app.use('/api', (_request, response) => {
    response.status(404).json({
      code: 'NOT_FOUND',
      message: 'Không tìm thấy API.',
    } satisfies ApiError);
  });

  const handleError: ErrorRequestHandler = (error: unknown, _request, response, next) => {
    if (response.headersSent) {
      next(error);
      return;
    }

    if (error instanceof HttpError) {
      response.status(error.statusCode).json({
        code: error.code,
        message: error.message,
      } satisfies ApiError);
      return;
    }

    console.error(error instanceof Error ? error.name : 'API error');
    response.status(500).json({
      code: 'INTERNAL_ERROR',
      message: 'Không thể xử lý yêu cầu lúc này.',
    } satisfies ApiError);
  };

  app.use(handleError);

  return app;
}
