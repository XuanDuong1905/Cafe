-- CreateEnum
CREATE TYPE "StaffRole" AS ENUM ('MANAGER', 'SERVER', 'BARISTA');

-- CreateEnum
CREATE TYPE "MenuItemStatus" AS ENUM ('CON_MON', 'TAM_HET', 'NGUNG_BAN');

-- CreateEnum
CREATE TYPE "TableOperationalStatus" AS ENUM ('ACTIVE', 'INACTIVE');

-- CreateEnum
CREATE TYPE "TableStatus" AS ENUM ('EMPTY', 'OCCUPIED', 'PAYMENT_PENDING');

-- CreateEnum
CREATE TYPE "SessionStatus" AS ENUM ('OPEN', 'CLOSED');

-- CreateEnum
CREATE TYPE "SessionCloseReason" AS ENUM ('PAID_IN_FULL', 'EMPTY_OR_ALL_CANCELLED');

-- CreateEnum
CREATE TYPE "OrderStatus" AS ENUM ('OPEN', 'PAYMENT_PENDING', 'PAID', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ItemStatus" AS ENUM ('CONFIRMED', 'PREPARING', 'READY', 'SERVED', 'UNAVAILABLE', 'CANCELLED');

-- CreateEnum
CREATE TYPE "ActorType" AS ENUM ('CUSTOMER', 'STAFF');

-- CreateEnum
CREATE TYPE "OrderItemAuditAction" AS ENUM ('UPDATE_QUANTITY', 'UPDATE_NOTE', 'CANCEL', 'MARK_UNAVAILABLE', 'MARK_PREPARING', 'MARK_READY', 'MARK_SERVED');

-- CreateEnum
CREATE TYPE "PaymentMethod" AS ENUM ('CASH', 'BANK_TRANSFER');

-- CreateTable: Category
CREATE TABLE "Category" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Category_code_key" ON "Category"("code");
CREATE UNIQUE INDEX "Category_name_key" ON "Category"("name");

-- AlterTable
ALTER TABLE "MenuItem"
    ADD COLUMN "description" TEXT NOT NULL DEFAULT '',
    ADD COLUMN "status" "MenuItemStatus" NOT NULL DEFAULT 'CON_MON',
    ADD COLUMN "categoryId" TEXT,
    ADD COLUMN "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;

INSERT INTO "Category" ("id", "code", "name", "sortOrder")
SELECT 'cat-default', 'KHAC', 'Khác', 99
WHERE EXISTS (SELECT 1 FROM "MenuItem" WHERE "categoryId" IS NULL)
ON CONFLICT ("code") DO NOTHING;

UPDATE "MenuItem"
SET
    "categoryId" = COALESCE("categoryId", (SELECT "id" FROM "Category" WHERE "code" = 'KHAC' LIMIT 1)),
    "status" = CASE WHEN "available" = true THEN 'CON_MON'::"MenuItemStatus" ELSE 'TAM_HET'::"MenuItemStatus" END
WHERE "categoryId" IS NULL;

ALTER TABLE "MenuItem" ALTER COLUMN "categoryId" SET NOT NULL;

CREATE INDEX "MenuItem_categoryId_status_idx" ON "MenuItem"("categoryId", "status");

ALTER TABLE "MenuItem"
    ADD CONSTRAINT "MenuItem_categoryId_fkey"
    FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- CreateTable: Table
CREATE TABLE "Table" (
    "id" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "area" TEXT NOT NULL DEFAULT 'Tầng trệt',
    "qrCode" TEXT NOT NULL,
    "operationalStatus" "TableOperationalStatus" NOT NULL DEFAULT 'ACTIVE',
    "status" "TableStatus" NOT NULL DEFAULT 'EMPTY',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Table_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Table_code_key" ON "Table"("code");
CREATE UNIQUE INDEX "Table_qrCode_key" ON "Table"("qrCode");

-- CreateTable: ServiceSession
CREATE TABLE "ServiceSession" (
    "id" TEXT NOT NULL,
    "tableId" TEXT NOT NULL,
    "status" "SessionStatus" NOT NULL DEFAULT 'OPEN',
    "openedByStaffId" TEXT NOT NULL,
    "openedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "closedByStaffId" TEXT,
    "closedAt" TIMESTAMP(3),
    "closeReason" "SessionCloseReason",

    CONSTRAINT "ServiceSession_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "ServiceSession_tableId_status_idx" ON "ServiceSession"("tableId", "status");
CREATE UNIQUE INDEX "ServiceSession_one_open_per_table_idx" ON "ServiceSession"("tableId") WHERE "status" = 'OPEN';

ALTER TABLE "ServiceSession"
    ADD CONSTRAINT "ServiceSession_tableId_fkey"
    FOREIGN KEY ("tableId") REFERENCES "Table"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- CreateTable: SessionAccess
CREATE TABLE "SessionAccess" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "token" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "revokedAt" TIMESTAMP(3),

    CONSTRAINT "SessionAccess_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "SessionAccess_token_key" ON "SessionAccess"("token");
CREATE INDEX "SessionAccess_sessionId_idx" ON "SessionAccess"("sessionId");

ALTER TABLE "SessionAccess"
    ADD CONSTRAINT "SessionAccess_sessionId_fkey"
    FOREIGN KEY ("sessionId") REFERENCES "ServiceSession"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateTable: Order
CREATE TABLE "Order" (
    "id" TEXT NOT NULL,
    "sessionId" TEXT NOT NULL,
    "tableId" TEXT NOT NULL,
    "tableCode" TEXT NOT NULL,
    "status" "OrderStatus" NOT NULL DEFAULT 'OPEN',
    "paidAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Order_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Order_sessionId_key" ON "Order"("sessionId");
CREATE INDEX "Order_tableId_status_idx" ON "Order"("tableId", "status");
CREATE INDEX "Order_createdAt_idx" ON "Order"("createdAt");
CREATE INDEX "Order_status_paidAt_idx" ON "Order"("status", "paidAt");

ALTER TABLE "Order"
    ADD CONSTRAINT "Order_sessionId_fkey"
    FOREIGN KEY ("sessionId") REFERENCES "ServiceSession"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Order"
    ADD CONSTRAINT "Order_tableId_fkey"
    FOREIGN KEY ("tableId") REFERENCES "Table"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- CreateTable: OrderItem
CREATE TABLE "OrderItem" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "menuItemId" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL CHECK ("quantity" > 0),
    "paidQuantity" INTEGER NOT NULL DEFAULT 0 CHECK ("paidQuantity" >= 0 AND "paidQuantity" <= "quantity"),
    "unitPriceVnd" INTEGER NOT NULL CHECK ("unitPriceVnd" > 0),
    "note" TEXT NOT NULL DEFAULT '',
    "status" "ItemStatus" NOT NULL DEFAULT 'CONFIRMED',
    "unavailableReason" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrderItem_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "OrderItem_orderId_status_idx" ON "OrderItem"("orderId", "status");
CREATE INDEX "OrderItem_status_createdAt_idx" ON "OrderItem"("status", "createdAt");

ALTER TABLE "OrderItem"
    ADD CONSTRAINT "OrderItem_orderId_fkey"
    FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "OrderItem"
    ADD CONSTRAINT "OrderItem_menuItemId_fkey"
    FOREIGN KEY ("menuItemId") REFERENCES "MenuItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- CreateTable: OrderItemAuditLog
CREATE TABLE "OrderItemAuditLog" (
    "id" TEXT NOT NULL,
    "orderItemId" TEXT NOT NULL,
    "actorType" "ActorType" NOT NULL,
    "actorId" TEXT NOT NULL,
    "action" "OrderItemAuditAction" NOT NULL,
    "reason" TEXT,
    "previousQuantity" INTEGER,
    "newQuantity" INTEGER,
    "previousNote" TEXT,
    "newNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "OrderItemAuditLog_pkey" PRIMARY KEY ("id")
);

CREATE INDEX "OrderItemAuditLog_orderItemId_createdAt_idx" ON "OrderItemAuditLog"("orderItemId", "createdAt");

ALTER TABLE "OrderItemAuditLog"
    ADD CONSTRAINT "OrderItemAuditLog_orderItemId_fkey"
    FOREIGN KEY ("orderItemId") REFERENCES "OrderItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- CreateTable: Invoice
CREATE TABLE "Invoice" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "idempotencyKey" TEXT,
    "paymentMethod" "PaymentMethod" NOT NULL,
    "totalVnd" INTEGER NOT NULL CHECK ("totalVnd" > 0),
    "collectedByStaffId" TEXT NOT NULL,
    "paidAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Invoice_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Invoice_idempotencyKey_key" ON "Invoice"("idempotencyKey");
CREATE INDEX "Invoice_orderId_createdAt_idx" ON "Invoice"("orderId", "createdAt");
CREATE INDEX "Invoice_paidAt_idx" ON "Invoice"("paidAt");

ALTER TABLE "Invoice"
    ADD CONSTRAINT "Invoice_orderId_fkey"
    FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- CreateTable: InvoiceAllocation
CREATE TABLE "InvoiceAllocation" (
    "id" TEXT NOT NULL,
    "invoiceId" TEXT NOT NULL,
    "orderItemId" TEXT NOT NULL,
    "quantity" INTEGER NOT NULL CHECK ("quantity" > 0),
    "unitPriceVnd" INTEGER NOT NULL CHECK ("unitPriceVnd" > 0),
    "lineTotalVnd" INTEGER NOT NULL CHECK ("lineTotalVnd" = "quantity" * "unitPriceVnd"),

    CONSTRAINT "InvoiceAllocation_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "InvoiceAllocation_invoiceId_orderItemId_key" ON "InvoiceAllocation"("invoiceId", "orderItemId");
CREATE INDEX "InvoiceAllocation_orderItemId_idx" ON "InvoiceAllocation"("orderItemId");

ALTER TABLE "InvoiceAllocation"
    ADD CONSTRAINT "InvoiceAllocation_invoiceId_fkey"
    FOREIGN KEY ("invoiceId") REFERENCES "Invoice"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "InvoiceAllocation"
    ADD CONSTRAINT "InvoiceAllocation_orderItemId_fkey"
    FOREIGN KEY ("orderItemId") REFERENCES "OrderItem"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- CreateTable: StaffAccount
CREATE TABLE "StaffAccount" (
    "id" TEXT NOT NULL,
    "username" TEXT NOT NULL,
    "passwordHash" TEXT NOT NULL,
    "fullName" TEXT NOT NULL,
    "role" "StaffRole" NOT NULL,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StaffAccount_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "StaffAccount_username_key" ON "StaffAccount"("username");

-- CreateTable: StaffSession
CREATE TABLE "StaffSession" (
    "id" TEXT NOT NULL,
    "staffId" TEXT NOT NULL,
    "tokenHash" TEXT,
    "expiresAt" TIMESTAMP(3) NOT NULL,
    "revokedAt" TIMESTAMP(3),
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "StaffSession_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "StaffSession_tokenHash_key" ON "StaffSession"("tokenHash");
CREATE INDEX "StaffSession_staffId_revokedAt_idx" ON "StaffSession"("staffId", "revokedAt");

ALTER TABLE "StaffSession"
    ADD CONSTRAINT "StaffSession_staffId_fkey"
    FOREIGN KEY ("staffId") REFERENCES "StaffAccount"("id") ON DELETE CASCADE ON UPDATE CASCADE;
