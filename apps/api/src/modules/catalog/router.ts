import { CatalogService } from './service.js';
import type { PrismaClient } from '@prisma/client';
import { Router } from 'express';
import { z } from 'zod';
import { requireStaffRole, type ServiceRequest } from '../service/auth.js';

const text = z.string().trim().min(1).max(200);
const SAFE_LOCAL_IMAGE = /^\/(?!\/)[^\s"'<>\\]+$/;
const imageUrl = z
  .union([z.string(), z.null()])
  .optional()
  .transform((value) => {
    if (value === undefined) return undefined;
    if (value === null) return null;
    const trimmed = value.trim();
    return trimmed.length === 0 ? null : trimmed;
  })
  .refine((value) => {
    if (value === undefined || value === null) return true;
    if (value.length > 1000) return false;
    if (SAFE_LOCAL_IMAGE.test(value)) return true;
    try {
      return new URL(value).protocol === 'https:';
    } catch {
      return false;
    }
  }, 'Ảnh món phải là đường dẫn nội bộ (/...) hoặc liên kết https:// hợp lệ.');
const dish = z.object({
  code: text,
  name: text,
  description: z.string().max(2000).optional(),
  imageUrl,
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
  const catalog = new CatalogService(prisma);
  router.get('/tables', async (_req, res) =>
    res.json({ items: await catalog.getPublicTables() }),
  );
  router.get('/menu', async (_req, res) => {
    res.json({ items: await catalog.getPublicMenu() });
  });
  router.use('/admin', requireStaffRole('MANAGER'));
  router.get('/admin/categories', async (_req, res) => {
    res.json({
      items: await prisma.category.findMany({ orderBy: { sortOrder: 'asc' } }),
    });
  });
  router.get('/admin/menu-items', async (_req, res) =>
    res.json({ items: await catalog.listAdminMenuItems() }),
  );
  router.post('/admin/menu-items', async (req, res) => {
    const data = dish
      .extend({ code: text.optional(), status: dish.shape.status.optional() })
      .parse(req.body);
    res.status(201).json(await catalog.createMenuItem(data));
  });
  router.patch('/admin/menu-items/:id', async (req, res) =>
    res.json(
      await catalog.updateMenuItem(
        String(req.params.id),
        dish.partial().parse(req.body),
      ),
    ),
  );
  router.delete('/admin/menu-items/:id', async (req, res) => {
    await catalog.deleteMenuItem(String(req.params.id));
    res.sendStatus(204);
  });
  router.get('/admin/tables', async (_req, res) =>
    res.json({ items: await catalog.listAdminTables() }),
  );
  router.post('/admin/tables', async (req, res) =>
    res.status(201).json(await catalog.createTable(table.parse(req.body))),
  );
  router.patch('/admin/tables/:id', async (req, res) =>
    res.json(
      await catalog.updateTable(
        String(req.params.id),
        table.partial().parse(req.body),
      ),
    ),
  );

  router.get('/admin/accounts', async (_req, res) =>
    res.json({ items: await catalog.listAdminAccounts() }),
  );
  router.post('/admin/accounts', async (req, res) => {
    const data = account
      .extend({
        isActive: z.boolean().default(true),
        password: z.string().min(8).max(200),
      })
      .parse(req.body);
    res.status(201).json(await catalog.createAccount(data));
  });
  router.patch('/admin/accounts/:id', async (req, res) => {
    const data = account
      .partial()
      .extend({ resetPassword: z.string().min(8).max(200).optional() })
      .parse(req.body);
    const id = String(req.params.id);
    const result = await catalog.updateAccount(
      id,
      data,
      (req as ServiceRequest).staffUser!.id,
      () => revoke(id),
    );
    res.json(result);
  });
  return router;
}
