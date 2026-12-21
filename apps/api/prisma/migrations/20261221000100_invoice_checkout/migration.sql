CREATE TYPE "InvoiceCheckoutStatus" AS ENUM ('PENDING', 'CANCELLED', 'PAID');

CREATE TABLE "InvoiceCheckout" (
    "id" TEXT NOT NULL,
    "orderId" TEXT NOT NULL,
    "status" "InvoiceCheckoutStatus" NOT NULL DEFAULT 'PENDING',
    "totalVnd" INTEGER NOT NULL,
    "allocations" JSONB NOT NULL,
    "createdByStaffId" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "reason" TEXT,
    "cancelledAt" TIMESTAMP(3),
    "cancelledByStaffId" TEXT,
    CONSTRAINT "InvoiceCheckout_pkey" PRIMARY KEY ("id"),
    CONSTRAINT "InvoiceCheckout_orderId_fkey" FOREIGN KEY ("orderId") REFERENCES "Order"("id") ON DELETE CASCADE ON UPDATE CASCADE
);

CREATE INDEX "InvoiceCheckout_orderId_createdAt_idx" ON "InvoiceCheckout"("orderId", "createdAt");
CREATE UNIQUE INDEX "InvoiceCheckout_one_pending_per_order" ON "InvoiceCheckout"("orderId") WHERE "status" = 'PENDING';
