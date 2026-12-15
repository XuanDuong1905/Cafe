import { randomBytes } from 'node:crypto';

import type {
  AdminMenuItemsResponse,
  AdminTableDto,
  AdminTablesResponse,
  CatalogMenuItemDto,
  CreateMenuItemBody,
  CreateTableBody,
  DeleteMenuItemResponse,
  MenuItemStatus,
  PublicMenuResponse,
  TableOperationalStatus,
  UpdateMenuItemBody,
  UpdateTableBody,
} from '@cafe/contracts';

import { CatalogError } from './errors.js';
import type {
  CatalogRepository,
  UpdateMenuItemRecordInput,
  UpdateTableRecordInput,
} from './repository.js';

const VALID_MENU_STATUSES = new Set<MenuItemStatus>(['CON_MON', 'TAM_HET', 'NGUNG_BAN']);
const VALID_TABLE_OP_STATUSES = new Set<TableOperationalStatus>(['ACTIVE', 'INACTIVE']);

function slugifyCode(raw: string): string {
  const ascii = raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/gi, 'd')
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return ascii || `MON-${Date.now().toString().slice(-6)}`;
}

function validatePriceVnd(value: unknown): number {
  if (typeof value !== 'number' || !Number.isInteger(value) || value <= 0) {
    throw new CatalogError(
      400,
      'VALIDATION_ERROR',
      'Giá bán phải là số nguyên dương (VND).',
    );
  }
  return value;
}

export class CatalogService {
  constructor(private readonly repository: CatalogRepository) {}

  /** Public menu for customers: hides NGUNG_BAN, keeps CON_MON and TAM_HET with category & description. */
  public async getPublicMenu(): Promise<PublicMenuResponse> {
    const [items, categories] = await Promise.all([
      this.repository.listMenuItems({ includeDiscontinued: false }),
      this.repository.listCategories(),
    ]);

    return { items, categories };
  }

  public async listAdminMenu(): Promise<AdminMenuItemsResponse> {
    const [items, categories] = await Promise.all([
      this.repository.listMenuItems({ includeDiscontinued: true }),
      this.repository.listCategories(),
    ]);

    return { items, categories };
  }

  public async createMenuItem(body: CreateMenuItemBody): Promise<CatalogMenuItemDto> {
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const description = typeof body?.description === 'string' ? body.description.trim() : '';
    const categoryId = typeof body?.categoryId === 'string' ? body.categoryId.trim() : '';
    const status: MenuItemStatus = body?.status ?? 'CON_MON';

    if (!name || name.length > 120) {
      throw new CatalogError(400, 'VALIDATION_ERROR', 'Tên món không được để trống (tối đa 120 ký tự).');
    }

    const priceVnd = validatePriceVnd(body?.priceVnd);

    if (!VALID_MENU_STATUSES.has(status)) {
      throw new CatalogError(400, 'VALIDATION_ERROR', 'Tình trạng món không hợp lệ.');
    }

    const category = await this.repository.findCategoryById(categoryId);
    if (!category) {
      throw new CatalogError(400, 'CATEGORY_NOT_FOUND', 'Nhóm món không tồn tại.');
    }

    // PA03 uq_dishes_name_active: unique dish name (case-insensitive) among active/non-discontinued dishes
    if (status !== 'NGUNG_BAN') {
      const existingActiveName = await this.repository.findActiveMenuItemByName(name);
      if (existingActiveName) {
        throw new CatalogError(
          409,
          'MENU_ITEM_NAME_TAKEN',
          `Tên món "${name}" đã tồn tại trên thực đơn đang bán.`,
        );
      }
    }

    const rawCode = typeof body?.code === 'string' && body.code.trim() ? body.code.trim() : name;
    let code = slugifyCode(rawCode);

    const existingWithCode = await this.repository.findMenuItemByCode(code);
    if (existingWithCode) {
      if (typeof body?.code === 'string' && body.code.trim()) {
        throw new CatalogError(409, 'MENU_ITEM_CODE_TAKEN', `Mã món "${code}" đã tồn tại.`);
      }
      code = `${code}-${Date.now().toString().slice(-4)}`;
    }

    return this.repository.createMenuItem({
      code,
      name,
      description,
      priceVnd,
      status,
      categoryId: category.id,
    });
  }

  public async updateMenuItem(
    itemId: string,
    body: UpdateMenuItemBody,
  ): Promise<CatalogMenuItemDto> {
    const existing = await this.repository.findMenuItemById(itemId);
    if (!existing) {
      throw new CatalogError(404, 'MENU_ITEM_NOT_FOUND', 'Không tìm thấy món trong thực đơn.');
    }

    const patch: UpdateMenuItemRecordInput = {};

    if (body.name !== undefined) {
      const trimmed = typeof body.name === 'string' ? body.name.trim() : '';
      if (!trimmed || trimmed.length > 120) {
        throw new CatalogError(400, 'VALIDATION_ERROR', 'Tên món không hợp lệ.');
      }
      patch.name = trimmed;
    }

    if (body.description !== undefined) {
      if (typeof body.description !== 'string' || body.description.length > 500) {
        throw new CatalogError(400, 'VALIDATION_ERROR', 'Mô tả món tối đa 500 ký tự.');
      }
      patch.description = body.description.trim();
    }

    if (body.priceVnd !== undefined) {
      patch.priceVnd = validatePriceVnd(body.priceVnd);
    }

    if (body.status !== undefined) {
      if (!VALID_MENU_STATUSES.has(body.status)) {
        throw new CatalogError(400, 'VALIDATION_ERROR', 'Tình trạng món không hợp lệ.');
      }
      patch.status = body.status;
    }

    if (body.categoryId !== undefined) {
      const category = await this.repository.findCategoryById(body.categoryId);
      if (!category) {
        throw new CatalogError(400, 'CATEGORY_NOT_FOUND', 'Nhóm món không tồn tại.');
      }
      patch.categoryId = category.id;
    }

    if (body.code !== undefined) {
      const normalizedCode = slugifyCode(body.code);
      if (normalizedCode !== existing.code) {
        const taken = await this.repository.findMenuItemByCode(normalizedCode);
        if (taken && taken.id !== itemId) {
          throw new CatalogError(
            409,
            'MENU_ITEM_CODE_TAKEN',
            `Mã món "${normalizedCode}" đã được sử dụng.`,
          );
        }
        patch.code = normalizedCode;
      }
    }

    const effectiveName = patch.name ?? existing.name;
    const effectiveStatus = patch.status ?? existing.status;
    if (effectiveStatus !== 'NGUNG_BAN') {
      const duplicateName = await this.repository.findActiveMenuItemByName(effectiveName);
      if (duplicateName && duplicateName.id !== itemId) {
        throw new CatalogError(
          409,
          'MENU_ITEM_NAME_TAKEN',
          `Tên món "${effectiveName}" đã tồn tại trên thực đơn đang bán.`,
        );
      }
    }

    const updated = await this.repository.updateMenuItem(itemId, patch);
    if (!updated) {
      throw new CatalogError(404, 'MENU_ITEM_NOT_FOUND', 'Không tìm thấy món trong thực đơn.');
    }

    return updated;
  }

  public async deleteMenuItem(itemId: string): Promise<DeleteMenuItemResponse> {
    const existing = await this.repository.findMenuItemById(itemId);
    if (!existing) {
      throw new CatalogError(404, 'MENU_ITEM_NOT_FOUND', 'Không tìm thấy món trong thực đơn.');
    }

    const hasTx = await this.repository.hasMenuItemTransactions(itemId);
    if (hasTx) {
      throw new CatalogError(
        409,
        'MENU_ITEM_HAS_TRANSACTIONS',
        `Không thể xóa "${existing.name}" vì món đã có giao dịch. Vui lòng chuyển sang Ngừng bán.`,
      );
    }

    await this.repository.deleteMenuItem(itemId);
    return { deletedId: itemId };
  }

  public async listAdminTables(): Promise<AdminTablesResponse> {
    const items = await this.repository.listTables();
    return { items };
  }

  public async createTable(body: CreateTableBody): Promise<AdminTableDto> {
    const code = typeof body?.code === 'string' ? body.code.trim().toUpperCase() : '';
    const name = typeof body?.name === 'string' ? body.name.trim() : '';
    const area = typeof body?.area === 'string' && body.area.trim() ? body.area.trim() : 'Tầng trệt';

    if (!code || code.length > 20 || !/^[A-Z0-9_-]+$/.test(code)) {
      throw new CatalogError(
        400,
        'VALIDATION_ERROR',
        'Mã bàn không hợp lệ (chỉ gồm chữ in hoa, số, gạch ngang/gạch dưới, tối đa 20 ký tự).',
      );
    }

    if (!name || name.length > 60) {
      throw new CatalogError(400, 'VALIDATION_ERROR', 'Tên bàn không được để trống (tối đa 60 ký tự).');
    }

    const qrCode =
      typeof body?.qrCode === 'string' && body.qrCode.trim()
        ? body.qrCode.trim().toUpperCase()
        : `QR-${code}`;

    if (qrCode.length > 60 || !/^[A-Z0-9_-]+$/.test(qrCode)) {
      throw new CatalogError(400, 'VALIDATION_ERROR', 'Mã QR không hợp lệ.');
    }

    const codeExists = await this.repository.findTableByCode(code);
    if (codeExists) {
      throw new CatalogError(409, 'TABLE_CODE_TAKEN', `Mã bàn "${code}" đã tồn tại.`);
    }

    // PA02 UC-S02 & PA03 UNIQUE(area, table_name)
    const areaNameExists = await this.repository.findTableByAreaAndName(area, name);
    if (areaNameExists) {
      throw new CatalogError(
        409,
        'TABLE_AREA_NAME_TAKEN',
        `Bàn "${name}" đã tồn tại trong khu vực "${area}".`,
      );
    }

    const qrExists = await this.repository.findTableByQrCode(qrCode);
    if (qrExists) {
      throw new CatalogError(409, 'TABLE_QR_TAKEN', `Mã QR "${qrCode}" đã được gắn cho bàn khác.`);
    }

    return this.repository.createTable({ code, name, area, qrCode });
  }

  public async updateTable(tableId: string, body: UpdateTableBody): Promise<AdminTableDto> {
    const existing = await this.repository.findTableById(tableId);
    if (!existing) {
      throw new CatalogError(404, 'TABLE_NOT_FOUND', 'Không tìm thấy bàn.');
    }

    const patch: UpdateTableRecordInput = {};

    if (body.code !== undefined) {
      const code = typeof body.code === 'string' ? body.code.trim().toUpperCase() : '';
      if (!code || code.length > 20 || !/^[A-Z0-9_-]+$/.test(code)) {
        throw new CatalogError(400, 'VALIDATION_ERROR', 'Mã bàn không hợp lệ.');
      }
      if (code !== existing.code) {
        const taken = await this.repository.findTableByCode(code);
        if (taken && taken.id !== tableId) {
          throw new CatalogError(409, 'TABLE_CODE_TAKEN', `Mã bàn "${code}" đã tồn tại.`);
        }
        patch.code = code;
      }
    }

    if (body.name !== undefined) {
      const name = typeof body.name === 'string' ? body.name.trim() : '';
      if (!name || name.length > 60) {
        throw new CatalogError(400, 'VALIDATION_ERROR', 'Tên bàn không hợp lệ.');
      }
      patch.name = name;
    }

    if (body.area !== undefined) {
      const area = typeof body.area === 'string' ? body.area.trim() : '';
      if (!area || area.length > 60) {
        throw new CatalogError(400, 'VALIDATION_ERROR', 'Khu vực không hợp lệ.');
      }
      patch.area = area;
    }

    if (body.qrCode !== undefined) {
      const qrCode = typeof body.qrCode === 'string' ? body.qrCode.trim().toUpperCase() : '';
      if (!qrCode || qrCode.length > 60 || !/^[A-Z0-9_-]+$/.test(qrCode)) {
        throw new CatalogError(400, 'VALIDATION_ERROR', 'Mã QR không hợp lệ.');
      }
      if (qrCode !== existing.qrCode) {
        const taken = await this.repository.findTableByQrCode(qrCode);
        if (taken && taken.id !== tableId) {
          throw new CatalogError(409, 'TABLE_QR_TAKEN', `Mã QR "${qrCode}" đã được sử dụng.`);
        }
        patch.qrCode = qrCode;
      }
    }

    if (body.operationalStatus !== undefined) {
      if (!VALID_TABLE_OP_STATUSES.has(body.operationalStatus)) {
        throw new CatalogError(400, 'VALIDATION_ERROR', 'Trạng thái hoạt động của bàn không hợp lệ.');
      }
      if (body.operationalStatus === 'INACTIVE') {
        const hasOpen = await this.repository.hasOpenSessionForTable(tableId);
        if (hasOpen) {
          throw new CatalogError(
            409,
            'TABLE_HAS_OPEN_SESSION',
            `Không thể ngừng sử dụng ${existing.name} khi đang có lượt phục vụ mở.`,
          );
        }
      }
      patch.operationalStatus = body.operationalStatus;
    }

    const effectiveArea = patch.area ?? existing.area;
    const effectiveName = patch.name ?? existing.name;
    if (patch.area !== undefined || patch.name !== undefined) {
      const duplicateAreaName = await this.repository.findTableByAreaAndName(
        effectiveArea,
        effectiveName,
      );
      if (duplicateAreaName && duplicateAreaName.id !== tableId) {
        throw new CatalogError(
          409,
          'TABLE_AREA_NAME_TAKEN',
          `Bàn "${effectiveName}" đã tồn tại trong khu vực "${effectiveArea}".`,
        );
      }
    }

    const updated = await this.repository.updateTable(tableId, patch);
    if (!updated) {
      throw new CatalogError(404, 'TABLE_NOT_FOUND', 'Không tìm thấy bàn.');
    }

    return updated;
  }

  /** PA02 UC-S02 (branch 3a): Regenerates a fresh non-sequential static QR token for a table. */
  public async regenerateTableQr(tableId: string): Promise<AdminTableDto> {
    const existing = await this.repository.findTableById(tableId);
    if (!existing) {
      throw new CatalogError(404, 'TABLE_NOT_FOUND', 'Không tìm thấy bàn.');
    }

    for (let attempt = 0; attempt < 5; attempt += 1) {
      const suffix = randomBytes(3).toString('hex').toUpperCase();
      const candidateQr = `QR-${existing.code}-${suffix}`;
      const taken = await this.repository.findTableByQrCode(candidateQr);
      if (!taken) {
        const updated = await this.repository.updateTable(tableId, { qrCode: candidateQr });
        if (!updated) {
          throw new CatalogError(404, 'TABLE_NOT_FOUND', 'Không tìm thấy bàn.');
        }
        return updated;
      }
    }

    throw new CatalogError(409, 'TABLE_QR_TAKEN', 'Không thể tạo mã QR mới lúc này. Vui lòng thử lại.');
  }
}
