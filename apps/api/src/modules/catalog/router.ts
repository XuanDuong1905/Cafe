import type { MenuResponse } from '@cafe/contracts';
import type { PrismaClient } from '@prisma/client';
import { Router } from 'express';

export function createCatalogRouter(prisma: PrismaClient): Router {
  const router = Router();

  router.get('/menu', async (_request, response) => {
    const dishes = await prisma.dish.findMany({
      where: {
        status: 'AVAILABLE',
        category: { isActive: true },
      },
      orderBy: { name: 'asc' },
      select: { dishId: true, name: true, price: true },
    });

    response.json({
      items: dishes.map((dish) => ({
        id: dish.dishId.toString(),
        name: dish.name,
        priceVnd: dish.price,
      })),
    } satisfies MenuResponse);
  });

  return router;
}
