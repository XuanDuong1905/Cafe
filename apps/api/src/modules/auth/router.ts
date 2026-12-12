import { Router } from 'express';
import { z } from 'zod';
import { requireStaffRole, type ServiceRequest } from '../service/auth.js';
import type { AuthService } from './service.js';
export function createAuthRouter(
  auth: AuthService,
  revoke: (staffId: string, sessionId?: string) => void,
) {
  const router = Router();
  // Proxy/NAT peers may share one IP; a failed account must not lock out other staff.
  const attempts = new Map<string, { count: number; until: number }>();
  router.post('/auth/login', async (req, res) => {
    const now = Date.now();
    for (const [key, value] of attempts)
      if (value.until <= now) attempts.delete(key);
    const ip = req.ip || 'unknown';
    const body = z
      .object({
        username: z.string().trim().min(1).max(100),
        password: z.string().min(1).max(200),
        keepSignedIn: z.boolean().optional(),
      })
      .parse(req.body);
    const key = JSON.stringify([ip, body.username]);
    const entry = attempts.get(key) ?? { count: 0, until: now + 60_000 };
    attempts.set(key, entry);
    if (++entry.count > 10) {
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
    attempts.delete(key);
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
