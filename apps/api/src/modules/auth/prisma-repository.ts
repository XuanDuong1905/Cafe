import type {
  AuthRepository,
  CreateStaffAccountRecordInput,
  CreateStaffSessionRecordInput,
  StaffAccountRecord,
  StaffSessionRecord,
  UpdateStaffAccountRecordInput,
} from './repository.js';

/**
 * Structural subset of TV2's generated PrismaClient (`StaffAccount`, `StaffSession`).
 * Allows clean compilation before TV2's schema PR merges and activates automatically
 * once `prisma generate` generates those delegates.
 */
export interface PrismaAuthClientLike {
  staffAccount: {
    findUnique(args: { where: { id?: string; username?: string } }): Promise<StaffAccountRecord | null>;
    findMany(args?: { orderBy?: Array<Record<string, 'asc' | 'desc'>> }): Promise<StaffAccountRecord[]>;
    create(args: { data: CreateStaffAccountRecordInput & { isActive?: boolean } }): Promise<StaffAccountRecord>;
    update(args: { where: { id: string }; data: UpdateStaffAccountRecordInput }): Promise<StaffAccountRecord>;
  };
  staffSession: {
    create(args: {
      data: {
        id?: string;
        staffId: string;
        tokenHash?: string | null;
        expiresAt: Date;
      };
    }): Promise<StaffSessionRecord>;
    findUnique(args: { where: { id: string } }): Promise<StaffSessionRecord | null>;
    update(args: {
      where: { id: string };
      data: { tokenHash?: string | null; revokedAt?: Date | null };
    }): Promise<StaffSessionRecord>;
    updateMany(args: {
      where: { staffId: string; revokedAt: null; expiresAt?: { gt: Date } };
      data: { revokedAt: Date };
    }): Promise<{ count: number }>;
  };
}

export function hasAuthPrismaModels(prisma: unknown): prisma is PrismaAuthClientLike {
  if (!prisma || typeof prisma !== 'object') {
    return false;
  }
  const candidate = prisma as Record<string, unknown>;
  return typeof candidate.staffAccount === 'object' && candidate.staffAccount !== null
    && typeof candidate.staffSession === 'object' && candidate.staffSession !== null;
}

export class PrismaAuthRepository implements AuthRepository {
  constructor(private readonly prisma: PrismaAuthClientLike) {}

  public async findAccountById(id: string): Promise<StaffAccountRecord | null> {
    return this.prisma.staffAccount.findUnique({ where: { id } });
  }

  public async findAccountByUsername(username: string): Promise<StaffAccountRecord | null> {
    return this.prisma.staffAccount.findUnique({
      where: { username: username.trim().toLowerCase() },
    });
  }

  public async listAccounts(): Promise<StaffAccountRecord[]> {
    return this.prisma.staffAccount.findMany({
      orderBy: [{ createdAt: 'asc' }, { username: 'asc' }],
    });
  }

  public async createAccount(input: CreateStaffAccountRecordInput): Promise<StaffAccountRecord> {
    return this.prisma.staffAccount.create({
      data: {
        username: input.username,
        passwordHash: input.passwordHash,
        fullName: input.fullName,
        role: input.role,
        isActive: true,
      },
    });
  }

  public async updateAccount(
    id: string,
    patch: UpdateStaffAccountRecordInput,
  ): Promise<StaffAccountRecord | null> {
    const existing = await this.prisma.staffAccount.findUnique({ where: { id } });
    if (!existing) {
      return null;
    }
    return this.prisma.staffAccount.update({
      where: { id },
      data: patch,
    });
  }

  public async createSession(input: CreateStaffSessionRecordInput): Promise<StaffSessionRecord> {
    return this.prisma.staffSession.create({
      data: {
        id: input.id,
        staffId: input.staffId,
        tokenHash: input.tokenHash ?? null,
        expiresAt: input.expiresAt,
      },
    });
  }

  public async findSessionById(sessionId: string): Promise<StaffSessionRecord | null> {
    return this.prisma.staffSession.findUnique({ where: { id: sessionId } });
  }

  public async updateSessionTokenHash(sessionId: string, tokenHash: string): Promise<void> {
    await this.prisma.staffSession.update({
      where: { id: sessionId },
      data: { tokenHash },
    });
  }

  public async revokeSession(sessionId: string, revokedAt: Date): Promise<StaffSessionRecord | null> {
    const existing = await this.prisma.staffSession.findUnique({ where: { id: sessionId } });
    if (!existing) {
      return null;
    }
    if (existing.revokedAt) {
      return existing;
    }
    return this.prisma.staffSession.update({
      where: { id: sessionId },
      data: { revokedAt },
    });
  }

  public async revokeAllActiveSessionsForStaff(staffId: string, revokedAt: Date): Promise<number> {
    const result = await this.prisma.staffSession.updateMany({
      where: {
        staffId,
        revokedAt: null,
        expiresAt: { gt: revokedAt },
      },
      data: { revokedAt },
    });
    return result.count;
  }
}
