-- Add optional product image URL to menu items
ALTER TABLE "MenuItem" ADD COLUMN IF NOT EXISTS "imageUrl" TEXT;
