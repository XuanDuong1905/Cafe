import type { PrismaClient } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { requireStaffRole, type ServiceRequest } from '../service/auth.js';
import { ServiceError } from '../service/errors.js';
import { hashPassword } from '../auth/password.js';

const text = z.string().trim().min(1).max(200);
const dish = z.object({
  code: text,
  name: text,
  description: z.string().max(2000).default(''),
  priceVnd: z.number().int().min(1).max(10_000_000),
  categoryId: text,
  status: z.enum(['CON_MON', 'TAM_HET', 'NGUNG_BAN']),
});
const table = z.object({
  code: text,
  name: text,
  area: text,
  qrCode: text,
  operationalStatus: z.enum(['ACTIVE', 'INACTIVE']),
});
const account = z.object({
  username: text,
  fullName: text,
  role: z.enum(['MANAGER', 'SERVER', 'BARISTA']),
  isActive: z.boolean(),
  password: z.string().min(8).max(200).optional(),
});

export function createCatalogRouter(
  prisma: PrismaClient,
  revoke: (staffId: string) => void = () => {},
) {
  const router = Router();
  router.get('/menu', async (_req, res) => {
    const items = await prisma.menuItem.findMany({
      where: { status: { not: 'NGUNG_BAN' } },
      include: { category: true },
      orderBy: [{ category: { sortOrder: 'asc' } }, { name: 'asc' }],
    });
    res.json({ items });
  });
  router.use('/admin', requireStaffRole('MANAGER'));
  router.get('/admin/categories', async (_req, res) => {
    res.json({
      items: await prisma.category.findMany({ orderBy: { sortOrder: 'asc' } }),
    });
  });
  router.get('/admin/menu-items', async (_req, res) => {
    res.json({
      items: await prisma.menuItem.findMany({
        include: { category: true },
        orderBy: { name: 'asc' },
      }),
    });
  });
  router.post('/admin/menu-items', async (req, res) => {
    const data = dish.parse(req.body);
    res
      .status(201)
      .json(
        await prisma.menuItem.create({
          data: { ...data, available: data.status === 'CON_MON' },
        }),
      );
  });
  router.patch('/admin/menu-items/:id', async (req, res) => {
    const data = dish.partial().parse(req.body);
    res.json(
      await prisma.menuItem.update({
        where: { id: String(req.params.id) },
        data: {
          ...data,
          ...(data.status ? { available: data.status === 'CON_MON' } : {}),
        },
      }),
    );
  });
  router.delete('/admin/menu-items/:id', async (req, res) => {
    await prisma.$transaction(async (db) => {
      if (
        await db.orderItem.count({
          where: { menuItemId: String(req.params.id) },
        })
      )
        throw new ServiceError(
          409,
          'INVALID_STATE_TRANSITION',
          'Món đã có giao dịch; hãy chuyển sang ngừng bán.',
        );
      await db.menuItem.delete({ where: { id: String(req.params.id) } });
    });
    res.sendStatus(204);
  });
  router.get('/admin/tables', async (_req, res) => {
    res.json({
      items: await prisma.table.findMany({ orderBy: { code: 'asc' } }),
    });
  });
  router.post('/admin/tables', async (req, res) => {
    res
      .status(201)
      .json(await prisma.table.create({ data: table.parse(req.body) }));
  });
  router.patch('/admin/tables/:id', async (req, res) => {
    const data = table.partial().parse(req.body);
    const id = String(req.params.id);
    const result = await prisma.$transaction(
      async (db) => {
        if (
          data.operationalStatus === 'INACTIVE' &&
          (await db.serviceSession.count({
            where: { tableId: id, status: 'OPEN' },
          }))
        )
          throw new ServiceError(
            409,
            'INVALID_STATE_TRANSITION',
            'Bàn đang có lượt mở, chưa thể ngừng dùng.',
          );
        return db.table.update({ where: { id }, data });
      },
      { isolationLevel: 'Serializable' },
    );
    res.json(result);
  });
  const publicAccount = {
    id: true,
    username: true,
    fullName: true,
    role: true,
    isActive: true,
  } as const;
  router.get('/admin/accounts', async (_req, res) => {
    res.json({
      items: await prisma.staffAccount.findMany({
        select: publicAccount,
        orderBy: { username: 'asc' },
      }),
    });
  });
  router.post('/admin/accounts', async (req, res) => {
    const { password, ...data } = account.parse(req.body);
    if (!password)
      throw new ServiceError(
        400,
        'VALIDATION_ERROR',
        'Cần mật khẩu cho tài khoản mới.',
      );
    res
      .status(201)
      .json(
        await prisma.staffAccount.create({
          data: { ...data, passwordHash: await hashPassword(password) },
          select: publicAccount,
        }),
      );
  });
  router.patch('/admin/accounts/:id', async (req, res) => {
    const { password, ...data } = account.partial().parse(req.body);
    const id = String(req.params.id);
    const currentStaff = (req as ServiceRequest).staffUser!;
    if (
      id === currentStaff.id &&
      (data.isActive === false || (data.role && data.role !== 'MANAGER'))
    )
      throw new ServiceError(
        409,
        'INVALID_STATE_TRANSITION',
        'Không thể tự khóa hoặc hạ quyền tài khoản đang dùng.',
      );
    const passwordHash = password ? await hashPassword(password) : undefined;
    const result = await prisma.$transaction(async (db) => {
      const updated = await db.staffAccount.update({
        where: { id },
        data: { ...data, ...(passwordHash ? { passwordHash } : {}) },
        select: publicAccount,
      });
      if (data.isActive === false || data.role || passwordHash)
        await db.staffSession.updateMany({
          where: { staffId: id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      return updated;
    });
    if (data.isActive === false || data.role || passwordHash) revoke(id);
    res.json(result);
  });
  return router;
}
