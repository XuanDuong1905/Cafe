export type MenuItemStatus = 'CON_MON' | 'TAM_HET' | 'NGUNG_BAN';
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
