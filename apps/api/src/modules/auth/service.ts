import { createHash } from 'node:crypto';

import type {
  AuthMeResponse,
  CreateStaffAccountBody,
  LoginRequest,
  LoginResponse,
  LogoutResponse,
  StaffAccountDto,
  StaffRole,
  UpdateStaffAccountBody,
} from '@cafe/contracts';

import type { AuthenticatedStaff } from '../service/auth.js';

import { AuthError } from './errors.js';
import {
  createStaffJwt,
  DEFAULT_JWT_TTL_SECONDS,
  resolveJwtSecret,
  verifyStaffJwt,
} from './jwt.js';
import { hashPassword, verifyPassword } from './password.js';
import type {
  AuthRepository,
  StaffAccountRecord,
  StaffSessionRecord,
  UpdateStaffAccountRecordInput,
} from './repository.js';

const VALID_ROLES = new Set<StaffRole>(['MANAGER', 'SERVER', 'BARISTA']);
const USERNAME_PATTERN = /^[a-z0-9._-]{3,40}$/;

function sha256Hex(value: string): string {
  return createHash('sha256').update(value).digest('hex');
}

export function toStaffAccountDto(record: StaffAccountRecord): StaffAccountDto {
  return {
    id: record.id,
    username: record.username,
    fullName: record.fullName,
    role: record.role,
    isActive: record.isActive,
    createdAt: record.createdAt.toISOString(),
    updatedAt: record.updatedAt.toISOString(),
  };
}

export interface AuthServiceOptions {
  repository: AuthRepository;
  jwtSecret?: string;
  sessionTtlSeconds?: number;
  now?: () => number;
}

export interface VerifiedStaffSession {
  staff: AuthenticatedStaff;
  user: StaffAccountDto;
  session: StaffSessionRecord;
}

export class AuthService {
  private readonly repository: AuthRepository;
  private readonly jwtSecret: string;
  private readonly sessionTtlSeconds: number;
  private readonly now: () => number;

  constructor(options: AuthServiceOptions) {
    this.repository = options.repository;
    this.jwtSecret = options.jwtSecret ?? resolveJwtSecret();
    this.sessionTtlSeconds =
      options.sessionTtlSeconds ??
      Number(process.env.JWT_EXPIRES_IN_SECONDS ?? DEFAULT_JWT_TTL_SECONDS);
    this.now = options.now ?? (() => Date.now());
  }

  public async login(body: LoginRequest): Promise<LoginResponse> {
    const username = typeof body?.username === 'string' ? body.username.trim().toLowerCase() : '';
    const password = typeof body?.password === 'string' ? body.password : '';

    if (!username || !password) {
      throw new AuthError(400, 'VALIDATION_ERROR', 'Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu.');
    }

    const account = await this.repository.findAccountByUsername(username);
    if (!account || !verifyPassword(password, account.passwordHash)) {
      throw new AuthError(401, 'INVALID_CREDENTIALS', 'Tên đăng nhập hoặc mật khẩu không đúng.');
    }

    if (!account.isActive) {
      throw new AuthError(
        403,
        'ACCOUNT_DISABLED',
        'Tài khoản đã bị khóa. Vui lòng liên hệ quản lý để được hỗ trợ.',
      );
    }

    const nowMs = this.now();
    const expiresAt = new Date(nowMs + this.sessionTtlSeconds * 1000);
    const session = await this.repository.createSession({
      staffId: account.id,
      expiresAt,
    });

    const signed = createStaffJwt(
      {
        staffId: account.id,
        role: account.role,
        sessionId: session.id,
        ttlSeconds: this.sessionTtlSeconds,
        nowMs,
      },
      this.jwtSecret,
    );

    await this.repository.updateSessionTokenHash(session.id, sha256Hex(signed.token));

    return {
      accessToken: signed.token,
      tokenType: 'Bearer',
      expiresAt: signed.expiresAt.toISOString(),
      sessionId: session.id,
      user: toStaffAccountDto(account),
    };
  }

  public async verifyAccessToken(token: string): Promise<VerifiedStaffSession> {
    const nowMs = this.now();
    const payload = verifyStaffJwt(token, this.jwtSecret, nowMs);

    const session = await this.repository.findSessionById(payload.sid);
    if (!session || session.staffId !== payload.sub) {
      throw new AuthError(401, 'UNAUTHORIZED', 'Phiên đăng nhập không tồn tại hoặc không hợp lệ.');
    }

    if (session.revokedAt !== null) {
      throw new AuthError(
        401,
        'SESSION_REVOKED',
        'Phiên đăng nhập đã bị thu hồi. Vui lòng đăng nhập lại.',
      );
    }

    if (session.expiresAt.getTime() <= nowMs) {
      throw new AuthError(
        401,
        'SESSION_EXPIRED',
        'Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.',
      );
    }

    const account = await this.repository.findAccountById(payload.sub);
    if (!account) {
      throw new AuthError(401, 'UNAUTHORIZED', 'Tài khoản nhân viên không tồn tại.');
    }

    if (!account.isActive) {
      throw new AuthError(
        403,
        'ACCOUNT_DISABLED',
        'Tài khoản đã bị khóa và không thể tiếp tục thao tác.',
      );
    }

    return {
      staff: {
        id: account.id,
        role: account.role,
        sessionId: session.id,
      },
      user: toStaffAccountDto(account),
      session,
    };
  }

  public async logout(staff: AuthenticatedStaff): Promise<LogoutResponse> {
    if (!staff.sessionId) {
      throw new AuthError(400, 'VALIDATION_ERROR', 'Không xác định được phiên đăng nhập để đăng xuất.');
    }

    const revokedAt = new Date(this.now());
    const revoked = await this.repository.revokeSession(staff.sessionId, revokedAt);
    if (!revoked) {
      throw new AuthError(401, 'UNAUTHORIZED', 'Phiên đăng nhập không tồn tại.');
    }

    return {
      ok: true,
      sessionId: revoked.id,
      revokedAt: (revoked.revokedAt ?? revokedAt).toISOString(),
    };
  }

  public async getMe(staff: AuthenticatedStaff): Promise<AuthMeResponse> {
    const account = await this.repository.findAccountById(staff.id);
    if (!account) {
      throw new AuthError(401, 'UNAUTHORIZED', 'Tài khoản nhân viên không tồn tại.');
    }
    if (!account.isActive) {
      throw new AuthError(403, 'ACCOUNT_DISABLED', 'Tài khoản đã bị khóa.');
    }

    let expiresAt = new Date(this.now() + this.sessionTtlSeconds * 1000).toISOString();
    if (staff.sessionId) {
      const session = await this.repository.findSessionById(staff.sessionId);
      if (!session || session.revokedAt !== null) {
        throw new AuthError(401, 'SESSION_REVOKED', 'Phiên đăng nhập đã bị thu hồi.');
      }
      if (session.expiresAt.getTime() <= this.now()) {
        throw new AuthError(401, 'SESSION_EXPIRED', 'Phiên đăng nhập đã hết hạn.');
      }
      expiresAt = session.expiresAt.toISOString();
    }

    return {
      user: toStaffAccountDto(account),
      sessionId: staff.sessionId ?? '',
      expiresAt,
    };
  }

  public async listAccounts(): Promise<StaffAccountDto[]> {
    const records = await this.repository.listAccounts();
    return records.map(toStaffAccountDto);
  }

  public async createAccount(body: CreateStaffAccountBody): Promise<StaffAccountDto> {
    const username = typeof body?.username === 'string' ? body.username.trim().toLowerCase() : '';
    const fullName = typeof body?.fullName === 'string' ? body.fullName.trim() : '';
    const password = typeof body?.password === 'string' ? body.password : '';
    const role = body?.role;

    if (!USERNAME_PATTERN.test(username)) {
      throw new AuthError(
        400,
        'VALIDATION_ERROR',
        'Tên đăng nhập dài 3–40 ký tự, chỉ gồm chữ thường, số và dấu chấm/gạch dưới/gạch ngang.',
      );
    }

    if (!fullName || fullName.length > 100) {
      throw new AuthError(400, 'VALIDATION_ERROR', 'Họ tên không được để trống (tối đa 100 ký tự).');
    }

    if (password.length < 6) {
      throw new AuthError(400, 'VALIDATION_ERROR', 'Mật khẩu phải có ít nhất 6 ký tự.');
    }

    if (!VALID_ROLES.has(role)) {
      throw new AuthError(400, 'VALIDATION_ERROR', 'Vai trò nhân viên không hợp lệ.');
    }

    const existing = await this.repository.findAccountByUsername(username);
    if (existing) {
      throw new AuthError(409, 'USERNAME_TAKEN', `Tên đăng nhập "${username}" đã tồn tại.`);
    }

    const created = await this.repository.createAccount({
      username,
      fullName,
      role,
      passwordHash: hashPassword(password),
    });

    return toStaffAccountDto(created);
  }

  public async updateAccount(
    accountId: string,
    body: UpdateStaffAccountBody,
    actor: AuthenticatedStaff,
  ): Promise<{ account: StaffAccountDto; revokedSessionsCount: number }> {
    const existing = await this.repository.findAccountById(accountId);
    if (!existing) {
      throw new AuthError(404, 'NOT_FOUND', 'Không tìm thấy tài khoản nhân viên.');
    }

    const patch: UpdateStaffAccountRecordInput = {};

    if (body.fullName !== undefined) {
      const trimmed = typeof body.fullName === 'string' ? body.fullName.trim() : '';
      if (!trimmed || trimmed.length > 100) {
        throw new AuthError(400, 'VALIDATION_ERROR', 'Họ tên không hợp lệ.');
      }
      patch.fullName = trimmed;
    }

    if (body.role !== undefined) {
      if (!VALID_ROLES.has(body.role)) {
        throw new AuthError(400, 'VALIDATION_ERROR', 'Vai trò nhân viên không hợp lệ.');
      }
      if (accountId === actor.id && body.role !== 'MANAGER') {
        throw new AuthError(
          400,
          'CANNOT_DEMOTE_SELF',
          'Không thể tự hạ vai trò quản lý của chính tài khoản đang đăng nhập.',
        );
      }
      patch.role = body.role;
    }

    if (body.isActive !== undefined) {
      if (typeof body.isActive !== 'boolean') {
        throw new AuthError(400, 'VALIDATION_ERROR', 'Trạng thái kích hoạt không hợp lệ.');
      }
      if (accountId === actor.id && body.isActive === false) {
        throw new AuthError(
          400,
          'CANNOT_LOCK_SELF',
          'Không thể tự khóa tài khoản đang đăng nhập.',
        );
      }
      patch.isActive = body.isActive;
    }

    if (body.password !== undefined && body.password !== '') {
      if (typeof body.password !== 'string' || body.password.length < 6) {
        throw new AuthError(400, 'VALIDATION_ERROR', 'Mật khẩu mới phải có ít nhất 6 ký tự.');
      }
      patch.passwordHash = hashPassword(body.password);
    }

    const updated = await this.repository.updateAccount(accountId, patch);
    if (!updated) {
      throw new AuthError(404, 'NOT_FOUND', 'Không tìm thấy tài khoản nhân viên.');
    }

    let revokedSessionsCount = 0;
    const isLocking = patch.isActive === false;
    const roleChangedForOther = patch.role !== undefined && patch.role !== existing.role && accountId !== actor.id;
    const passwordChangedForOther = patch.passwordHash !== undefined && accountId !== actor.id;

    if (isLocking || roleChangedForOther || passwordChangedForOther) {
      revokedSessionsCount = await this.repository.revokeAllActiveSessionsForStaff(
        accountId,
        new Date(this.now()),
      );
    }

    return {
      account: toStaffAccountDto(updated),
      revokedSessionsCount,
    };
  }
}
