import type { StaffRole } from '@cafe/contracts';
import type { NextFunction, Request, Response } from 'express';

import { ServiceError } from './errors.js';

export interface AuthenticatedStaff {
  id: string;
  role: StaffRole;
  sessionId?: string;
  fullName?: string;
}

export type StaffUserContext = AuthenticatedStaff;

export interface ServiceRequest extends Request {
  staffUser?: AuthenticatedStaff;
  sessionToken?: string;
  pendingToken?: string;
  idempotencyKey?: string;
}

const VALID_STAFF_ROLES = new Set<StaffRole>(['MANAGER', 'SERVER', 'BARISTA']);

/**
 * Compatibility middleware for TV3's future JWT/session auth middleware.
 * - Preserves `req.staffUser` if already set by an upstream auth middleware.
 * - Extracts customer `x-session-token`, `x-pending-token`, and `idempotency-key`.
 * - In dev/demo mode (`ALLOW_DEV_STAFF_HEADERS !== 'false'`), reads `x-staff-id` and `x-staff-role`.
 */
export function attachServiceContext() {
  return (request: Request, _response: Response, next: NextFunction): void => {
    const req = request as ServiceRequest;
    req.sessionToken = request.header('x-session-token')?.trim() || undefined;
    req.pendingToken = request.header('x-pending-token')?.trim() || undefined;
    req.idempotencyKey =
      request.header('idempotency-key')?.trim() ||
      request.header('x-idempotency-key')?.trim() ||
      undefined;

    if (
      !req.staffUser &&
      process.env.NODE_ENV !== 'production' &&
      process.env.ALLOW_DEV_STAFF_HEADERS === 'true'
    ) {
      const rawRole = request.header('x-staff-role')?.trim().toUpperCase();
      const rawId = request.header('x-staff-id')?.trim();
      if (rawRole && VALID_STAFF_ROLES.has(rawRole as StaffRole)) {
        req.staffUser = {
          id: rawId || `dev-${rawRole.toLowerCase()}`,
          role: rawRole as StaffRole,
        };
      }
    }

    next();
  };
}

export function requireStaffRole(...allowedRoles: StaffRole[]) {
  return (request: Request, response: Response, next: NextFunction): void => {
    const staff = (request as ServiceRequest).staffUser;
    if (!staff) {
      const err = new ServiceError(
        401,
        'UNAUTHORIZED',
        'Yêu cầu đăng nhập nhân viên để thực hiện thao tác này.',
      );
      response.status(err.statusCode).json(err.toApiError());
      return;
    }

    if (staff.role !== 'MANAGER' && !allowedRoles.includes(staff.role)) {
      const err = new ServiceError(
        403,
        'FORBIDDEN',
        'Vai trò hiện tại không có quyền thực hiện thao tác này.',
        { requiredRoles: allowedRoles, actualRole: staff.role },
      );
      response.status(err.statusCode).json(err.toApiError());
      return;
    }

    next();
  };
}
