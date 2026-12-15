import { randomUUID } from 'node:crypto';

import type {
  AdminTableDto,
  CatalogMenuItemDto,
  CategoryDto,
  MenuItemStatus,
  TableOperationalStatus,
} from '@cafe/contracts';

export interface CreateMenuItemRecordInput {
  code: string;
  name: string;
  description: string;
  priceVnd: number;
  status: MenuItemStatus;
  categoryId: string;
}

export interface UpdateMenuItemRecordInput {
  code?: string;
  name?: string;
  description?: string;
  priceVnd?: number;
  status?: MenuItemStatus;
  categoryId?: string;
}

export interface CreateTableRecordInput {
  code: string;
  name: string;
  area: string;
  qrCode: string;
}

export interface UpdateTableRecordInput {
  code?: string;
  name?: string;
  area?: string;
  qrCode?: string;
  operationalStatus?: TableOperationalStatus;
}

export interface CatalogRepository {
  listCategories(): Promise<CategoryDto[]>;
  findCategoryById(id: string): Promise<CategoryDto | null>;

  listMenuItems(options?: { includeDiscontinued?: boolean }): Promise<CatalogMenuItemDto[]>;
  findMenuItemById(id: string): Promise<CatalogMenuItemDto | null>;
  findMenuItemByCode(code: string): Promise<CatalogMenuItemDto | null>;
  findActiveMenuItemByName(name: string): Promise<CatalogMenuItemDto | null>;
  createMenuItem(input: CreateMenuItemRecordInput): Promise<CatalogMenuItemDto>;
  updateMenuItem(id: string, patch: UpdateMenuItemRecordInput): Promise<CatalogMenuItemDto | null>;
  hasMenuItemTransactions(id: string): Promise<boolean>;
  deleteMenuItem(id: string): Promise<boolean>;

  listTables(): Promise<AdminTableDto[]>;
  findTableById(id: string): Promise<AdminTableDto | null>;
  findTableByCode(code: string): Promise<AdminTableDto | null>;
  findTableByAreaAndName(area: string, name: string): Promise<AdminTableDto | null>;
  findTableByQrCode(qrCode: string): Promise<AdminTableDto | null>;
  createTable(input: CreateTableRecordInput): Promise<AdminTableDto>;
  updateTable(id: string, patch: UpdateTableRecordInput): Promise<AdminTableDto | null>;
  hasOpenSessionForTable(tableId: string): Promise<boolean>;
}

interface InternalMenuItemRecord {
  id: string;
  code: string;
  name: string;
  description: string;
  priceVnd: number;
  status: MenuItemStatus;
  categoryId: string;
  hasTransactions: boolean;
  createdAt: string;
  updatedAt: string;
}

interface InternalTableRecord {
  id: string;
  code: string;
  name: string;
  area: string;
  qrCode: string;
  operationalStatus: TableOperationalStatus;
  status: 'EMPTY' | 'OCCUPIED' | 'PAYMENT_PENDING';
  hasOpenSession: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CatalogRuntimeHooks {
  hasOpenSessionForTable?: (tableId: string) => Promise<boolean>;
  hasTransactionsForMenuItem?: (menuItemId: string) => Promise<boolean>;
  onMenuItemChanged?: (item: CatalogMenuItemDto) => void;
}

const DEFAULT_CATEGORIES: CategoryDto[] = [
  { id: 'cat-coffee', code: 'CA-PHE', name: 'Cà phê', sortOrder: 1 },
  { id: 'cat-tea', code: 'TRA', name: 'Trà trái cây', sortOrder: 2 },
  { id: 'cat-blended', code: 'DA-XAY', name: 'Đá xay & Sữa', sortOrder: 3 },
];

function createDefaultMenuItems(nowIso: string): InternalMenuItemRecord[] {
  return [
    {
      id: 'menu-cf-sua',
      code: 'CA-PHE-SUA',
      name: 'Cà phê sữa đá',
      description: 'Cà phê phin truyền thống pha sữa đặc.',
      priceVnd: 30000,
      status: 'CON_MON',
      categoryId: 'cat-coffee',
      hasTransactions: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'menu-cf-muoi',
      code: 'CA-PHE-MUOI',
      name: 'Cà phê muối',
      description: 'Cà phê đen phủ kem muối béo nhẹ.',
      priceVnd: 35000,
      status: 'CON_MON',
      categoryId: 'cat-coffee',
      hasTransactions: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'menu-bac-xiu',
      code: 'BAC-XIU',
      name: 'Bạc xỉu',
      description: 'Sữa tươi pha cà phê phin dịu nhẹ.',
      priceVnd: 32000,
      status: 'CON_MON',
      categoryId: 'cat-coffee',
      hasTransactions: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'menu-tra-dao',
      code: 'TRA-DAO',
      name: 'Trà đào cam sả',
      description: 'Trà đen pha đào ngâm, cam tươi và sả.',
      priceVnd: 35000,
      status: 'CON_MON',
      categoryId: 'cat-tea',
      hasTransactions: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'menu-tra-vai',
      code: 'TRA-VAI',
      name: 'Trà vải hoa nhài',
      description: 'Trà lài thanh mát kết hợp vải ngâm.',
      priceVnd: 38000,
      status: 'CON_MON',
      categoryId: 'cat-tea',
      hasTransactions: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'menu-matcha',
      code: 'MATCHA-LATTE',
      name: 'Matcha Latte',
      description: 'Trà xanh Nhật Bản đánh mịn cùng sữa tươi.',
      priceVnd: 45000,
      status: 'CON_MON',
      categoryId: 'cat-blended',
      hasTransactions: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'menu-choco-blended',
      code: 'CHOCOLATE-DA-XAY',
      name: 'Chocolate đá xay',
      description: 'Cacao nguyên chất xay đá cùng kem tươi.',
      priceVnd: 48000,
      status: 'TAM_HET',
      categoryId: 'cat-blended',
      hasTransactions: true,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'menu-seasonal-old',
      code: 'TRA-SEN-CU',
      name: 'Trà sen vàng (mùa cũ)',
      description: 'Món theo mùa đã ngừng kinh doanh.',
      priceVnd: 42000,
      status: 'NGUNG_BAN',
      categoryId: 'cat-tea',
      hasTransactions: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}

function createDefaultTables(nowIso: string): InternalTableRecord[] {
  return [
    {
      id: 'tbl-01',
      code: 'B01',
      name: 'Bàn 01',
      area: 'Tầng trệt',
      qrCode: 'QR-B01',
      operationalStatus: 'ACTIVE',
      status: 'EMPTY',
      hasOpenSession: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'tbl-02',
      code: 'B02',
      name: 'Bàn 02',
      area: 'Tầng trệt',
      qrCode: 'QR-B02',
      operationalStatus: 'ACTIVE',
      status: 'EMPTY',
      hasOpenSession: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'tbl-03',
      code: 'B03',
      name: 'Bàn 03',
      area: 'Tầng trệt',
      qrCode: 'QR-B03',
      operationalStatus: 'ACTIVE',
      status: 'EMPTY',
      hasOpenSession: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'tbl-04',
      code: 'B04',
      name: 'Bàn 04',
      area: 'Tầng 1',
      qrCode: 'QR-B04',
      operationalStatus: 'ACTIVE',
      status: 'EMPTY',
      hasOpenSession: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'tbl-05',
      code: 'B05',
      name: 'Bàn 05',
      area: 'Tầng 1',
      qrCode: 'QR-B05',
      operationalStatus: 'ACTIVE',
      status: 'EMPTY',
      hasOpenSession: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
    {
      id: 'tbl-06',
      code: 'B06',
      name: 'Bàn 06',
      area: 'Sân vườn',
      qrCode: 'QR-B06',
      operationalStatus: 'INACTIVE',
      status: 'EMPTY',
      hasOpenSession: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    },
  ];
}

export interface InMemoryCatalogRepositoryOptions {
  initialCategories?: CategoryDto[];
  initialMenuItems?: Array<Omit<InternalMenuItemRecord, 'createdAt' | 'updatedAt'>>;
  initialTables?: Array<Omit<InternalTableRecord, 'createdAt' | 'updatedAt'>>;
  hooks?: CatalogRuntimeHooks;
  now?: () => number;
}

export class InMemoryCatalogRepository implements CatalogRepository {
  private readonly categories = new Map<string, CategoryDto>();
  private readonly menuItems = new Map<string, InternalMenuItemRecord>();
  private readonly tables = new Map<string, InternalTableRecord>();
  private readonly hooks: CatalogRuntimeHooks;
  private readonly now: () => number;

  constructor(options: InMemoryCatalogRepositoryOptions = {}) {
    this.now = options.now ?? (() => Date.now());
    this.hooks = options.hooks ?? {};
    const nowIso = new Date(this.now()).toISOString();

    for (const category of options.initialCategories ?? DEFAULT_CATEGORIES) {
      this.categories.set(category.id, { ...category });
    }

    const menuSeed = options.initialMenuItems
      ? options.initialMenuItems.map((m) => ({ ...m, createdAt: nowIso, updatedAt: nowIso }))
      : createDefaultMenuItems(nowIso);
    for (const item of menuSeed) {
      this.menuItems.set(item.id, { ...item });
    }

    const tableSeed = options.initialTables
      ? options.initialTables.map((t) => ({ ...t, createdAt: nowIso, updatedAt: nowIso }))
      : createDefaultTables(nowIso);
    for (const table of tableSeed) {
      this.tables.set(table.id, { ...table });
    }
  }

  /** Test helper to simulate whether a menu item already appears on an order. */
  public setMenuItemHasTransactions(menuItemId: string, hasTransactions: boolean): void {
    const item = this.menuItems.get(menuItemId);
    if (item) {
      item.hasTransactions = hasTransactions;
    }
  }

  /** Test helper to simulate an active OPEN session on a table. */
  public setTableOpenSession(tableId: string, hasOpenSession: boolean): void {
    const table = this.tables.get(tableId);
    if (table) {
      table.hasOpenSession = hasOpenSession;
      table.status = hasOpenSession ? 'OCCUPIED' : 'EMPTY';
    }
  }

  private async toMenuItemDto(record: InternalMenuItemRecord): Promise<CatalogMenuItemDto> {
    const category = this.categories.get(record.categoryId);
    const runtimeTx = this.hooks.hasTransactionsForMenuItem
      ? await this.hooks.hasTransactionsForMenuItem(record.id)
      : false;

    return {
      id: record.id,
      code: record.code,
      name: record.name,
      description: record.description,
      priceVnd: record.priceVnd,
      available: record.status === 'CON_MON',
      status: record.status,
      categoryId: record.categoryId,
      categoryName: category?.name ?? 'Khác',
      hasTransactions: record.hasTransactions || runtimeTx,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  }

  private async toTableDto(record: InternalTableRecord): Promise<AdminTableDto> {
    const runtimeOpen = this.hooks.hasOpenSessionForTable
      ? await this.hooks.hasOpenSessionForTable(record.id)
      : false;
    const hasOpenSession = record.hasOpenSession || runtimeOpen;

    return {
      id: record.id,
      code: record.code,
      name: record.name,
      area: record.area,
      qrCode: record.qrCode,
      operationalStatus: record.operationalStatus,
      status: hasOpenSession ? 'OCCUPIED' : record.status,
      hasOpenSession,
      createdAt: record.createdAt,
      updatedAt: record.updatedAt,
    };
  }

  public async listCategories(): Promise<CategoryDto[]> {
    return Array.from(this.categories.values())
      .sort((a, b) => a.sortOrder - b.sortOrder || a.name.localeCompare(b.name, 'vi'))
      .map((c) => ({ ...c }));
  }

  public async findCategoryById(id: string): Promise<CategoryDto | null> {
    const cat = this.categories.get(id);
    return cat ? { ...cat } : null;
  }

  public async listMenuItems(options?: { includeDiscontinued?: boolean }): Promise<CatalogMenuItemDto[]> {
    const includeDiscontinued = options?.includeDiscontinued ?? true;
    const items = Array.from(this.menuItems.values())
      .filter((item) => includeDiscontinued || item.status !== 'NGUNG_BAN')
      .sort((a, b) => {
        const catA = this.categories.get(a.categoryId)?.sortOrder ?? 999;
        const catB = this.categories.get(b.categoryId)?.sortOrder ?? 999;
        if (catA !== catB) return catA - catB;
        return a.name.localeCompare(b.name, 'vi');
      });

    return Promise.all(items.map((item) => this.toMenuItemDto(item)));
  }

  public async findMenuItemById(id: string): Promise<CatalogMenuItemDto | null> {
    const record = this.menuItems.get(id);
    return record ? this.toMenuItemDto(record) : null;
  }

  public async findMenuItemByCode(code: string): Promise<CatalogMenuItemDto | null> {
    const normalized = code.trim().toUpperCase();
    for (const record of this.menuItems.values()) {
      if (record.code.toUpperCase() === normalized) {
        return this.toMenuItemDto(record);
      }
    }
    return null;
  }

  public async findActiveMenuItemByName(name: string): Promise<CatalogMenuItemDto | null> {
    const normalized = name.trim().toLowerCase();
    for (const record of this.menuItems.values()) {
      if (record.status !== 'NGUNG_BAN' && record.name.trim().toLowerCase() === normalized) {
        return this.toMenuItemDto(record);
      }
    }
    return null;
  }

  public async createMenuItem(input: CreateMenuItemRecordInput): Promise<CatalogMenuItemDto> {
    const nowIso = new Date(this.now()).toISOString();
    const record: InternalMenuItemRecord = {
      id: `menu-${randomUUID()}`,
      code: input.code,
      name: input.name,
      description: input.description,
      priceVnd: input.priceVnd,
      status: input.status,
      categoryId: input.categoryId,
      hasTransactions: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    this.menuItems.set(record.id, record);
    const dto = await this.toMenuItemDto(record);
    this.hooks.onMenuItemChanged?.(dto);
    return dto;
  }

  public async updateMenuItem(
    id: string,
    patch: UpdateMenuItemRecordInput,
  ): Promise<CatalogMenuItemDto | null> {
    const existing = this.menuItems.get(id);
    if (!existing) {
      return null;
    }

    const updated: InternalMenuItemRecord = {
      ...existing,
      code: patch.code ?? existing.code,
      name: patch.name ?? existing.name,
      description: patch.description ?? existing.description,
      priceVnd: patch.priceVnd ?? existing.priceVnd,
      status: patch.status ?? existing.status,
      categoryId: patch.categoryId ?? existing.categoryId,
      updatedAt: new Date(this.now()).toISOString(),
    };
    this.menuItems.set(id, updated);
    const dto = await this.toMenuItemDto(updated);
    this.hooks.onMenuItemChanged?.(dto);
    return dto;
  }

  public async hasMenuItemTransactions(id: string): Promise<boolean> {
    const record = this.menuItems.get(id);
    if (!record) {
      return false;
    }
    if (record.hasTransactions) {
      return true;
    }
    return this.hooks.hasTransactionsForMenuItem
      ? this.hooks.hasTransactionsForMenuItem(id)
      : false;
  }

  public async deleteMenuItem(id: string): Promise<boolean> {
    return this.menuItems.delete(id);
  }

  public async listTables(): Promise<AdminTableDto[]> {
    const rows = Array.from(this.tables.values()).sort((a, b) =>
      a.code.localeCompare(b.code, 'vi', { numeric: true }),
    );
    return Promise.all(rows.map((row) => this.toTableDto(row)));
  }

  public async findTableById(id: string): Promise<AdminTableDto | null> {
    const record = this.tables.get(id);
    return record ? this.toTableDto(record) : null;
  }

  public async findTableByCode(code: string): Promise<AdminTableDto | null> {
    const normalized = code.trim().toUpperCase();
    for (const record of this.tables.values()) {
      if (record.code.toUpperCase() === normalized) {
        return this.toTableDto(record);
      }
    }
    return null;
  }

  public async findTableByAreaAndName(area: string, name: string): Promise<AdminTableDto | null> {
    const normalizedArea = area.trim().toLowerCase();
    const normalizedName = name.trim().toLowerCase();
    for (const record of this.tables.values()) {
      if (
        record.area.trim().toLowerCase() === normalizedArea &&
        record.name.trim().toLowerCase() === normalizedName
      ) {
        return this.toTableDto(record);
      }
    }
    return null;
  }

  public async findTableByQrCode(qrCode: string): Promise<AdminTableDto | null> {
    const normalized = qrCode.trim().toUpperCase();
    for (const record of this.tables.values()) {
      if (record.qrCode.toUpperCase() === normalized) {
        return this.toTableDto(record);
      }
    }
    return null;
  }

  public async createTable(input: CreateTableRecordInput): Promise<AdminTableDto> {
    const nowIso = new Date(this.now()).toISOString();
    const record: InternalTableRecord = {
      id: `tbl-${randomUUID()}`,
      code: input.code,
      name: input.name,
      area: input.area,
      qrCode: input.qrCode,
      operationalStatus: 'ACTIVE',
      status: 'EMPTY',
      hasOpenSession: false,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    this.tables.set(record.id, record);
    return this.toTableDto(record);
  }

  public async updateTable(
    id: string,
    patch: UpdateTableRecordInput,
  ): Promise<AdminTableDto | null> {
    const existing = this.tables.get(id);
    if (!existing) {
      return null;
    }

    const updated: InternalTableRecord = {
      ...existing,
      code: patch.code ?? existing.code,
      name: patch.name ?? existing.name,
      area: patch.area ?? existing.area,
      qrCode: patch.qrCode ?? existing.qrCode,
      operationalStatus: patch.operationalStatus ?? existing.operationalStatus,
      updatedAt: new Date(this.now()).toISOString(),
    };
    this.tables.set(id, updated);
    return this.toTableDto(updated);
  }

  public async hasOpenSessionForTable(tableId: string): Promise<boolean> {
    const record = this.tables.get(tableId);
    if (record?.hasOpenSession) {
      return true;
    }
    return this.hooks.hasOpenSessionForTable
      ? this.hooks.hasOpenSessionForTable(tableId)
      : false;
  }
}
