import type { TableDto, TableOperationalStatus } from './index.js';

export type MenuItemStatus = 'CON_MON' | 'TAM_HET' | 'NGUNG_BAN';

export type CatalogErrorCode =
  | 'CATEGORY_NOT_FOUND'
  | 'MENU_ITEM_NOT_FOUND'
  | 'MENU_ITEM_CODE_TAKEN'
  | 'MENU_ITEM_NAME_TAKEN'
  | 'MENU_ITEM_HAS_TRANSACTIONS'
  | 'TABLE_NOT_FOUND'
  | 'TABLE_CODE_TAKEN'
  | 'TABLE_AREA_NAME_TAKEN'
  | 'TABLE_QR_TAKEN'
  | 'TABLE_HAS_OPEN_SESSION'
  | 'VALIDATION_ERROR';

export interface CategoryDto {
  id: string;
  code: string;
  name: string;
  sortOrder: number;
}

export interface CatalogMenuItemDto {
  id: string;
  code: string;
  name: string;
  description: string;
  priceVnd: number;
  available: boolean;
  status: MenuItemStatus;
  categoryId: string;
  categoryName: string;
  hasTransactions?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface PublicMenuResponse {
  items: CatalogMenuItemDto[];
  categories: CategoryDto[];
}

export interface AdminMenuItemsResponse {
  items: CatalogMenuItemDto[];
  categories: CategoryDto[];
}

export interface CreateMenuItemBody {
  code?: string;
  name: string;
  description?: string;
  priceVnd: number;
  status?: MenuItemStatus;
  categoryId: string;
}

export interface UpdateMenuItemBody {
  code?: string;
  name?: string;
  description?: string;
  priceVnd?: number;
  status?: MenuItemStatus;
  categoryId?: string;
}

export interface AdminMenuItemResponse {
  item: CatalogMenuItemDto;
}

export interface DeleteMenuItemResponse {
  deletedId: string;
}

export interface AdminTableDto extends TableDto {
  area: string;
  hasOpenSession: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface AdminTablesResponse {
  items: AdminTableDto[];
}

export interface CreateTableBody {
  code: string;
  name: string;
  area?: string;
  qrCode?: string;
}

export interface UpdateTableBody {
  code?: string;
  name?: string;
  area?: string;
  qrCode?: string;
  operationalStatus?: TableOperationalStatus;
}

export interface AdminTableResponse {
  table: AdminTableDto;
}
