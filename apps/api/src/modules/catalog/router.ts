import type { MenuResponse } from '@cafe/contracts';
import type { PrismaClient } from '@prisma/client';
import { Router } from 'express';

export function createCatalogRouter(prisma: PrismaClient): Router {
  const router = Router();

  router.get('/menu', async (_request, response) => {
    const items = await prisma.menuItem.findMany({
      where: { available: true },
      orderBy: { name: 'asc' },
      select: { id: true, name: true, priceVnd: true },
    });

    response.json({ items } satisfies MenuResponse);
  });

  return router;
}
