import type {
  CreateStaffAccountBody,
  LoginRequest,
  StaffAccountResponse,
  StaffAccountsResponse,
  UpdateStaffAccountBody,
} from '@cafe/contracts';
import { Router, type NextFunction, type Request, type Response } from 'express';

import {
  attachServiceContext,
  requireStaffRole,
  type ServiceRequest,
} from '../service/auth.js';

import { AuthError } from './errors.js';
import { createLoginRateLimiter, type LoginRateLimiterOptions } from './middleware.js';
import type { AuthService } from './service.js';

function asyncHandler(
  handler: (req: ServiceRequest, res: Response) => Promise<void>,
): (req: Request, res: Response, next: NextFunction) => void {
  return (req, res, next) => {
    handler(req as ServiceRequest, res).catch((error: unknown) => {
      if (error instanceof AuthError) {
        res.status(error.statusCode).json(error.toApiError());
        return;
      }
      next(error);
    });
  };
}

export interface CreateAuthRouterOptions {
  loginRateLimit?: LoginRateLimiterOptions;
}

export function createAuthRouter(
  authService: AuthService,
  options: CreateAuthRouterOptions = {},
): Router {
  const router = Router();
  router.use(attachServiceContext());
  const loginLimiter = createLoginRateLimiter(options.loginRateLimit);

  // CN-10: Staff login (with per-IP rate limiting per NFR-SEC-03)
  router.post(
    '/auth/login',
    loginLimiter,
    asyncHandler(async (req, res) => {
      const result = await authService.login(req.body as LoginRequest);
      res.json(result);
    }),
  );

  // CN-10: Staff logout (revoke StaffSession)
  router.post(
    '/auth/logout',
    requireStaffRole('MANAGER', 'SERVER', 'BARISTA'),
    asyncHandler(async (req, res) => {
      const result = await authService.logout(req.staffUser!);
      res.json(result);
    }),
  );

  // CN-10: Current authenticated staff profile
  router.get(
    '/auth/me',
    requireStaffRole('MANAGER', 'SERVER', 'BARISTA'),
    asyncHandler(async (req, res) => {
      const result = await authService.getMe(req.staffUser!);
      res.json(result);
    }),
  );

  // CN-13: Admin staff account management (MANAGER only)
  router.get(
    '/admin/accounts',
    requireStaffRole('MANAGER'),
    asyncHandler(async (_req, res) => {
      const items = await authService.listAccounts();
      res.json({ items } satisfies StaffAccountsResponse);
    }),
  );

  router.post(
    '/admin/accounts',
    requireStaffRole('MANAGER'),
    asyncHandler(async (req, res) => {
      const account = await authService.createAccount(req.body as CreateStaffAccountBody);
      res.status(201).json({ account } satisfies StaffAccountResponse);
    }),
  );

  router.patch(
    '/admin/accounts/:accountId',
    requireStaffRole('MANAGER'),
    asyncHandler(async (req, res) => {
      const result = await authService.updateAccount(
        String(req.params.accountId ?? ''),
        req.body as UpdateStaffAccountBody,
        req.staffUser!,
      );
      res.json(result satisfies StaffAccountResponse);
    }),
  );

  return router;
}
