-- Add discount to Sale
ALTER TABLE "Sale" ADD COLUMN "discount" DECIMAL(10,2) NOT NULL DEFAULT 0;

-- Add inputMode to SaleItem to track how fuel was entered (soles or gallons)
ALTER TABLE "SaleItem" ADD COLUMN "inputMode" TEXT NOT NULL DEFAULT 'gallons';
