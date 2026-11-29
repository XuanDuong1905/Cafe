import { createServer } from 'node:http';

import type { ApiError, HealthResponse, ServerToClientEvents } from '@cafe/contracts';
import { PrismaClient } from '@prisma/client';
import express, { type ErrorRequestHandler } from 'express';
import { Server } from 'socket.io';

import { createCatalogRouter } from './modules/catalog/router.js';

const prisma = new PrismaClient();
const app = express();

app.disable('x-powered-by');
app.use(express.json());
app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok' } satisfies HealthResponse);
});
app.use('/api', createCatalogRouter(prisma));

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

  console.error(error instanceof Error ? error.name : 'API error');
  response.status(500).json({
    code: 'INTERNAL_ERROR',
    message: 'Không thể xử lý yêu cầu lúc này.',
  } satisfies ApiError);
};
app.use(handleError);

const server = createServer(app);
const io = new Server<Record<string, never>, ServerToClientEvents>(server);

io.on('connection', (socket) => {
  socket.emit('health:ready', { status: 'ok' });
});

const port = Number(process.env.API_PORT ?? 3001);
server.listen(port, '127.0.0.1', () => {
  console.log(`API: http://127.0.0.1:${port}/api/health`);
});
