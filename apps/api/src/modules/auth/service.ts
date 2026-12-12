import { createHash, randomBytes } from 'node:crypto';
import jwt from 'jsonwebtoken';
import type { PrismaClient } from '@prisma/client';
import type { StaffDto, StaffUserDto } from '@cafe/contracts';
import type { RequestHandler } from 'express';
import type { ServiceRequest } from '../service/auth.js';
import { ServiceError } from '../service/errors.js';
import { verifyPassword } from './password.js';

function unauthorized() {
  return new ServiceError(
    401,
    'UNAUTHORIZED',
    'Phiên đăng nhập đã hết hạn hoặc bị thu hồi.',
  );
}

export class AuthService {
  private readonly secret: string;
  constructor(
    private readonly prisma: PrismaClient,
    secret = process.env.JWT_SECRET,
  ) {
    if (
      process.env.NODE_ENV === 'production' &&
      (!secret || secret.length < 32)
    )
      throw new Error(
        'JWT_SECRET must contain at least 32 characters in production',
      );
    this.secret = secret || randomBytes(32).toString('hex');
  }
  private dto(row: StaffDto): StaffUserDto {
    return {
      id: row.id,
      username: row.username,
      fullName: row.fullName,
      role: row.role,
      isActive: row.isActive ?? true,
    };
  }
  async login(username: string, password: string, keepSignedIn = false) {
    const staff = await this.prisma.staffAccount.findUnique({
      where: { username },
    });
    // Always perform password work, including unknown usernames.
    const valid = await verifyPassword(
      password,
      staff?.passwordHash ?? `scrypt$dummy$${'0'.repeat(64)}`,
    );
    if (!staff || !valid)
      throw new ServiceError(
        401,
        'UNAUTHORIZED',
        'Tên đăng nhập hoặc mật khẩu không đúng, hoặc tài khoản đã khóa.',
      );
    if (!staff.isActive)
      throw new ServiceError(403, 'FORBIDDEN', 'Tài khoản đã bị khóa.');
    const lifetime = keepSignedIn ? 7 * 24 * 3600 : 12 * 3600;
    const expiresAt = new Date(Date.now() + lifetime * 1000);
    const session = await this.prisma.staffSession.create({
      data: {
        staffId: staff.id,
        expiresAt,
      },
    });
    const token = jwt.sign(
      {
        sessionId: session.id,
        sid: session.id,
        role: staff.role,
        fullName: staff.fullName,
      },
      this.secret,
      {
        subject: staff.id,
        expiresIn: lifetime,
        algorithm: 'HS256',
        issuer: 'g18-coffee',
        audience: 'g18-staff',
      },
    );
    await this.prisma.staffSession.update({
      where: { id: session.id },
      data: { tokenHash: createHash('sha256').update(token).digest('hex') },
    });
    return {
      accessToken: token,
      expiresAt: expiresAt.toISOString(),
      user: this.dto(staff),
      token,
      staff: this.dto(staff),
    };
  }
  async authenticate(token: string) {
    let payload: string | jwt.JwtPayload;
    try {
      payload = jwt.verify(token, this.secret, {
        algorithms: ['HS256'],
        issuer: 'g18-coffee',
        audience: 'g18-staff',
      });
    } catch (error) {
      if (error instanceof jwt.JsonWebTokenError) throw unauthorized();
      throw error;
    }
    if (typeof payload === 'string' || typeof payload.sessionId !== 'string')
      throw unauthorized();
    const session = await this.prisma.staffSession.findUnique({
      where: { id: payload.sessionId },
      include: { staff: true },
    });
    if (
      !session ||
      session.revokedAt ||
      session.expiresAt.getTime() <= Date.now() ||
      !session.staff.isActive ||
      session.staffId !== payload.sub ||
      session.staff.role !== payload.role ||
      session.tokenHash !== createHash('sha256').update(token).digest('hex')
    )
      throw unauthorized();
    return {
      id: session.staffId,
      role: session.staff.role,
      sessionId: session.id,
      fullName: session.staff.fullName,
    };
  }
  middleware(): RequestHandler {
    return (req, _res, next) => {
      const header = req.header('authorization');
      if (!header) {
        next();
        return;
      }
      if (!header.startsWith('Bearer ')) {
        next(new ServiceError(401, 'UNAUTHORIZED', 'Token không hợp lệ.'));
        return;
      }
      void this.authenticate(header.slice(7)).then((staff) => {
        (req as ServiceRequest).staffUser = staff;
        next();
      }, next);
    };
  }
  async me(id: string) {
    const row = await this.prisma.staffAccount.findUniqueOrThrow({
      where: { id },
    });
    return this.dto(row);
  }
  async logout(sessionId: string) {
    if (!sessionId)
      throw new ServiceError(
        401,
        'UNAUTHORIZED',
        'Không có phiên đăng nhập để đăng xuất.',
      );
    await this.prisma.staffSession.updateMany({
      where: { id: sessionId, revokedAt: null },
      data: { revokedAt: new Date() },
    });
  }
}
