import type { PrismaClient } from '@prisma/client';
import { randomUUID } from 'node:crypto';
import type {
  CreateMenuItemBody,
  UpdateMenuItemBody,
  UpdateTableBody,
  CreateAccountBody,
  TableOperationalStatus,
  StaffRole,
} from '@cafe/contracts';
import { hashPassword } from '../auth/password.js';
import { ServiceError } from '../service/errors.js';

const publicAccount = {
  id: true,
  username: true,
  fullName: true,
  role: true,
  isActive: true,
} as const;

export class CatalogService {
  constructor(private readonly prisma: PrismaClient) {}
  createMenuItem(data: CreateMenuItemBody) {
    const status = data.status ?? 'CON_MON';
    return this.prisma.menuItem.create({
      data: {
        ...data,
        code: data.code ?? `M-${randomUUID()}`,
        status,
        available: status === 'CON_MON',
      },
    });
  }
  updateMenuItem(id: string, data: UpdateMenuItemBody) {
    return this.prisma.menuItem.update({
      where: { id },
      data: {
        ...data,
        ...(data.status ? { available: data.status === 'CON_MON' } : {}),
      },
    });
  }
  async deleteMenuItem(id: string) {
    await this.prisma.$transaction(async (db) => {
      if (await db.orderItem.count({ where: { menuItemId: id } }))
        throw new ServiceError(
          409,
          'MENU_ITEM_HAS_TRANSACTIONS',
          'Món đã có giao dịch; hãy chuyển sang ngừng bán.',
        );
      await db.menuItem.delete({ where: { id } });
    });
  }
  createTable(data: {
    code: string;
    name: string;
    area: string;
    qrCode: string;
    operationalStatus: TableOperationalStatus;
  }) {
    return this.prisma.table.create({ data });
  }
  updateTable(
    id: string,
    data: UpdateTableBody & { code?: string; qrCode?: string },
  ) {
    return this.prisma.$transaction(
      async (db) => {
        if (
          data.operationalStatus === 'INACTIVE' &&
          (await db.serviceSession.count({
            where: { tableId: id, status: 'OPEN' },
          }))
        )
          throw new ServiceError(
            409,
            'TABLE_HAS_OPEN_SESSION',
            'Bàn đang có lượt mở, chưa thể ngừng dùng.',
          );
        return db.table.update({ where: { id }, data });
      },
      { isolationLevel: 'Serializable' },
    );
  }
  listAdminAccounts() {
    return this.prisma.staffAccount.findMany({
      select: publicAccount,
      orderBy: { username: 'asc' },
    });
  }
  async createAccount(body: CreateAccountBody & { isActive?: boolean }) {
    const { password, ...data } = body;
    return this.prisma.staffAccount.create({
      data: {
        ...data,
        isActive: data.isActive ?? true,
        passwordHash: await hashPassword(password),
      },
      select: publicAccount,
    });
  }
  async updateAccount(
    id: string,
    body: {
      username?: string;
      fullName?: string;
      role?: StaffRole;
      isActive?: boolean;
      password?: string;
      resetPassword?: string;
    },
    currentStaffId: string,
    onRevoked?: () => void,
  ) {
    const { password, resetPassword, ...data } = body;
    if (password && resetPassword && password !== resetPassword)
      throw new ServiceError(
        400,
        'VALIDATION_ERROR',
        'Chỉ dùng một mật khẩu mới.',
      );
    if (
      id === currentStaffId &&
      (data.isActive === false || (data.role && data.role !== 'MANAGER'))
    )
      throw new ServiceError(
        409,
        'INVALID_STATE_TRANSITION',
        'Không thể tự khóa hoặc hạ quyền tài khoản đang dùng.',
      );
    const newPassword = resetPassword ?? password;
    const passwordHash = newPassword
      ? await hashPassword(newPassword)
      : undefined;
    const { result, shouldRevoke } = await this.prisma.$transaction(
      async (db) => {
        const existing = await db.staffAccount.findUnique({
          where: { id },
          select: { role: true, isActive: true },
        });
        if (!existing)
          throw new ServiceError(
            404,
            'NOT_FOUND',
            'Không tìm thấy tài khoản.',
          );
        const result = await db.staffAccount.update({
          where: { id },
          data: { ...data, ...(passwordHash ? { passwordHash } : {}) },
          select: publicAccount,
        });
        const shouldRevoke =
          (data.isActive === false && existing.isActive) ||
          (data.role !== undefined && data.role !== existing.role) ||
          Boolean(passwordHash);
        if (shouldRevoke)
          await db.staffSession.updateMany({
            where: { staffId: id, revokedAt: null },
            data: { revokedAt: new Date() },
          });
        return { result, shouldRevoke };
      },
    );
    if (shouldRevoke) onRevoked?.();
    return result;
  }
  async getPublicMenu() {
    const items = await this.prisma.menuItem.findMany({
      where: { status: { not: 'NGUNG_BAN' } },
      include: { category: true },
      orderBy: [{ category: { sortOrder: 'asc' } }, { name: 'asc' }],
    });
    return items.map((item) => ({ ...item, categoryName: item.category.name }));
  }
  getPublicTables() {
    return this.prisma.table.findMany({
      where: { operationalStatus: 'ACTIVE' },
      select: { id: true, code: true, name: true, area: true, qrCode: true },
      orderBy: { code: 'asc' },
    });
  }
  async listAdminMenuItems() {
    const items = await this.prisma.menuItem.findMany({
      include: { category: true, _count: { select: { orderItems: true } } },
      orderBy: { name: 'asc' },
    });
    return items.map(({ _count, ...item }) => ({
      ...item,
      categoryName: item.category.name,
      hasTransactions: _count.orderItems > 0,
    }));
  }
  async listAdminTables() {
    const tables = await this.prisma.table.findMany({
      include: {
        _count: { select: { sessions: { where: { status: 'OPEN' } } } },
      },
      orderBy: { code: 'asc' },
    });
    return tables.map(({ _count, ...table }) => ({
      ...table,
      hasOpenSession: _count.sessions > 0,
    }));
  }
  async getShiftSummary(staffId: string) {
    const vnDate = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Ho_Chi_Minh',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date());
    const shiftStart = new Date(`${vnDate}T00:00:00+07:00`);
    const result = await this.prisma.invoice.aggregate({
      where: {
        collectedByStaffId: staffId,
        paidAt: { gte: shiftStart },
      },
      _sum: { totalVnd: true },
    });
    return {
      shiftPaidVnd: result._sum.totalVnd ?? 0,
      shiftStartedAt: shiftStart.toISOString(),
    };
  }
}
