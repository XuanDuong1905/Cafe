import type { StaffRole } from './service.js';
export interface StaffDto {
  id: string;
  username: string;
  fullName: string;
  role: StaffRole;
  isActive?: boolean;
}
export interface StaffUserDto extends StaffDto {
  isActive: boolean;
}
export interface LoginBody {
  username: string;
  password: string;
  keepSignedIn?: boolean;
}
export interface LoginResponse {
  accessToken: string;
  expiresAt: string;
  user: StaffUserDto;
  token: string;
  staff: StaffDto;
}
export interface MeResponse {
  user: StaffUserDto;
}
