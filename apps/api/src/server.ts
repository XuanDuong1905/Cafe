import { createServer } from 'node:http';

import type { ServerToClientEvents } from '@cafe/contracts';
import { PrismaClient } from '@prisma/client';
import { Redis } from 'ioredis';
import { Server } from 'socket.io';

import { createApp } from './app.js';

const prisma = new PrismaClient();
const redisUrl = process.env.REDIS_URL;
const redis = redisUrl ? new Redis(redisUrl, { lazyConnect: true, maxRetriesPerRequest: 1 }) : null;

async function hasPendingRequestsForTable(tableId: bigint): Promise<boolean> {
  if (!redis) return false;
  try {
    if (redis.status === 'wait') {
      await redis.connect();
    }
    const count = await redis.scard(`pending_table:${tableId.toString()}`);
    return count > 0;
  } catch {
    return false;
  }
}

const app = createApp(prisma, { hasPendingRequestsForTable });

const server = createServer(app);
const io = new Server<Record<string, never>, ServerToClientEvents>(server);

io.on('connection', (socket) => {
  socket.emit('health:ready', { status: 'ok' });
});

const port = Number(process.env.API_PORT ?? 3001);
server.listen(port, '127.0.0.1', () => {
  console.log(`API: http://127.0.0.1:${port}/api/health`);
});
