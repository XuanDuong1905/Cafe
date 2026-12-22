import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';
import { PrismaClient } from '@prisma/client';
import express, { type ErrorRequestHandler } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { ZodError } from 'zod';
import { Redis } from 'ioredis';
import { AuthService } from './modules/auth/service.js';
import { createAuthRouter } from './modules/auth/router.js';
import { createCatalogRouter } from './modules/catalog/router.js';
import { CatalogService } from './modules/catalog/service.js';
import { PrismaServiceRepository } from './modules/service/prisma-repository.js';
import { InMemoryServiceRepository } from './modules/service/repository.js';
import {
  InMemoryPendingStore,
  RedisPendingStore,
  type PendingRequestStore,
} from './modules/service/pending-store.js';
import { createServiceRouter } from './modules/service/router.js';
import { attachServiceContext } from './modules/service/auth.js';
import { ServiceFlow } from './modules/service/service.js';
import { ServiceError } from './modules/service/errors.js';
import { PrismaBillingRepository } from './modules/billing/prisma-repository.js';
import { BillingService } from './modules/billing/service.js';
import { createBillingRouter } from './modules/billing/router.js';
import { PrismaReportsRepository } from './modules/reports/prisma-repository.js';
import { ReportsService } from './modules/reports/service.js';
import { createReportsRouter } from './modules/reports/router.js';
import { createSocketGateway } from './realtime/socket.js';

export function createApplication(
  options: {
    prisma?: PrismaClient;
    pendingStore?: PendingRequestStore;
    databaseEnabled?: boolean;
  } = {},
) {
  const prisma = options.prisma ?? new PrismaClient();
  const databaseEnabled =
    options.databaseEnabled ?? Boolean(process.env.DATABASE_URL);
  if (
    process.env.NODE_ENV === 'production' &&
    (!databaseEnabled || !process.env.REDIS_URL || !process.env.WEB_ORIGIN)
  )
    throw new Error(
      'Production requires DATABASE_URL, REDIS_URL, and WEB_ORIGIN',
    );
  const redis =
    !options.pendingStore && process.env.REDIS_URL
      ? new Redis(process.env.REDIS_URL, { maxRetriesPerRequest: 2 })
      : undefined;
  redis?.on('error', (error) => console.error('[redis]', error.message));
  const ttl = Number(process.env.PENDING_REQUEST_TTL_SECONDS || 900);
  if (!Number.isInteger(ttl) || ttl <= 0)
    throw new Error('PENDING_REQUEST_TTL_SECONDS must be a positive integer');
  const pendingStore =
    options.pendingStore ??
    (redis ? new RedisPendingStore(redis, ttl) : new InMemoryPendingStore(ttl));
  const repository = databaseEnabled
    ? new PrismaServiceRepository(prisma)
    : new InMemoryServiceRepository();
  const auth = new AuthService(prisma);
  const app = express();
  const server = createServer(app);
  const gateway = createSocketGateway({
    httpServer: server,
    repository,
    pendingStore,
    auth,
  });
  const revoke = (staffId: string, sessionId?: string) => {
    for (const socket of gateway.io.sockets.sockets.values())
      if (
        socket.data.staff?.id === staffId &&
        (!sessionId || socket.data.staff.sessionId === sessionId)
      )
        socket.disconnect(true);
  };
  const flow = new ServiceFlow({
    repository,
    pendingStore,
    publisher: gateway.publisher,
    pendingTtlSeconds: ttl,
  });
  app.disable('x-powered-by');
  app.use(
    helmet({
      contentSecurityPolicy: {
        directives: {
          defaultSrc: ["'self'"],
          scriptSrc: ["'self'"],
          styleSrc: [
            "'self'",
            "'unsafe-inline'",
            'https://fonts.googleapis.com',
          ],
          fontSrc: ["'self'", 'https://fonts.gstatic.com', 'data:'],
          imgSrc: ["'self'", 'data:', 'https:'],
          connectSrc: ["'self'", 'ws:', 'wss:'],
          objectSrc: ["'none'"],
          baseUri: ["'self'"],
          formAction: ["'self'"],
        },
      },
    }),
  );
  app.use(
    cors({
      origin: process.env.WEB_ORIGIN || 'http://localhost:5173',
      allowedHeaders: [
        'Content-Type',
        'Authorization',
        'x-session-token',
        'x-pending-token',
        'Idempotency-Key',
      ],
    }),
  );
  app.use(express.json({ limit: '100kb' }));
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      persistence: databaseEnabled ? 'postgresql' : 'memory',
    });
  });
  app.use('/api', auth.middleware(), attachServiceContext());
  app.use('/api', createAuthRouter(auth, revoke));
  app.use('/api', createCatalogRouter(prisma, revoke));
  const catalog = new CatalogService(prisma);
  app.use(
    '/api',
    createServiceRouter(
      flow,
      databaseEnabled
        ? (staff) => catalog.getShiftSummary(staff.id)
        : undefined,
    ),
  );
  app.use(
    '/api',
    createBillingRouter(
      new BillingService({
        repository: new PrismaBillingRepository(prisma),
        publisher: gateway.publisher,
        pendingStore,
      }),
    ),
  );
  app.use(
    '/api',
    createReportsRouter(
      new ReportsService(new PrismaReportsRepository(prisma)),
    ),
  );
  app.use('/api', (_req, res) => {
    res.status(404).json({ code: 'NOT_FOUND', message: 'Không tìm thấy API.' });
  });
  if (
    process.env.SERVE_WEB === 'true' ||
    process.env.NODE_ENV === 'production'
  ) {
    const webRoot = fileURLToPath(new URL('../../web/dist/', import.meta.url));
    app.use(express.static(webRoot));
    app.get('/{*path}', (_req, res) => {
      res.sendFile(`${webRoot}index.html`);
    });
  }
  const errors: ErrorRequestHandler = (error: unknown, _req, res, next) => {
    if (res.headersSent) {
      next(error);
      return;
    }
    if (error instanceof ServiceError) {
      res.status(error.statusCode).json(error.toApiError());
      return;
    }
    if (
      error instanceof ZodError ||
      (error instanceof SyntaxError && 'body' in error)
    ) {
      res.status(400).json({
        code: 'VALIDATION_ERROR',
        message: 'Dữ liệu gửi lên không hợp lệ.',
        details:
          error instanceof ZodError ? { issues: error.issues } : undefined,
      });
      return;
    }
    const code =
      typeof error === 'object' && error && 'code' in error
        ? error.code
        : undefined;
    if (code === 'P2002' || code === 'P2003' || code === 'P2034') {
      res.status(409).json({
        code: 'CONCURRENT_MODIFICATION',
        message: 'Dữ liệu trùng hoặc đang được sử dụng. Vui lòng tải lại.',
      });
      return;
    }
    if (code === 'P2025') {
      res
        .status(404)
        .json({ code: 'NOT_FOUND', message: 'Không tìm thấy dữ liệu.' });
      return;
    }
    console.error(
      '[api:500]',
      error instanceof Error ? error.stack || error.message : error,
    );
    res.status(500).json({
      code: 'INTERNAL_ERROR',
      message: 'Không thể xử lý yêu cầu lúc này.',
    });
  };
  app.use(errors);
  return {
    app,
    server,
    prisma,
    gateway,
    flow,
    auth,
    async close() {
      await new Promise<void>((resolve) => gateway.io.close(() => resolve()));
      if (redis) await redis.quit();
      await prisma.$disconnect();
    },
  };
}
