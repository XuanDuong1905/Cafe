import { createHmac, timingSafeEqual } from 'node:crypto';

import type { StaffRole } from '@cafe/contracts';

import { AuthError } from './errors.js';

export const DEFAULT_JWT_SECRET = 'g18-cafe-dev-jwt-secret-change-in-production';
export const DEFAULT_JWT_TTL_SECONDS = 60 * 60 * 12; // 12 hours

const VALID_ROLES = new Set<StaffRole>(['MANAGER', 'SERVER', 'BARISTA']);

export interface StaffJwtPayload {
  sub: string;
  role: StaffRole;
  sid: string;
  iat: number;
  exp: number;
}

function encodeBase64Url(input: string): string {
  return Buffer.from(input, 'utf8').toString('base64url');
}

function decodeBase64Url(input: string): string {
  return Buffer.from(input, 'base64url').toString('utf8');
}

function signHmacSha256(data: string, secret: string): string {
  return createHmac('sha256', secret).update(data).digest('base64url');
}

export function resolveJwtSecret(): string {
  const envSecret = process.env.JWT_SECRET?.trim();
  if (envSecret && envSecret.length >= 16) {
    return envSecret;
  }
  if (process.env.NODE_ENV === 'production') {
    throw new Error('JWT_SECRET (>= 16 chars) is required in production.');
  }
  return DEFAULT_JWT_SECRET;
}

export function createStaffJwt(
  input: {
    staffId: string;
    role: StaffRole;
    sessionId: string;
    ttlSeconds?: number;
    nowMs?: number;
  },
  secret: string = resolveJwtSecret(),
): { token: string; expiresAt: Date; payload: StaffJwtPayload } {
  const nowSeconds = Math.floor((input.nowMs ?? Date.now()) / 1000);
  const ttl = input.ttlSeconds ?? DEFAULT_JWT_TTL_SECONDS;
  const payload: StaffJwtPayload = {
    sub: input.staffId,
    role: input.role,
    sid: input.sessionId,
    iat: nowSeconds,
    exp: nowSeconds + ttl,
  };

  const headerPart = encodeBase64Url(JSON.stringify({ alg: 'HS256', typ: 'JWT' }));
  const payloadPart = encodeBase64Url(JSON.stringify(payload));
  const signingInput = `${headerPart}.${payloadPart}`;
  const signaturePart = signHmacSha256(signingInput, secret);

  return {
    token: `${signingInput}.${signaturePart}`,
    expiresAt: new Date(payload.exp * 1000),
    payload,
  };
}

export function verifyStaffJwt(
  token: string,
  secret: string = resolveJwtSecret(),
  nowMs: number = Date.now(),
): StaffJwtPayload {
  const segments = token.split('.');
  if (segments.length !== 3) {
    throw new AuthError(401, 'UNAUTHORIZED', 'Token xác thực không hợp lệ.');
  }

  const [headerPart, payloadPart, signaturePart] = segments;
  if (!headerPart || !payloadPart || !signaturePart) {
    throw new AuthError(401, 'UNAUTHORIZED', 'Token xác thực không hợp lệ.');
  }

  const expectedSignature = signHmacSha256(`${headerPart}.${payloadPart}`, secret);
  const actualBuf = Buffer.from(signaturePart, 'utf8');
  const expectedBuf = Buffer.from(expectedSignature, 'utf8');
  if (actualBuf.length !== expectedBuf.length || !timingSafeEqual(actualBuf, expectedBuf)) {
    throw new AuthError(401, 'UNAUTHORIZED', 'Chữ ký token không hợp lệ.');
  }

  let header: { alg?: unknown; typ?: unknown };
  let payload: Partial<StaffJwtPayload>;
  try {
    header = JSON.parse(decodeBase64Url(headerPart)) as { alg?: unknown; typ?: unknown };
    payload = JSON.parse(decodeBase64Url(payloadPart)) as Partial<StaffJwtPayload>;
  } catch {
    throw new AuthError(401, 'UNAUTHORIZED', 'Nội dung token không thể giải mã.');
  }

  if (header.alg !== 'HS256') {
    throw new AuthError(401, 'UNAUTHORIZED', 'Thuật toán ký token không được hỗ trợ.');
  }

  if (
    typeof payload.sub !== 'string' ||
    typeof payload.sid !== 'string' ||
    typeof payload.role !== 'string' ||
    !VALID_ROLES.has(payload.role as StaffRole) ||
    typeof payload.iat !== 'number' ||
    typeof payload.exp !== 'number'
  ) {
    throw new AuthError(401, 'UNAUTHORIZED', 'Thông tin phiên trong token không hợp lệ.');
  }

  const nowSeconds = Math.floor(nowMs / 1000);
  if (payload.exp <= nowSeconds) {
    throw new AuthError(401, 'SESSION_EXPIRED', 'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.');
  }

  return payload as StaffJwtPayload;
}
