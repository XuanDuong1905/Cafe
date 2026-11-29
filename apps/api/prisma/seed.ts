import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();
const items = [
  { code: 'CA-PHE-SUA', name: 'Cà phê sữa', priceVnd: 30000 },
  { code: 'TRA-DAO', name: 'Trà đào', priceVnd: 35000 },
];

try {
  for (const item of items) {
    await prisma.menuItem.upsert({
      where: { code: item.code },
      create: item,
      update: {},
    });
  }
} finally {
  await prisma.$disconnect();
}
