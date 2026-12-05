import type { StaffRole } from '@cafe/contracts';
import type { PrismaClient } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';

import { HttpError } from './http-error.js';

export interface AuthenticatedStaff {
  userId: bigint;
  username: string;
  fullName: string;
  roleCode: StaffRole;
}

export interface StaffRequest extends Request {
  staff?: AuthenticatedStaff;
}

export function requireStaffRole(prisma: PrismaClient, allowedRoles: readonly StaffRole[]) {
  return async (request: StaffRequest, _response: Response, next: NextFunction): Promise<void> => {
    try {
      let staff = request.staff;

      if (!staff) {
        const rawStaffId = request.header('x-staff-id')?.trim();
        if (!rawStaffId || !/^\d+$/.test(rawStaffId)) {
          throw new HttpError(401, 'UNAUTHORIZED', 'Yêu cầu đăng nhập nhân viên hợp lệ.');
        }

        const userId = BigInt(rawStaffId);
        const user = await prisma.user.findUnique({
          where: { userId },
          include: { role: true },
        });

        if (!user || !user.isActive) {
          throw new HttpError(401, 'UNAUTHORIZED', 'Tài khoản không tồn tại hoặc đã bị khóa.');
        }

        staff = {
          userId: user.userId,
          username: user.username,
          fullName: user.fullName,
          roleCode: user.role.roleCode as StaffRole,
        };
        request.staff = staff;
      }

      if (!allowedRoles.includes(staff.roleCode)) {
        throw new HttpError(403, 'FORBIDDEN', 'Tài khoản không có quyền thực hiện thao tác này.');
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}
