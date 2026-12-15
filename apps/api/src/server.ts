import { createServer } from 'node:http';

import type { ApiError, HealthResponse } from '@cafe/contracts';
import { PrismaClient } from '@prisma/client';
import express, { type ErrorRequestHandler } from 'express';
import { Redis } from 'ioredis';

import {
  AuthError,
  AuthService,
  createAuthenticateStaffMiddleware,
  createAuthRouter,
  hasAuthPrismaModels,
  InMemoryAuthRepository,
  PrismaAuthRepository,
} from './modules/auth/index.js';
import {
  CatalogError,
  CatalogService,
  createCatalogRouter,
  hasCatalogPrismaModels,
  InMemoryCatalogRepository,
  PrismaCatalogRepository,
} from './modules/catalog/index.js';
import { ServiceError } from './modules/service/errors.js';
import {
  DEFAULT_PENDING_TTL_SECONDS,
  InMemoryPendingStore,
  RedisPendingStore,
  type PendingRequestStore,
} from './modules/service/pending-store.js';
import { InMemoryServiceRepository } from './modules/service/repository.js';
import { createServiceRouter } from './modules/service/router.js';
import { ServiceFlow } from './modules/service/service.js';
import { createSocketGateway } from './realtime/socket.js';

function createPendingStore(): PendingRequestStore {
  const ttlSeconds = Number(process.env.PENDING_REQUEST_TTL_SECONDS ?? DEFAULT_PENDING_TTL_SECONDS);
  const redisUrl = process.env.REDIS_URL?.trim();

  if (!redisUrl) {
    console.warn('[service] REDIS_URL not set; using InMemoryPendingStore.');
    return new InMemoryPendingStore(ttlSeconds);
  }

  const redis = new Redis(redisUrl, {
    maxRetriesPerRequest: 2,
    enableReadyCheck: true,
    lazyConnect: false,
  });

  redis.on('error', (error) => {
    console.error('[redis] connection error:', error.message);
  });

  return new RedisPendingStore(redis, ttlSeconds);
}

const prisma = new PrismaClient();
const app = express();
const server = createServer(app);

const serviceRepository = new InMemoryServiceRepository({ prisma });
const hasDatabaseUrl = Boolean(process.env.DATABASE_URL?.trim());
const authRepository =
  hasDatabaseUrl && hasAuthPrismaModels(prisma)
    ? new PrismaAuthRepository(prisma)
    : new InMemoryAuthRepository();
const authService = new AuthService({ repository: authRepository });

const catalogRepository =
  hasDatabaseUrl && hasCatalogPrismaModels(prisma)
    ? new PrismaCatalogRepository(prisma)
    : new InMemoryCatalogRepository({
        hooks: {
          hasOpenSessionForTable: async (tableId) =>
            Boolean(await serviceRepository.findOpenSessionByTableId(tableId)),
          hasTransactionsForMenuItem: async (menuItemId) => {
            const openOrders = await serviceRepository.listOpenOrders();
            return openOrders.some((order) =>
              order.items.some((item) => item.menuItemId === menuItemId),
            );
          },
          onMenuItemChanged: (item) => {
            serviceRepository.upsertFallbackMenuItem({
              id: item.id,
              code: item.code,
              name: item.name,
              priceVnd: item.priceVnd,
              available: item.available,
            });
          },
        },
      });

// Sync initial in-memory catalog menu into serviceRepository so GET /api/menu and POST /api/orders match on startup.
if (catalogRepository instanceof InMemoryCatalogRepository) {
  void catalogRepository.listMenuItems({ includeDiscontinued: true }).then((items) => {
    for (const item of items) {
      serviceRepository.upsertFallbackMenuItem({
        id: item.id,
        code: item.code,
        name: item.name,
        priceVnd: item.priceVnd,
        available: item.available,
      });
    }
  });
}

const catalogService = new CatalogService(catalogRepository);
const pendingStore = createPendingStore();
const socketGateway = createSocketGateway({
  httpServer: server,
  repository: serviceRepository,
  pendingStore,
});
const serviceFlow = new ServiceFlow({
  repository: serviceRepository,
  pendingStore,
  publisher: socketGateway.publisher,
  pendingTtlSeconds: Number(
    process.env.PENDING_REQUEST_TTL_SECONDS ?? DEFAULT_PENDING_TTL_SECONDS,
  ),
});

app.disable('x-powered-by');
app.use(express.json());

app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok' } satisfies HealthResponse);
});

app.use('/api', createAuthenticateStaffMiddleware(authService));
app.use('/api', createAuthRouter(authService));
app.use('/api', createCatalogRouter(catalogService));
app.use('/api', createServiceRouter(serviceFlow));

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

  if (error instanceof ServiceError || error instanceof AuthError || error instanceof CatalogError) {
    response.status(error.statusCode).json(error.toApiError());
    return;
  }

  console.error(error instanceof Error ? error.name : 'API error');
  response.status(500).json({
    code: 'INTERNAL_ERROR',
    message: 'Không thể xử lý yêu cầu lúc này.',
  } satisfies ApiError);
};
app.use(handleError);

const port = Number(process.env.API_PORT ?? 3001);
server.listen(port, '127.0.0.1', () => {
  console.log(`API: http://127.0.0.1:${port}/api/health`);
});
