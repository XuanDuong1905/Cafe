import type { StaffRole } from './index.js';

export type AuthErrorCode =
  | 'INVALID_CREDENTIALS'
  | 'ACCOUNT_DISABLED'
  | 'SESSION_REVOKED'
  | 'SESSION_EXPIRED'
  | 'USERNAME_TAKEN'
  | 'CANNOT_LOCK_SELF'
  | 'CANNOT_DEMOTE_SELF'
  | 'RATE_LIMITED'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'VALIDATION_ERROR'
  | 'NOT_FOUND';

export interface StaffAccountDto {
  id: string;
  username: string;
  fullName: string;
  role: StaffRole;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface LoginRequest {
  username: string;
  password: string;
}

export interface LoginResponse {
  accessToken: string;
  tokenType: 'Bearer';
  expiresAt: string;
  sessionId: string;
  user: StaffAccountDto;
}

export interface AuthMeResponse {
  user: StaffAccountDto;
  sessionId: string;
  expiresAt: string;
}

export interface LogoutResponse {
  ok: true;
  sessionId: string;
  revokedAt: string;
}

export interface CreateStaffAccountBody {
  username: string;
  password: string;
  fullName: string;
  role: StaffRole;
}

export interface UpdateStaffAccountBody {
  fullName?: string;
  role?: StaffRole;
  isActive?: boolean;
  password?: string;
}

export interface StaffAccountsResponse {
  items: StaffAccountDto[];
}

export interface StaffAccountResponse {
  account: StaffAccountDto;
  revokedSessionsCount?: number;
}
