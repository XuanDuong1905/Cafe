import { scryptSync } from 'node:crypto';

import {
  MenuItemStatus,
  PrismaClient,
  StaffRole,
  TableOperationalStatus,
  TableStatus,
} from '@prisma/client';

const prisma = new PrismaClient();

function hashPassword(password: string, salt: string): string {
  const derived = scryptSync(password, salt, 32).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

const categories = [
  { code: 'CA-PHE', name: 'Cà phê', sortOrder: 1 },
  { code: 'TRA', name: 'Trà trái cây', sortOrder: 2 },
  { code: 'DA-XAY', name: 'Đá xay & Sữa', sortOrder: 3 },
];

const menuItems: Array<{
  code: string;
  name: string;
  description: string;
  priceVnd: number;
  status: MenuItemStatus;
  categoryCode: string;
}> = [
  {
    code: 'CA-PHE-SUA',
    name: 'Cà phê sữa',
    description: 'Cà phê phin pha sữa đặc.',
    priceVnd: 30000,
    status: MenuItemStatus.CON_MON,
    categoryCode: 'CA-PHE',
  },
  {
    code: 'CA-PHE-MUOI',
    name: 'Cà phê muối',
    description: 'Cà phê đen phủ kem muối.',
    priceVnd: 35000,
    status: MenuItemStatus.CON_MON,
    categoryCode: 'CA-PHE',
  },
  {
    code: 'BAC-XIU',
    name: 'Bạc xỉu',
    description: 'Sữa tươi pha cà phê.',
    priceVnd: 32000,
    status: MenuItemStatus.CON_MON,
    categoryCode: 'CA-PHE',
  },
  {
    code: 'TRA-DAO',
    name: 'Trà đào',
    description: 'Trà đen pha đào ngâm và sả.',
    priceVnd: 35000,
    status: MenuItemStatus.CON_MON,
    categoryCode: 'TRA',
  },
  {
    code: 'TRA-VAI',
    name: 'Trà vải hoa nhài',
    description: 'Trà lài pha vải ngâm.',
    priceVnd: 38000,
    status: MenuItemStatus.CON_MON,
    categoryCode: 'TRA',
  },
  {
    code: 'TRA-CHANH',
    name: 'Trà chanh mật ong',
    description: 'Trà xanh pha mật ong và chanh.',
    priceVnd: 28000,
    status: MenuItemStatus.CON_MON,
    categoryCode: 'TRA',
  },
  {
    code: 'MATCHA-LATTE',
    name: 'Matcha Latte',
    description: 'Matcha pha sữa tươi.',
    priceVnd: 45000,
    status: MenuItemStatus.CON_MON,
    categoryCode: 'DA-XAY',
  },
  {
    code: 'CHOCOLATE-DA-XAY',
    name: 'Chocolate đá xay',
    description: 'Cacao xay đá với kem tươi.',
    priceVnd: 48000,
    status: MenuItemStatus.TAM_HET,
    categoryCode: 'DA-XAY',
  },
];

const tables = [
  { code: 'B01', name: 'Bàn 01', area: 'Tầng trệt', qrCode: 'QR-B01' },
  { code: 'B02', name: 'Bàn 02', area: 'Tầng trệt', qrCode: 'QR-B02' },
  { code: 'B03', name: 'Bàn 03', area: 'Tầng trệt', qrCode: 'QR-B03' },
  { code: 'B04', name: 'Bàn 04', area: 'Tầng 1', qrCode: 'QR-B04' },
  { code: 'B05', name: 'Bàn 05', area: 'Tầng 1', qrCode: 'QR-B05' },
  { code: 'B06', name: 'Bàn 06', area: 'Sân vườn', qrCode: 'QR-B06' },
];

const staffAccounts = [
  {
    username: 'manager',
    fullName: 'Quản lý quán G18',
    role: StaffRole.MANAGER,
    passwordHash: hashPassword('Manager@123', 'g18-manager-salt'),
  },
  {
    username: 'server',
    fullName: 'Nhân viên phục vụ G18',
    role: StaffRole.SERVER,
    passwordHash: hashPassword('Server@123', 'g18-server-salt'),
  },
  {
    username: 'barista',
    fullName: 'Nhân viên pha chế G18',
    role: StaffRole.BARISTA,
    passwordHash: hashPassword('Barista@123', 'g18-barista-salt'),
  },
];

try {
  const categoryIdByCode = new Map<string, string>();
  for (const category of categories) {
    const record = await prisma.category.upsert({
      where: { code: category.code },
      create: category,
      update: { name: category.name, sortOrder: category.sortOrder },
    });
    categoryIdByCode.set(record.code, record.id);
  }

  for (const item of menuItems) {
    const categoryId = categoryIdByCode.get(item.categoryCode);
    if (!categoryId) {
      throw new Error(`Missing seeded category for code ${item.categoryCode}`);
    }
    const available = item.status === MenuItemStatus.CON_MON;
    await prisma.menuItem.upsert({
      where: { code: item.code },
      create: {
        code: item.code,
        name: item.name,
        description: item.description,
        priceVnd: item.priceVnd,
        available,
        status: item.status,
        categoryId,
      },
      update: {
        name: item.name,
        description: item.description,
        priceVnd: item.priceVnd,
        available,
        status: item.status,
        categoryId,
      },
    });
  }

  for (const table of tables) {
    await prisma.table.upsert({
      where: { code: table.code },
      create: {
        ...table,
        operationalStatus: TableOperationalStatus.ACTIVE,
        status: TableStatus.EMPTY,
      },
      update: {
        name: table.name,
        area: table.area,
        qrCode: table.qrCode,
      },
    });
  }

  for (const staff of staffAccounts) {
    await prisma.staffAccount.upsert({
      where: { username: staff.username },
      create: {
        username: staff.username,
        fullName: staff.fullName,
        role: staff.role,
        passwordHash: staff.passwordHash,
        isActive: true,
      },
      update: {
        fullName: staff.fullName,
        role: staff.role,
        passwordHash: staff.passwordHash,
        isActive: true,
      },
    });
  }

  console.log(
    `[seed] Seeded ${categories.length} categories, ${menuItems.length} menu items, ${tables.length} tables, ${staffAccounts.length} staff accounts.`,
  );
} finally {
  await prisma.$disconnect();
}
