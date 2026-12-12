import type { StaffRole } from './service.js';
export interface StaffDto {
  id: string;
  username: string;
  fullName: string;
  role: StaffRole;
}
export interface LoginBody {
  username: string;
  password: string;
}
export interface LoginResponse {
  token: string;
  staff: StaffDto;
}
