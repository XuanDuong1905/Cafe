import { scryptSync } from 'node:crypto';

import {
  MenuItemStatus,
  PrismaClient,
  StaffRole,
  TableOperationalStatus,
  TableStatus,
} from '@prisma/client';

if (
  process.env.NODE_ENV === 'production' &&
  process.env.ALLOW_PROD_SEED !== 'true'
) {
  throw new Error(
    '[seed] Refusing to run demo seed in production. Set ALLOW_PROD_SEED=true only if intentional.',
  );
}

const prisma = new PrismaClient();

function hashPassword(password: string, salt: string): string {
  const derived = scryptSync(password, salt, 32).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

// Demo catalog sourced from https://www.starbucks.com/menu
const categories = [
  { code: 'HOT-COFFEE', name: 'Hot Coffee & Espresso', sortOrder: 1 },
  { code: 'COLD-COFFEE', name: 'Cold Coffee & Espresso', sortOrder: 2 },
  { code: 'MATCHA', name: 'Matcha', sortOrder: 3 },
  { code: 'FRAPPUCCINO', name: 'Coffee Frappuccino®', sortOrder: 4 },
  { code: 'BAKERY', name: 'Bakery & Pastries', sortOrder: 5 },
];

const menuItems: Array<{
  code: string;
  name: string;
  description: string;
  imageUrl: string;
  priceVnd: number;
  status: MenuItemStatus;
  categoryCode: string;
}> = [
  {
    code: 'CAFFE-AMERICANO',
    name: 'Caffè Americano',
    description:
      'Espresso pha cùng nước nóng tạo lớp crema mỏng mịn, giữ trọn hương vị đậm đà và chiều sâu hạt rang.',
    imageUrl: '/drinks/caffe-americano.png',
    priceVnd: 65000,
    status: MenuItemStatus.CON_MON,
    categoryCode: 'HOT-COFFEE',
  },
  {
    code: 'CAFFE-LATTE',
    name: 'Caffè Latte',
    description:
      'Espresso đậm vị cân bằng cùng sữa tươi đánh nóng và lớp bọt sữa mịn nhẹ, êm dịu dễ uống.',
    imageUrl: '/drinks/caffe-latte.png',
    priceVnd: 75000,
    status: MenuItemStatus.CON_MON,
    categoryCode: 'HOT-COFFEE',
  },
  {
    code: 'CAPPUCCINO',
    name: 'Cappuccino',
    description:
      'Espresso rang đậm ẩn dưới lớp bọt sữa dày mịn được đánh bông chuẩn tay barista.',
    imageUrl: '/drinks/cappuccino.png',
    priceVnd: 75000,
    status: MenuItemStatus.CON_MON,
    categoryCode: 'HOT-COFFEE',
  },
  {
    code: 'CARAMEL-MACCHIATO',
    name: 'Caramel Macchiato',
    description:
      'Sữa tươi đánh nóng quyện siro vani, nhấn espresso và phủ sốt caramel ngọt ngào đặc trưng.',
    imageUrl: '/drinks/caramel-macchiato.png',
    priceVnd: 85000,
    status: MenuItemStatus.CON_MON,
    categoryCode: 'HOT-COFFEE',
  },
  {
    code: 'COLD-BREW',
    name: 'Cold Brew',
    description:
      'Ủ lạnh thủ công suốt 20 giờ từ hạt cà phê phối trộn riêng, vị mượt mà, hậu ngọt tự nhiên và ít chua.',
    imageUrl: '/drinks/cold-brew.png',
    priceVnd: 75000,
    status: MenuItemStatus.CON_MON,
    categoryCode: 'COLD-COFFEE',
  },
  {
    code: 'VANILLA-COLD-BREW',
    name: 'Vanilla Sweet Cream Cold Brew',
    description:
      'Cold Brew ủ lạnh 20 giờ thoảng hương vani, phủ lớp kem sữa vani nhà làm tan chảy mềm mịn.',
    imageUrl: '/drinks/vanilla-sweet-cream-cold-brew.png',
    priceVnd: 85000,
    status: MenuItemStatus.CON_MON,
    categoryCode: 'COLD-COFFEE',
  },
  {
    code: 'BROWN-SUGAR-SHAKEN',
    name: 'Iced Brown Sugar Oatmilk Shaken Espresso',
    description:
      'Blonde Espresso lắc tay cùng đường nâu và quế thơm, rót đầy sữa yến mạch và đá mát lạnh.',
    imageUrl: '/drinks/iced-brown-sugar-oatmilk-shaken-espresso.png',
    priceVnd: 92000,
    status: MenuItemStatus.CON_MON,
    categoryCode: 'COLD-COFFEE',
  },
  {
    code: 'ICED-CARAMEL-MACCHIATO',
    name: 'Iced Caramel Macchiato',
    description:
      'Espresso đậm vị kết hợp siro vani, sữa tươi và đá, hoàn thiện bằng lớp sốt caramel béo thơm.',
    imageUrl: '/drinks/iced-caramel-macchiato.png',
    priceVnd: 85000,
    status: MenuItemStatus.CON_MON,
    categoryCode: 'COLD-COFFEE',
  },
  {
    code: 'ICED-MATCHA-LATTE',
    name: 'Iced Matcha Latte',
    description:
      'Trà xanh matcha nghiền mịn pha cùng sữa tươi, siro cổ điển và đá viên — mát lành, thơm dịu.',
    imageUrl: '/drinks/iced-matcha-latte.png',
    priceVnd: 85000,
    status: MenuItemStatus.CON_MON,
    categoryCode: 'MATCHA',
  },
  {
    code: 'MATCHA-LATTE',
    name: 'Matcha Latte',
    description:
      'Matcha ceremonial hòa quyện sữa tươi đánh nóng mịn mượt, cân bằng vị thanh chát và ngọt dịu.',
    imageUrl: '/drinks/matcha-latte.png',
    priceVnd: 85000,
    status: MenuItemStatus.CON_MON,
    categoryCode: 'MATCHA',
  },
  {
    code: 'ICED-LAVENDER-MATCHA',
    name: 'Iced Lavender Cream Matcha',
    description:
      'Matcha thượng hạng pha sữa tươi đá lạnh, phủ lớp kem lạnh hương oải hương thanh nhã.',
    imageUrl: '/drinks/iced-lavender-cream-matcha.png',
    priceVnd: 95000,
    status: MenuItemStatus.TAM_HET,
    categoryCode: 'MATCHA',
  },
  {
    code: 'MATCHA-CREME-FRAPP',
    name: 'Matcha Crème Frappuccino®',
    description:
      'Trà xanh matcha xay nhuyễn cùng sữa tươi và đá mịn, phủ kem tươi đánh bông thơm béo.',
    imageUrl: '/drinks/matcha-creme-frappuccino.png',
    priceVnd: 95000,
    status: MenuItemStatus.CON_MON,
    categoryCode: 'MATCHA',
  },
  {
    code: 'COFFEE-FRAPP',
    name: 'Coffee Frappuccino®',
    description:
      'Cà phê rang xay nhuyễn cùng sữa và đá lạnh — thức uống đá xay kinh điển đậm vị cà phê.',
    imageUrl: '/drinks/coffee-frappuccino.png',
    priceVnd: 85000,
    status: MenuItemStatus.CON_MON,
    categoryCode: 'FRAPPUCCINO',
  },
  {
    code: 'CARAMEL-FRAPP',
    name: 'Caramel Frappuccino®',
    description:
      'Siro caramel hòa quyện cà phê, sữa và đá xay, phủ kem tươi cùng sốt caramel bơ thơm ngậy.',
    imageUrl: '/drinks/caramel-frappuccino.png',
    priceVnd: 92000,
    status: MenuItemStatus.CON_MON,
    categoryCode: 'FRAPPUCCINO',
  },
  {
    code: 'CARAMEL-RIBBON-CRUNCH',
    name: 'Caramel Ribbon Crunch Frappuccino®',
    description:
      'Cà phê caramel đá xay phân tầng cùng sốt caramel đậm, kem tươi và lớp đường caramel giòn rụm.',
    imageUrl: '/drinks/caramel-ribbon-crunch-frappuccino.png',
    priceVnd: 98000,
    status: MenuItemStatus.CON_MON,
    categoryCode: 'FRAPPUCCINO',
  },
  {
    code: 'MOCHA-COOKIE-CRUMBLE',
    name: 'Mocha Cookie Crumble Frappuccino®',
    description:
      'Cà phê Frappuccino® Roast xay cùng sốt mocha và vụn sô-cô-la, phủ kem vani và bánh quy giòn.',
    imageUrl: '/drinks/mocha-cookie-crumble-frappuccino.png',
    priceVnd: 98000,
    status: MenuItemStatus.CON_MON,
    categoryCode: 'FRAPPUCCINO',
  },
  {
    code: 'BUTTER-CROISSANT',
    name: 'Butter Croissant',
    description:
      'Bánh sừng bò bơ Pháp với nhiều lớp vỏ ngàn lớp giòn xốp, thơm ngậy mùi bơ và nướng vàng ươm.',
    imageUrl: '/bakery/butter-croissant.png',
    priceVnd: 45000,
    status: MenuItemStatus.CON_MON,
    categoryCode: 'BAKERY',
  },
  {
    code: 'CHOCOLATE-CROISSANT',
    name: 'Chocolate Croissant',
    description:
      'Hai thanh sô-cô-la đậm vị cuộn trong lớp bánh sừng bò bơ giòn tan, nướng vàng thơm lừng.',
    imageUrl: '/bakery/chocolate-croissant.png',
    priceVnd: 55000,
    status: MenuItemStatus.CON_MON,
    categoryCode: 'BAKERY',
  },
  {
    code: 'HAM-SWISS-CROISSANT',
    name: 'Ham & Swiss Croissant',
    description:
      'Thịt nguội xông khói và phô mai Thụy Sĩ tan chảy cuộn gọn trong lớp bánh croissant bơ ngàn lớp.',
    imageUrl: '/bakery/ham-swiss-croissant.png',
    priceVnd: 68000,
    status: MenuItemStatus.CON_MON,
    categoryCode: 'BAKERY',
  },
  {
    code: 'CHEESE-DANISH',
    name: 'Cheese Danish',
    description:
      'Vỏ bánh croissant bơ giòn xốp ôm trọn nhân phô mai kem mềm mịn, béo nhẹ và ấm thơm.',
    imageUrl: '/bakery/cheese-danish.png',
    priceVnd: 55000,
    status: MenuItemStatus.CON_MON,
    categoryCode: 'BAKERY',
  },
  {
    code: 'ICED-LEMON-LOAF',
    name: 'Iced Lemon Loaf',
    description:
      'Bánh bông lan bơ vị chanh vàng ẩm mềm, chua thanh dịu nhẹ, phủ lớp đường icing ngọt ngào.',
    imageUrl: '/bakery/iced-lemon-loaf.png',
    priceVnd: 58000,
    status: MenuItemStatus.CON_MON,
    categoryCode: 'BAKERY',
  },
  {
    code: 'BANANA-WALNUT-PECAN-LOAF',
    name: 'Banana, Walnut & Pecan Loaf',
    description:
      'Bánh chuối nướng ẩm mềm kết hợp hạt óc chó và hồ đào bùi thơm, đậm chất bánh nướng cổ điển.',
    imageUrl: '/bakery/banana-walnut-pecan-loaf.png',
    priceVnd: 62000,
    status: MenuItemStatus.CON_MON,
    categoryCode: 'BAKERY',
  },
  {
    code: 'CINNAMON-COFFEE-CAKE',
    name: 'Cinnamon Coffee Cake',
    description:
      'Bánh bơ mềm mịn xoắn lớp đường quế thơm nồng, hoàn thiện với lớp vụn streusel nướng giòn.',
    imageUrl: '/bakery/cinnamon-coffee-cake.png',
    priceVnd: 58000,
    status: MenuItemStatus.CON_MON,
    categoryCode: 'BAKERY',
  },
  {
    code: 'BLUEBERRY-STREUSEL-MUFFIN',
    name: 'Blueberry Streusel Muffin',
    description:
      'Bánh muffin nướng vàng thơm hương vani, đầy ắp việt quất mọng nước và phủ vụn quế giòn rụm.',
    imageUrl: '/bakery/blueberry-streusel-muffin.png',
    priceVnd: 55000,
    status: MenuItemStatus.CON_MON,
    categoryCode: 'BAKERY',
  },
];

const legacyMenuCodes = [
  'CA-PHE-SUA',
  'CA-PHE-MUOI',
  'BAC-XIU',
  'TRA-DAO',
  'TRA-VAI',
  'TRA-CHANH',
  'CHOCOLATE-DA-XAY',
];
const legacyCategoryCodes = ['CA-PHE', 'TRA', 'DA-XAY'];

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
        imageUrl: item.imageUrl,
        priceVnd: item.priceVnd,
        available,
        status: item.status,
        categoryId,
      },
      update: {
        name: item.name,
        description: item.description,
        imageUrl: item.imageUrl,
        priceVnd: item.priceVnd,
        available,
        status: item.status,
        categoryId,
      },
    });
  }

  // Safely retire legacy sample items: delete if unused, otherwise discontinue so historical orders remain intact.
  const legacyItems = await prisma.menuItem.findMany({
    where: { code: { in: legacyMenuCodes } },
    include: { _count: { select: { orderItems: true } } },
  });
  for (const legacy of legacyItems) {
    if (legacy._count.orderItems === 0) {
      await prisma.menuItem.delete({ where: { id: legacy.id } });
    } else {
      await prisma.menuItem.update({
        where: { id: legacy.id },
        data: { status: MenuItemStatus.NGUNG_BAN, available: false },
      });
    }
  }
  for (const code of legacyCategoryCodes) {
    const cat = await prisma.category.findUnique({
      where: { code },
      include: { _count: { select: { menuItems: true } } },
    });
    if (cat && cat._count.menuItems === 0) {
      await prisma.category.delete({ where: { id: cat.id } });
    }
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
      },
    });
  }

  console.log(
    `[seed] Seeded ${categories.length} categories, ${menuItems.length} menu items, ${tables.length} tables, ${staffAccounts.length} staff accounts.`,
  );
} finally {
  await prisma.$disconnect();
}
