import type {
  AdminTableDto,
  CatalogMenuItemDto,
  CategoryDto,
  MenuItemStatus,
  TableOperationalStatus,
  TableStatus,
} from '@cafe/contracts';

import type {
  CatalogRepository,
  CreateMenuItemRecordInput,
  CreateTableRecordInput,
  UpdateMenuItemRecordInput,
  UpdateTableRecordInput,
} from './repository.js';

interface PrismaCategoryRow {
  id: string;
  code: string;
  name: string;
  sortOrder: number;
}

interface PrismaMenuItemRow {
  id: string;
  code: string;
  name: string;
  description: string;
  priceVnd: number;
  available: boolean;
  status: MenuItemStatus;
  categoryId: string;
  category: { id: string; name: string; sortOrder: number };
  createdAt: Date;
  updatedAt: Date;
  _count?: { orderItems: number };
}

interface PrismaTableRow {
  id: string;
  code: string;
  name: string;
  area: string;
  qrCode: string;
  operationalStatus: TableOperationalStatus;
  status: TableStatus;
  createdAt: Date;
  updatedAt: Date;
  sessions?: Array<{ id: string }>;
}

/**
 * Structural subset of TV2's generated PrismaClient (`Category`, `MenuItem`, `Table`, `OrderItem`, `ServiceSession`).
 * Compiles cleanly before TV2's schema merges and activates automatically once generated.
 */
export interface PrismaCatalogClientLike {
  category: {
    findMany(args?: { orderBy?: Array<Record<string, 'asc' | 'desc'>> }): Promise<PrismaCategoryRow[]>;
    findUnique(args: { where: { id: string } }): Promise<PrismaCategoryRow | null>;
  };
  menuItem: {
    findMany(args?: Record<string, unknown>): Promise<PrismaMenuItemRow[]>;
    findUnique(args: Record<string, unknown>): Promise<PrismaMenuItemRow | null>;
    findFirst(args: Record<string, unknown>): Promise<PrismaMenuItemRow | null>;
    create(args: Record<string, unknown>): Promise<PrismaMenuItemRow>;
    update(args: Record<string, unknown>): Promise<PrismaMenuItemRow>;
    delete(args: { where: { id: string } }): Promise<unknown>;
  };
  orderItem: {
    count(args: { where: { menuItemId: string } }): Promise<number>;
  };
  table: {
    findMany(args?: Record<string, unknown>): Promise<PrismaTableRow[]>;
    findUnique(args: Record<string, unknown>): Promise<PrismaTableRow | null>;
    findFirst(args: Record<string, unknown>): Promise<PrismaTableRow | null>;
    create(args: Record<string, unknown>): Promise<PrismaTableRow>;
    update(args: Record<string, unknown>): Promise<PrismaTableRow>;
  };
  serviceSession: {
    count(args: { where: { tableId: string; status: 'OPEN' } }): Promise<number>;
  };
}

export function hasCatalogPrismaModels(prisma: unknown): prisma is PrismaCatalogClientLike {
  if (!prisma || typeof prisma !== 'object') {
    return false;
  }
  const candidate = prisma as Record<string, unknown>;
  return (
    typeof candidate.category === 'object' &&
    candidate.category !== null &&
    typeof candidate.menuItem === 'object' &&
    candidate.menuItem !== null &&
    typeof candidate.table === 'object' &&
    candidate.table !== null &&
    typeof candidate.orderItem === 'object' &&
    candidate.orderItem !== null &&
    typeof candidate.serviceSession === 'object' &&
    candidate.serviceSession !== null
  );
}

function mapMenuItemRow(row: PrismaMenuItemRow): CatalogMenuItemDto {
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    description: row.description,
    priceVnd: row.priceVnd,
    available: row.status === 'CON_MON',
    status: row.status,
    categoryId: row.categoryId,
    categoryName: row.category.name,
    hasTransactions: (row._count?.orderItems ?? 0) > 0,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

function mapTableRow(row: PrismaTableRow): AdminTableDto {
  const hasOpenSession = (row.sessions?.length ?? 0) > 0;
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    area: row.area,
    qrCode: row.qrCode,
    operationalStatus: row.operationalStatus,
    status: row.status,
    hasOpenSession,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

const MENU_INCLUDE = {
  category: { select: { id: true, name: true, sortOrder: true } },
  _count: { select: { orderItems: true } },
};

const TABLE_INCLUDE = {
  sessions: {
    where: { status: 'OPEN' },
    select: { id: true },
    take: 1,
  },
};

export class PrismaCatalogRepository implements CatalogRepository {
  constructor(private readonly prisma: PrismaCatalogClientLike) {}

  public async listCategories(): Promise<CategoryDto[]> {
    const rows = await this.prisma.category.findMany({
      orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
    });
    return rows.map((row) => ({
      id: row.id,
      code: row.code,
      name: row.name,
      sortOrder: row.sortOrder,
    }));
  }

  public async findCategoryById(id: string): Promise<CategoryDto | null> {
    const row = await this.prisma.category.findUnique({ where: { id } });
    return row
      ? { id: row.id, code: row.code, name: row.name, sortOrder: row.sortOrder }
      : null;
  }

  public async listMenuItems(options?: {
    includeDiscontinued?: boolean;
  }): Promise<CatalogMenuItemDto[]> {
    const includeDiscontinued = options?.includeDiscontinued ?? true;
    const rows = await this.prisma.menuItem.findMany({
      where: includeDiscontinued ? undefined : { status: { not: 'NGUNG_BAN' } },
      include: MENU_INCLUDE,
      orderBy: [{ category: { sortOrder: 'asc' } }, { name: 'asc' }],
    });
    return rows.map(mapMenuItemRow);
  }

  public async findMenuItemById(id: string): Promise<CatalogMenuItemDto | null> {
    const row = await this.prisma.menuItem.findUnique({
      where: { id },
      include: MENU_INCLUDE,
    });
    return row ? mapMenuItemRow(row) : null;
  }

  public async findMenuItemByCode(code: string): Promise<CatalogMenuItemDto | null> {
    const row = await this.prisma.menuItem.findUnique({
      where: { code },
      include: MENU_INCLUDE,
    });
    return row ? mapMenuItemRow(row) : null;
  }

  public async findActiveMenuItemByName(name: string): Promise<CatalogMenuItemDto | null> {
    const row = await this.prisma.menuItem.findFirst({
      where: {
        status: { not: 'NGUNG_BAN' },
        name: { equals: name.trim(), mode: 'insensitive' },
      },
      include: MENU_INCLUDE,
    });
    return row ? mapMenuItemRow(row) : null;
  }

  public async createMenuItem(input: CreateMenuItemRecordInput): Promise<CatalogMenuItemDto> {
    const row = await this.prisma.menuItem.create({
      data: {
        code: input.code,
        name: input.name,
        description: input.description,
        priceVnd: input.priceVnd,
        status: input.status,
        available: input.status === 'CON_MON',
        categoryId: input.categoryId,
      },
      include: MENU_INCLUDE,
    });
    return mapMenuItemRow(row);
  }

  public async updateMenuItem(
    id: string,
    patch: UpdateMenuItemRecordInput,
  ): Promise<CatalogMenuItemDto | null> {
    const existing = await this.prisma.menuItem.findUnique({
      where: { id },
      include: MENU_INCLUDE,
    });
    if (!existing) {
      return null;
    }

    const nextStatus = patch.status ?? existing.status;
    const row = await this.prisma.menuItem.update({
      where: { id },
      data: {
        ...(patch.code !== undefined ? { code: patch.code } : {}),
        ...(patch.name !== undefined ? { name: patch.name } : {}),
        ...(patch.description !== undefined ? { description: patch.description } : {}),
        ...(patch.priceVnd !== undefined ? { priceVnd: patch.priceVnd } : {}),
        ...(patch.categoryId !== undefined ? { categoryId: patch.categoryId } : {}),
        ...(patch.status !== undefined
          ? { status: nextStatus, available: nextStatus === 'CON_MON' }
          : {}),
      },
      include: MENU_INCLUDE,
    });
    return mapMenuItemRow(row);
  }

  public async hasMenuItemTransactions(id: string): Promise<boolean> {
    const count = await this.prisma.orderItem.count({ where: { menuItemId: id } });
    return count > 0;
  }

  public async deleteMenuItem(id: string): Promise<boolean> {
    const existing = await this.prisma.menuItem.findUnique({ where: { id } });
    if (!existing) {
      return false;
    }
    await this.prisma.menuItem.delete({ where: { id } });
    return true;
  }

  public async listTables(): Promise<AdminTableDto[]> {
    const rows = await this.prisma.table.findMany({
      include: TABLE_INCLUDE,
      orderBy: [{ code: 'asc' }],
    });
    return rows.map(mapTableRow);
  }

  public async findTableById(id: string): Promise<AdminTableDto | null> {
    const row = await this.prisma.table.findUnique({
      where: { id },
      include: TABLE_INCLUDE,
    });
    return row ? mapTableRow(row) : null;
  }

  public async findTableByCode(code: string): Promise<AdminTableDto | null> {
    const row = await this.prisma.table.findUnique({
      where: { code },
      include: TABLE_INCLUDE,
    });
    return row ? mapTableRow(row) : null;
  }

  public async findTableByAreaAndName(area: string, name: string): Promise<AdminTableDto | null> {
    const row = await this.prisma.table.findFirst({
      where: {
        area: { equals: area.trim(), mode: 'insensitive' },
        name: { equals: name.trim(), mode: 'insensitive' },
      },
      include: TABLE_INCLUDE,
    });
    return row ? mapTableRow(row) : null;
  }

  public async findTableByQrCode(qrCode: string): Promise<AdminTableDto | null> {
    const row = await this.prisma.table.findUnique({
      where: { qrCode },
      include: TABLE_INCLUDE,
    });
    return row ? mapTableRow(row) : null;
  }

  public async createTable(input: CreateTableRecordInput): Promise<AdminTableDto> {
    const row = await this.prisma.table.create({
      data: {
        code: input.code,
        name: input.name,
        area: input.area,
        qrCode: input.qrCode,
        operationalStatus: 'ACTIVE',
        status: 'EMPTY',
      },
      include: TABLE_INCLUDE,
    });
    return mapTableRow(row);
  }

  public async updateTable(
    id: string,
    patch: UpdateTableRecordInput,
  ): Promise<AdminTableDto | null> {
    const existing = await this.prisma.table.findUnique({ where: { id } });
    if (!existing) {
      return null;
    }

    const row = await this.prisma.table.update({
      where: { id },
      data: patch,
      include: TABLE_INCLUDE,
    });
    return mapTableRow(row);
  }

  public async hasOpenSessionForTable(tableId: string): Promise<boolean> {
    const count = await this.prisma.serviceSession.count({
      where: { tableId, status: 'OPEN' },
    });
    return count > 0;
  }
}
