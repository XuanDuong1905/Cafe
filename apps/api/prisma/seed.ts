import { createHash, scryptSync } from 'node:crypto';

import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

function hashPassword(password: string, salt: string): string {
  const derived = scryptSync(password, salt, 32).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

function sha256Hex(raw: string): string {
  return createHash('sha256').update(raw).digest('hex');
}

async function main() {
  // 1. Roles
  const roleSeeds = [
    { roleCode: 'MANAGER', roleName: 'Quản lý' },
    { roleCode: 'SERVER', roleName: 'Phục vụ' },
    { roleCode: 'BARISTA', roleName: 'Pha chế' },
  ] as const;

  const rolesByCode = new Map<string, number>();
  for (const role of roleSeeds) {
    const record = await prisma.role.upsert({
      where: { roleCode: role.roleCode },
      create: role,
      update: { roleName: role.roleName },
    });
    rolesByCode.set(record.roleCode, record.roleId);
  }

  // 2. Demo staff accounts (1 per role)
  const userSeeds = [
    {
      username: 'manager1',
      fullName: 'Quản lý mẫu',
      roleCode: 'MANAGER',
      passwordHash: hashPassword('manager123', 'cafe-seed-manager'),
    },
    {
      username: 'server1',
      fullName: 'Phục vụ mẫu',
      roleCode: 'SERVER',
      passwordHash: hashPassword('server123', 'cafe-seed-server'),
    },
    {
      username: 'barista1',
      fullName: 'Pha chế mẫu',
      roleCode: 'BARISTA',
      passwordHash: hashPassword('barista123', 'cafe-seed-barista'),
    },
  ] as const;

  const usersByUsername = new Map<string, bigint>();
  for (const u of userSeeds) {
    const existing = await prisma.user.findFirst({
      where: { username: { equals: u.username, mode: 'insensitive' } },
    });
    if (existing) {
      usersByUsername.set(u.username, existing.userId);
    } else {
      const created = await prisma.user.create({
        data: {
          username: u.username,
          fullName: u.fullName,
          passwordHash: u.passwordHash,
          roleId: rolesByCode.get(u.roleCode)!,
          isActive: true,
        },
      });
      usersByUsername.set(u.username, created.userId);
    }
  }

  const serverId = usersByUsername.get('server1')!;
  const baristaId = usersByUsername.get('barista1')!;

  // 3. Categories & Dishes
  const coffeeCategory = await prisma.category.upsert({
    where: { name: 'Cà phê' },
    create: { name: 'Cà phê', displayOrder: 1, isActive: true },
    update: {},
  });
  const teaCategory = await prisma.category.upsert({
    where: { name: 'Trà' },
    create: { name: 'Trà', displayOrder: 2, isActive: true },
    update: {},
  });

  const dishSeeds = [
    {
      categoryId: coffeeCategory.categoryId,
      name: 'Cà phê sữa',
      description: 'Cà phê phin truyền thống với sữa đặc',
      price: 30000,
    },
    {
      categoryId: coffeeCategory.categoryId,
      name: 'Cà phê muối',
      description: 'Cà phê phin kết hợp kem muối béo nhẹ',
      price: 30000,
    },
    {
      categoryId: teaCategory.categoryId,
      name: 'Trà đào',
      description: 'Trà đen ủ lạnh cùng đào ngâm',
      price: 35000,
    },
  ];

  const dishesByName = new Map<string, { dishId: bigint; name: string; price: number }>();
  for (const dish of dishSeeds) {
    const existing = await prisma.dish.findFirst({
      where: { name: { equals: dish.name, mode: 'insensitive' }, status: { not: 'DISCONTINUED' } },
    });
    if (existing) {
      dishesByName.set(dish.name, {
        dishId: existing.dishId,
        name: existing.name,
        price: existing.price,
      });
    } else {
      const created = await prisma.dish.create({ data: dish });
      dishesByName.set(dish.name, {
        dishId: created.dishId,
        name: created.name,
        price: created.price,
      });
    }
  }

  // 4. Tables & QR tokens
  const tableSeeds = [
    { area: 'Tầng 1', tableName: 'Bàn 1', qrToken: 'qr-table-01-static-token' },
    { area: 'Tầng 1', tableName: 'Bàn 2', qrToken: 'qr-table-02-static-token' },
    { area: 'Tầng 1', tableName: 'Bàn 4', qrToken: 'qr-table-04-static-token' },
  ];

  const tablesByName = new Map<string, bigint>();
  for (const t of tableSeeds) {
    const record = await prisma.cafeTable.upsert({
      where: { qrToken: t.qrToken },
      create: t,
      update: {},
    });
    tablesByName.set(record.tableName, record.tableId);
  }

  // 5. Seed a SERVED open order on Bàn 4 so billing & reports can be tested immediately
  const demoOrderCode = 'ORD-SEED-0001';
  const existingOrder = await prisma.order.findUnique({
    where: { orderCode: demoOrderCode },
  });

  if (!existingOrder) {
    const table4Id = tablesByName.get('Bàn 4')!;
    const existingOpenSession = await prisma.tableSession.findFirst({
      where: { tableId: table4Id, status: 'OPEN' },
    });

    if (!existingOpenSession) {
      const saltCoffee = dishesByName.get('Cà phê muối')!;
      const peachTea = dishesByName.get('Trà đào')!;
      const now = new Date();
      const startedAt = new Date(now.getTime() - 10 * 60 * 1000);
      const readyAt = new Date(now.getTime() - 5 * 60 * 1000);
      const servedAt = new Date(now.getTime() - 2 * 60 * 1000);

      await prisma.$transaction(async (tx) => {
        const session = await tx.tableSession.create({
          data: {
            tableId: table4Id,
            status: 'OPEN',
            openedBy: serverId,
            openedAt: new Date(now.getTime() - 15 * 60 * 1000),
          },
        });

        await tx.sessionToken.create({
          data: {
            sessionId: session.sessionId,
            tokenHash: sha256Hex('seed-table-4-guest-token'),
          },
        });

        const order = await tx.order.create({
          data: {
            sessionId: session.sessionId,
            orderCode: demoOrderCode,
            status: 'OPEN',
          },
        });

        const batch = await tx.orderBatch.create({
          data: {
            orderId: order.orderId,
            sourceType: 'APPROVED_REQUEST',
            idempotencyKey: 'seed-batch-ord-0001',
            approvedBy: serverId,
          },
        });

        await tx.orderItem.createMany({
          data: [
            {
              orderId: order.orderId,
              batchId: batch.batchId,
              dishId: saltCoffee.dishId,
              dishName: saltCoffee.name,
              unitPrice: saltCoffee.price,
              quantity: 2,
              note: 'Ít đường',
              status: 'SERVED',
              startedBy: baristaId,
              startedAt,
              readyAt,
              servedBy: serverId,
              servedAt,
            },
            {
              orderId: order.orderId,
              batchId: batch.batchId,
              dishId: peachTea.dishId,
              dishName: peachTea.name,
              unitPrice: peachTea.price,
              quantity: 1,
              note: null,
              status: 'SERVED',
              startedBy: baristaId,
              startedAt,
              readyAt,
              servedBy: serverId,
              servedAt,
            },
          ],
        });
      });
    }
  }
}

try {
  await main();
} finally {
  await prisma.$disconnect();
}
