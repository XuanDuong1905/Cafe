import { randomUUID } from 'node:crypto';

import type { StaffRole } from '@cafe/contracts';

import { hashPassword } from './password.js';

export interface StaffAccountRecord {
  id: string;
  username: string;
  passwordHash: string;
  fullName: string;
  role: StaffRole;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface StaffSessionRecord {
  id: string;
  staffId: string;
  tokenHash: string | null;
  expiresAt: Date;
  revokedAt: Date | null;
  createdAt: Date;
}

export interface CreateStaffAccountRecordInput {
  username: string;
  passwordHash: string;
  fullName: string;
  role: StaffRole;
}

export interface UpdateStaffAccountRecordInput {
  fullName?: string;
  role?: StaffRole;
  isActive?: boolean;
  passwordHash?: string;
}

export interface CreateStaffSessionRecordInput {
  id?: string;
  staffId: string;
  tokenHash?: string | null;
  expiresAt: Date;
}

export interface AuthRepository {
  findAccountById(id: string): Promise<StaffAccountRecord | null>;
  findAccountByUsername(username: string): Promise<StaffAccountRecord | null>;
  listAccounts(): Promise<StaffAccountRecord[]>;
  createAccount(input: CreateStaffAccountRecordInput): Promise<StaffAccountRecord>;
  updateAccount(
    id: string,
    patch: UpdateStaffAccountRecordInput,
  ): Promise<StaffAccountRecord | null>;

  createSession(input: CreateStaffSessionRecordInput): Promise<StaffSessionRecord>;
  findSessionById(sessionId: string): Promise<StaffSessionRecord | null>;
  updateSessionTokenHash(sessionId: string, tokenHash: string): Promise<void>;
  revokeSession(sessionId: string, revokedAt: Date): Promise<StaffSessionRecord | null>;
  revokeAllActiveSessionsForStaff(staffId: string, revokedAt: Date): Promise<number>;
}

function cloneAccount(record: StaffAccountRecord): StaffAccountRecord {
  return {
    ...record,
    createdAt: new Date(record.createdAt),
    updatedAt: new Date(record.updatedAt),
  };
}

function cloneSession(record: StaffSessionRecord): StaffSessionRecord {
  return {
    ...record,
    expiresAt: new Date(record.expiresAt),
    revokedAt: record.revokedAt ? new Date(record.revokedAt) : null,
    createdAt: new Date(record.createdAt),
  };
}

function createDefaultSeedAccounts(now: Date): StaffAccountRecord[] {
  return [
    {
      id: 'staff-manager-1',
      username: 'manager',
      fullName: 'Quản lý quán G18',
      role: 'MANAGER',
      passwordHash: hashPassword('Manager@123', 'g18-manager-salt'),
      isActive: true,
      createdAt: new Date(now),
      updatedAt: new Date(now),
    },
    {
      id: 'staff-server-1',
      username: 'server',
      fullName: 'Nhân viên phục vụ G18',
      role: 'SERVER',
      passwordHash: hashPassword('Server@123', 'g18-server-salt'),
      isActive: true,
      createdAt: new Date(now),
      updatedAt: new Date(now),
    },
    {
      id: 'staff-barista-1',
      username: 'barista',
      fullName: 'Nhân viên pha chế G18',
      role: 'BARISTA',
      passwordHash: hashPassword('Barista@123', 'g18-barista-salt'),
      isActive: true,
      createdAt: new Date(now),
      updatedAt: new Date(now),
    },
  ];
}

export interface InMemoryAuthRepositoryOptions {
  initialAccounts?: StaffAccountRecord[];
  now?: () => number;
}

export class InMemoryAuthRepository implements AuthRepository {
  private readonly accounts = new Map<string, StaffAccountRecord>();
  private readonly sessions = new Map<string, StaffSessionRecord>();
  private readonly now: () => number;

  constructor(options: InMemoryAuthRepositoryOptions = {}) {
    this.now = options.now ?? (() => Date.now());
    const initial = options.initialAccounts ?? createDefaultSeedAccounts(new Date(this.now()));
    for (const account of initial) {
      this.accounts.set(account.id, cloneAccount(account));
    }
  }

  public async findAccountById(id: string): Promise<StaffAccountRecord | null> {
    const account = this.accounts.get(id);
    return account ? cloneAccount(account) : null;
  }

  public async findAccountByUsername(username: string): Promise<StaffAccountRecord | null> {
    const normalized = username.trim().toLowerCase();
    for (const account of this.accounts.values()) {
      if (account.username.toLowerCase() === normalized) {
        return cloneAccount(account);
      }
    }
    return null;
  }

  public async listAccounts(): Promise<StaffAccountRecord[]> {
    return Array.from(this.accounts.values())
      .sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime() || a.username.localeCompare(b.username))
      .map(cloneAccount);
  }

  public async createAccount(input: CreateStaffAccountRecordInput): Promise<StaffAccountRecord> {
    const now = new Date(this.now());
    const record: StaffAccountRecord = {
      id: `staff-${randomUUID()}`,
      username: input.username,
      passwordHash: input.passwordHash,
      fullName: input.fullName,
      role: input.role,
      isActive: true,
      createdAt: now,
      updatedAt: now,
    };
    this.accounts.set(record.id, record);
    return cloneAccount(record);
  }

  public async updateAccount(
    id: string,
    patch: UpdateStaffAccountRecordInput,
  ): Promise<StaffAccountRecord | null> {
    const existing = this.accounts.get(id);
    if (!existing) {
      return null;
    }

    const updated: StaffAccountRecord = {
      ...existing,
      fullName: patch.fullName ?? existing.fullName,
      role: patch.role ?? existing.role,
      isActive: patch.isActive ?? existing.isActive,
      passwordHash: patch.passwordHash ?? existing.passwordHash,
      updatedAt: new Date(this.now()),
    };
    this.accounts.set(id, updated);
    return cloneAccount(updated);
  }

  public async createSession(input: CreateStaffSessionRecordInput): Promise<StaffSessionRecord> {
    const record: StaffSessionRecord = {
      id: input.id ?? `stfsess-${randomUUID()}`,
      staffId: input.staffId,
      tokenHash: input.tokenHash ?? null,
      expiresAt: new Date(input.expiresAt),
      revokedAt: null,
      createdAt: new Date(this.now()),
    };
    this.sessions.set(record.id, record);
    return cloneSession(record);
  }

  public async findSessionById(sessionId: string): Promise<StaffSessionRecord | null> {
    const session = this.sessions.get(sessionId);
    return session ? cloneSession(session) : null;
  }

  public async updateSessionTokenHash(sessionId: string, tokenHash: string): Promise<void> {
    const session = this.sessions.get(sessionId);
    if (session) {
      session.tokenHash = tokenHash;
    }
  }

  public async revokeSession(sessionId: string, revokedAt: Date): Promise<StaffSessionRecord | null> {
    const session = this.sessions.get(sessionId);
    if (!session) {
      return null;
    }
    if (!session.revokedAt) {
      session.revokedAt = new Date(revokedAt);
    }
    return cloneSession(session);
  }

  public async revokeAllActiveSessionsForStaff(staffId: string, revokedAt: Date): Promise<number> {
    let count = 0;
    for (const session of this.sessions.values()) {
      if (session.staffId === staffId && !session.revokedAt && session.expiresAt.getTime() > revokedAt.getTime()) {
        session.revokedAt = new Date(revokedAt);
        count += 1;
      }
    }
    return count;
  }
}
