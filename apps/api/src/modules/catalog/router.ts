import type {
  AdminMenuItemResponse,
  AdminTableResponse,
  CreateMenuItemBody,
  CreateTableBody,
  UpdateMenuItemBody,
  UpdateTableBody,
} from '@cafe/contracts';
import { Router, type NextFunction, type Request, type Response } from 'express';

import {
  attachServiceContext,
  requireStaffRole,
  type ServiceRequest,
} from '../service/auth.js';

import { CatalogError } from './errors.js';
import type { CatalogService } from './service.js';

function asyncHandler(
  handler: (req: ServiceRequest, res: Response) => Promise<void>,
): (req: Request, res: Response, next: NextFunction) => void {
  return (req, res, next) => {
    handler(req as ServiceRequest, res).catch((error: unknown) => {
      if (error instanceof CatalogError) {
        res.status(error.statusCode).json(error.toApiError());
        return;
      }
      next(error);
    });
  };
}

export function createCatalogRouter(catalogService: CatalogService): Router {
  const router = Router();
  router.use(attachServiceContext());

  // CN-01: Public menu (hides NGUNG_BAN, includes TAM_HET with category & description)
  router.get(
    '/menu',
    asyncHandler(async (_req, res) => {
      const result = await catalogService.getPublicMenu();
      res.json(result);
    }),
  );

  // CN-11: Admin menu management (MANAGER only)
  router.get(
    '/admin/menu-items',
    requireStaffRole('MANAGER'),
    asyncHandler(async (_req, res) => {
      const result = await catalogService.listAdminMenu();
      res.json(result);
    }),
  );

  router.post(
    '/admin/menu-items',
    requireStaffRole('MANAGER'),
    asyncHandler(async (req, res) => {
      const item = await catalogService.createMenuItem(req.body as CreateMenuItemBody);
      res.status(201).json({ item } satisfies AdminMenuItemResponse);
    }),
  );

  router.patch(
    '/admin/menu-items/:itemId',
    requireStaffRole('MANAGER'),
    asyncHandler(async (req, res) => {
      const item = await catalogService.updateMenuItem(
        String(req.params.itemId ?? ''),
        req.body as UpdateMenuItemBody,
      );
      res.json({ item } satisfies AdminMenuItemResponse);
    }),
  );

  router.delete(
    '/admin/menu-items/:itemId',
    requireStaffRole('MANAGER'),
    asyncHandler(async (req, res) => {
      const result = await catalogService.deleteMenuItem(String(req.params.itemId ?? ''));
      res.json(result);
    }),
  );

  // CN-12: Admin table & QR management (MANAGER only)
  router.get(
    '/admin/tables',
    requireStaffRole('MANAGER'),
    asyncHandler(async (_req, res) => {
      const result = await catalogService.listAdminTables();
      res.json(result);
    }),
  );

  router.post(
    '/admin/tables',
    requireStaffRole('MANAGER'),
    asyncHandler(async (req, res) => {
      const table = await catalogService.createTable(req.body as CreateTableBody);
      res.status(201).json({ table } satisfies AdminTableResponse);
    }),
  );

  router.patch(
    '/admin/tables/:tableId',
    requireStaffRole('MANAGER'),
    asyncHandler(async (req, res) => {
      const table = await catalogService.updateTable(
        String(req.params.tableId ?? ''),
        req.body as UpdateTableBody,
      );
      res.json({ table } satisfies AdminTableResponse);
    }),
  );

  // PA02 UC-S02 (branch 3a): Regenerate QR token for a table
  router.post(
    '/admin/tables/:tableId/regenerate-qr',
    requireStaffRole('MANAGER'),
    asyncHandler(async (req, res) => {
      const table = await catalogService.regenerateTableQr(String(req.params.tableId ?? ''));
      res.json({ table } satisfies AdminTableResponse);
    }),
  );

  return router;
}
