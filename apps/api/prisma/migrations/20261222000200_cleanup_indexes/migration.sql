-- Add indexes to support periodic cleanup of expired sessions and old service receipts
CREATE INDEX IF NOT EXISTS "StaffSession_expiresAt_idx" ON "StaffSession"("expiresAt");
CREATE INDEX IF NOT EXISTS "ServiceReceipt_createdAt_idx" ON "ServiceReceipt"("createdAt");
