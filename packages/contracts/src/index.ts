export type StaffRole = 'MANAGER' | 'SERVER' | 'BARISTA';

export type ItemStatus = 'CONFIRMED' | 'PREPARING' | 'READY' | 'SERVED';

export interface HealthResponse {
  status: 'ok';
}

export interface MenuItem {
  id: string;
  name: string;
  priceVnd: number;
}

export interface MenuResponse {
  items: MenuItem[];
}

export interface ApiError {
  code: string;
  message: string;
}

export interface ServerToClientEvents {
  'health:ready': (data: HealthResponse) => void;
}
