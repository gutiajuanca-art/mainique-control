-- AlterTable: columnas faltantes en Product (agregadas via db push, no capturadas en init)
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "fuelCategory" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "category" TEXT;
ALTER TABLE "Product" ADD COLUMN IF NOT EXISTS "stockQty" DECIMAL(10,2);

-- CreateTable: FuelStock (tabla completa faltante del init)
CREATE TABLE IF NOT EXISTS "FuelStock" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "gallons" DECIMAL(10,3) NOT NULL DEFAULT 0,
    "notes" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "FuelStock_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX IF NOT EXISTS "FuelStock_productId_key" ON "FuelStock"("productId");
CREATE INDEX IF NOT EXISTS "FuelStock_productId_idx" ON "FuelStock"("productId");

-- AddForeignKey (FuelStock)
ALTER TABLE "FuelStock" DROP CONSTRAINT IF EXISTS "FuelStock_productId_fkey";
ALTER TABLE "FuelStock" ADD CONSTRAINT "FuelStock_productId_fkey"
    FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "FuelStock" DROP CONSTRAINT IF EXISTS "FuelStock_createdById_fkey";
ALTER TABLE "FuelStock" ADD CONSTRAINT "FuelStock_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- CreateTable: Expense (tabla completa faltante del init)
CREATE TABLE IF NOT EXISTS "Expense" (
    "id" TEXT NOT NULL,
    "amount" DECIMAL(10,2) NOT NULL,
    "description" TEXT NOT NULL,
    "date" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expenseType" TEXT NOT NULL DEFAULT 'DINERO',
    "gallons" DECIMAL(10,3),
    "productId" TEXT,
    "notes" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "Expense_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX IF NOT EXISTS "Expense_date_idx" ON "Expense"("date");
CREATE INDEX IF NOT EXISTS "Expense_createdById_idx" ON "Expense"("createdById");

-- AddForeignKey (Expense)
ALTER TABLE "Expense" DROP CONSTRAINT IF EXISTS "Expense_createdById_fkey";
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_createdById_fkey"
    FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

ALTER TABLE "Expense" DROP CONSTRAINT IF EXISTS "Expense_productId_fkey";
ALTER TABLE "Expense" ADD CONSTRAINT "Expense_productId_fkey"
    FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE SET NULL ON UPDATE CASCADE;
