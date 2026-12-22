export type MenuItemStatus = 'CON_MON' | 'TAM_HET' | 'NGUNG_BAN';
export interface PublicTableDto {
  id: string;
  code: string;
  name: string;
  area: string;
  qrCode: string;
}
export interface AdminMenuItemDto {
  id: string;
  code: string;
  categoryId: string;
  categoryName: string;
  name: string;
  description: string;
  imageUrl?: string | null;
  priceVnd: number;
  status: MenuItemStatus;
  hasTransactions: boolean;
}
export interface CreateMenuItemBody {
  code?: string;
  categoryId: string;
  name: string;
  priceVnd: number;
  status?: MenuItemStatus;
  description?: string;
  imageUrl?: string | null;
}
export type UpdateMenuItemBody = Partial<CreateMenuItemBody>;
export interface AdminTableDto extends PublicTableDto {
  operationalStatus: import('./service.js').TableOperationalStatus;
  status: import('./service.js').TableStatus;
  hasOpenSession: boolean;
}
export interface UpdateTableBody {
  name?: string;
  area?: string;
  operationalStatus?: import('./service.js').TableOperationalStatus;
}
export interface CreateAccountBody {
  username: string;
  fullName: string;
  password: string;
  role: import('./service.js').StaffRole;
}
export interface UpdateAccountBody {
  fullName?: string;
  role?: import('./service.js').StaffRole;
  isActive?: boolean;
  resetPassword?: string;
}
export interface CategoryDto {
  id: string;
  code: string;
  name: string;
  sortOrder: number;
}
export interface AccountDto {
  id: string;
  username: string;
  fullName: string;
  role: 'MANAGER' | 'SERVER' | 'BARISTA';
  isActive: boolean;
}
export type AdminAccountDto = AccountDto;
