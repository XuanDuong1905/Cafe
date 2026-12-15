import type { NextFunction, Request, Response } from 'express';

import type { ServiceRequest } from '../service/auth.js';

import { AuthError } from './errors.js';
import type { AuthService } from './service.js';

export function extractBearerToken(authorizationHeader: string | undefined): string | null {
  if (!authorizationHeader) {
    return null;
  }
  const trimmed = authorizationHeader.trim();
  if (!trimmed) {
    return null;
  }
  const match = /^Bearer\s+(.+)$/i.exec(trimmed);
  if (!match?.[1]) {
    throw new AuthError(401, 'UNAUTHORIZED', 'Header Authorization phải có dạng "Bearer <token>".');
  }
  return match[1].trim();
}

/**
 * Verifies Bearer JWT + active StaffSession + active StaffAccount and attaches `req.staffUser`.
 * Requests without an Authorization header pass through so public endpoints and
 * dev-mode `x-staff-role` headers (when enabled) continue working cleanly.
 */
export function createAuthenticateStaffMiddleware(authService: AuthService) {
  return (request: Request, response: Response, next: NextFunction): void => {
    let token: string | null;
    try {
      token = extractBearerToken(request.header('authorization'));
    } catch (error: unknown) {
      if (error instanceof AuthError) {
        response.status(error.statusCode).json(error.toApiError());
        return;
      }
      next(error);
      return;
    }

    if (!token) {
      next();
      return;
    }

    void authService
      .verifyAccessToken(token)
      .then((verified) => {
        (request as ServiceRequest).staffUser = verified.staff;
        next();
      })
      .catch((error: unknown) => {
        if (error instanceof AuthError) {
          response.status(error.statusCode).json(error.toApiError());
          return;
        }
        next(error);
      });
  };
}

export interface LoginRateLimiterOptions {
  maxRequests?: number;
  windowMs?: number;
  now?: () => number;
}

/**
 * Per-IP fixed-window rate limiter for login attempts (NFR-SEC-03: max 60 req/min/IP).
 */
export function createLoginRateLimiter(options: LoginRateLimiterOptions = {}) {
  const maxRequests = options.maxRequests ?? 60;
  const windowMs = options.windowMs ?? 60_000;
  const now = options.now ?? (() => Date.now());
  const buckets = new Map<string, { count: number; resetAt: number }>();

  return (request: Request, response: Response, next: NextFunction): void => {
    const key = request.ip || request.socket.remoteAddress || 'unknown';
    const currentNow = now();
    const existing = buckets.get(key);

    if (!existing || currentNow >= existing.resetAt) {
      buckets.set(key, { count: 1, resetAt: currentNow + windowMs });
      next();
      return;
    }

    if (existing.count >= maxRequests) {
      const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - currentNow) / 1000));
      response.setHeader('Retry-After', String(retryAfterSeconds));
      const err = new AuthError(
        429,
        'RATE_LIMITED',
        'Bạn đã gửi quá nhiều yêu cầu đăng nhập. Vui lòng thử lại sau ít phút.',
        { retryAfterSeconds },
      );
      response.status(err.statusCode).json(err.toApiError());
      return;
    }

    existing.count += 1;
    next();
  };
}
