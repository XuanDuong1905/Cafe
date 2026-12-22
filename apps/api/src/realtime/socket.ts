import type {
  ClientToServerEvents,
  ServerToClientEvents,
  StaffRole,
} from '@cafe/contracts';
import type { Server as HttpServer } from 'node:http';
import { Server } from 'socket.io';

import type { ServiceEventPublisher } from '../modules/service/events.js';
import type { PendingRequestStore } from '../modules/service/pending-store.js';
import type { ServiceRepository } from '../modules/service/repository.js';
import type { AuthService } from '../modules/auth/service.js';
import { ServiceError } from '../modules/service/errors.js';

export const SOCKET_ROOMS = {
  pos: () => 'room:pos',
  kds: () => 'room:kds',
  session: (sessionId: string) => `room:session:${sessionId}`,
  pending: (requestId: string) => `room:pending:${requestId}`,
} as const;

const VALID_STAFF_ROLES = new Set<StaffRole>(['MANAGER', 'SERVER', 'BARISTA']);

export interface SocketGatewayOptions {
  httpServer: HttpServer;
  repository: ServiceRepository;
  pendingStore: PendingRequestStore;
  auth?: AuthService;
}

export interface SocketGateway {
  io: Server<ClientToServerEvents, ServerToClientEvents>;
  publisher: ServiceEventPublisher;
}

export function createSocketGateway(
  options: SocketGatewayOptions,
): SocketGateway {
  const io = new Server<ClientToServerEvents, ServerToClientEvents>(
    options.httpServer,
    { cors: { origin: process.env.WEB_ORIGIN || 'http://localhost:5173' } },
  );

  io.use((socket, next) => {
    const token = socket.handshake.auth?.token;
    if (!token) {
      next();
      return;
    }
    if (typeof token !== 'string' || !options.auth) {
      next(new Error('UNAUTHORIZED'));
      return;
    }
    void options.auth.authenticate(token).then(
      (staff) => {
        socket.data.staff = staff;
        next();
      },
      (error: unknown) =>
        next(
          new Error(
            error instanceof ServiceError && error.statusCode === 401
              ? 'UNAUTHORIZED'
              : 'AUTH_UNAVAILABLE',
          ),
        ),
    );
  });

  io.on('connection', (socket) => {
    const staffToken = socket.handshake.auth?.token;
    if (socket.data.staff && options.auth && typeof staffToken === 'string') {
      const expiryCheck = setInterval(() => {
        void options.auth!.authenticate(staffToken).catch((error: unknown) => {
          if (error instanceof ServiceError && error.statusCode === 401)
            socket.disconnect(true);
          else socket.conn.close(); // A transport close lets the client retry after an outage.
        });
      }, 15_000);
      expiryCheck.unref();
      socket.on('disconnect', () => clearInterval(expiryCheck));
    }
    socket.emit('health:ready', { status: 'ok' });

    socket.on('room:join', async (payload, ack) => {
      const reply = (res: Parameters<NonNullable<typeof ack>>[0]) => {
        if (typeof ack === 'function') {
          ack(res);
        }
      };

      try {
        const authRole =
          typeof socket.handshake.auth?.role === 'string'
            ? socket.handshake.auth.role.toUpperCase()
            : undefined;
        const staffRole =
          socket.handshake.auth?.token && options.auth
            ? (await options.auth.authenticate(socket.handshake.auth.token))
                .role
            : process.env.NODE_ENV !== 'production' &&
                process.env.ALLOW_DEV_STAFF_HEADERS === 'true' &&
                authRole &&
                VALID_STAFF_ROLES.has(authRole as StaffRole)
              ? (authRole as StaffRole)
              : undefined;

        if (payload.room === 'pos') {
          if (staffRole !== 'SERVER' && staffRole !== 'MANAGER') {
            reply({
              ok: false,
              error: {
                code: 'FORBIDDEN',
                message:
                  'Chỉ nhân viên phục vụ (SERVER) hoặc quản lý (MANAGER) mới được tham gia kênh POS.',
              },
            });
            return;
          }
          const room = SOCKET_ROOMS.pos();
          await socket.join(room);
          reply({ ok: true, room });
          return;
        }

        if (payload.room === 'kds') {
          if (staffRole !== 'BARISTA' && staffRole !== 'MANAGER') {
            reply({
              ok: false,
              error: {
                code: 'FORBIDDEN',
                message:
                  'Chỉ nhân viên pha chế (BARISTA) hoặc quản lý (MANAGER) mới được tham gia kênh KDS.',
              },
            });
            return;
          }
          const room = SOCKET_ROOMS.kds();
          await socket.join(room);
          reply({ ok: true, room });
          return;
        }

        if (payload.room === 'session') {
          if (!payload.sessionId || !payload.sessionToken) {
            reply({
              ok: false,
              error: {
                code: 'SESSION_ACCESS_DENIED',
                message: 'Cần mã lượt và mã phiên hợp lệ để nhận cập nhật đơn.',
              },
            });
            return;
          }

          const access = await options.repository.findSessionAccessByToken(
            payload.sessionToken,
          );
          if (!access || access.sessionId !== payload.sessionId) {
            reply({
              ok: false,
              error: {
                code: 'SESSION_ACCESS_DENIED',
                message:
                  'Mã phiên không hợp lệ hoặc không thuộc lượt phục vụ này.',
              },
            });
            return;
          }

          const session = await options.repository.findSessionById(
            payload.sessionId,
          );
          if (!session || session.status !== 'OPEN') {
            reply({
              ok: false,
              error: {
                code: 'SESSION_CLOSED',
                message: 'Lượt phục vụ đã kết thúc.',
              },
            });
            return;
          }

          const room = SOCKET_ROOMS.session(payload.sessionId);
          await socket.join(room);
          reply({ ok: true, room });
          return;
        }

        if (payload.room === 'pending') {
          if (!payload.pendingRequestId || !payload.pendingToken) {
            reply({
              ok: false,
              error: {
                code: 'SESSION_ACCESS_DENIED',
                message: 'Cần mã yêu cầu chờ duyệt và mã sở hữu hợp lệ.',
              },
            });
            return;
          }

          const stored = await options.pendingStore.getPendingRequest(
            payload.pendingRequestId,
          );
          if (!stored || stored.pendingToken !== payload.pendingToken) {
            reply({
              ok: false,
              error: {
                code: 'REQUEST_EXPIRED',
                message: 'Yêu cầu chờ duyệt không tồn tại hoặc đã hết hạn.',
              },
            });
            return;
          }

          const room = SOCKET_ROOMS.pending(payload.pendingRequestId);
          await socket.join(room);
          reply({ ok: true, room });
          return;
        }

        reply({
          ok: false,
          error: {
            code: 'VALIDATION_ERROR',
            message: 'Tên kênh realtime không hợp lệ.',
          },
        });
      } catch (error) {
        if (error instanceof ServiceError) {
          reply({
            ok: false,
            error: error.toApiError(),
          });
          return;
        }
        reply({
          ok: false,
          error: {
            code: 'INTERNAL_ERROR',
            message: 'Không thể tham gia kênh realtime.',
          },
        });
      }
    });
  });

  const publisher: ServiceEventPublisher = {
    emitOrderPending: (request) => {
      // Strictly POS only — NEVER KDS before approval & PostgreSQL commit (TC-02, TC-19).
      io.to(SOCKET_ROOMS.pos()).emit('order:pending', { request });
    },

    emitPendingCancelled: (request) => {
      const pendingRoom = SOCKET_ROOMS.pending(request.id);
      io.to([SOCKET_ROOMS.pos(), pendingRoom]).emit('order:pending', {
        request,
      });
      io.in(pendingRoom).socketsLeave(pendingRoom);
    },

    emitOrderConfirmed: ({ session, order, pendingRequestId }) => {
      const targets = [
        SOCKET_ROOMS.kds(),
        SOCKET_ROOMS.pos(),
        SOCKET_ROOMS.session(session.id),
      ];
      if (pendingRequestId) {
        targets.push(SOCKET_ROOMS.pending(pendingRequestId));
      }
      io.to(targets).emit('order:confirmed', { session, order });
    },

    emitOrderUpdated: ({ order, reason, notifyKds }) => {
      const targets = [
        SOCKET_ROOMS.pos(),
        SOCKET_ROOMS.session(order.sessionId),
      ];
      if (notifyKds) {
        targets.push(SOCKET_ROOMS.kds());
      }
      io.to(targets).emit('order:updated', { order, reason });
    },

    emitItemUpdated: ({ orderId, sessionId, tableId, item, notifyKds }) => {
      const targets = [SOCKET_ROOMS.pos(), SOCKET_ROOMS.session(sessionId)];
      if (notifyKds) {
        targets.push(SOCKET_ROOMS.kds());
      }
      io.to(targets).emit('item:updated', {
        orderId,
        sessionId,
        tableId,
        item,
      });
    },

    emitSessionClosed: ({ session, table }) => {
      io.to([
        SOCKET_ROOMS.pos(),
        SOCKET_ROOMS.kds(),
        SOCKET_ROOMS.session(session.id),
      ]).emit('session:closed', { session, table });
      io.in(SOCKET_ROOMS.session(session.id)).socketsLeave(
        SOCKET_ROOMS.session(session.id),
      );
    },
  };

  return { io, publisher };
}
