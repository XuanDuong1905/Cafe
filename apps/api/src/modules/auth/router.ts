import { Router } from 'express';
import { z } from 'zod';
import { MemoryRateLimiter } from '../../lib/rate-limit.js';
import { requireStaffRole, type ServiceRequest } from '../service/auth.js';
import type { AuthService } from './service.js';
export function createAuthRouter(
  auth: AuthService,
  revoke: (staffId: string, sessionId?: string) => void,
) {
  const router = Router();
  // Proxy/NAT peers may share one IP; enforce a stricter per-account cap plus an aggregate per-IP ceiling.
  const limiter = new MemoryRateLimiter(10_000);
  router.post('/auth/login', async (req, res) => {
    const ip = req.ip || 'unknown';
    if (!limiter.consume(`ip:${ip}`, 40, 60_000)) {
      res.status(429).json({
        code: 'RATE_LIMITED',
        message: 'Quá nhiều lượt đăng nhập từ địa chỉ này. Vui lòng thử lại sau một phút.',
      });
      return;
    }
    const body = z
      .object({
        username: z.string().trim().min(1).max(100),
        password: z.string().min(1).max(200),
        keepSignedIn: z.boolean().optional(),
      })
      .parse(req.body);
    const key = `acct:${ip}:${body.username}`;
    if (!limiter.consume(key, 10, 60_000)) {
      res.status(429).json({
        code: 'RATE_LIMITED',
        message: 'Vui lòng thử lại sau một phút.',
      });
      return;
    }
    const result = await auth.login(
      body.username,
      body.password,
      body.keepSignedIn,
    );
    limiter.reset(key);
    res.json(result);
  });
  router.get(
    '/auth/me',
    requireStaffRole('MANAGER', 'SERVER', 'BARISTA'),
    async (req, res) => {
      const user = await auth.me((req as ServiceRequest).staffUser!.id);
      res.json({ ...user, user });
    },
  );
  router.post(
    '/auth/logout',
    requireStaffRole('MANAGER', 'SERVER', 'BARISTA'),
    async (req, res) => {
      const staff = (req as ServiceRequest).staffUser!;
      await auth.logout(staff.sessionId!);
      revoke(staff.id, staff.sessionId);
      res.sendStatus(204);
    },
  );
  return router;
}
