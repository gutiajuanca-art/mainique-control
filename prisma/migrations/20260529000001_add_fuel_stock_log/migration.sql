-- CreateTable
CREATE TABLE "FuelStockLog" (
    "id" TEXT NOT NULL,
    "productId" TEXT NOT NULL,
    "gallonsBefore" DECIMAL(10,3) NOT NULL,
    "gallonsAfter" DECIMAL(10,3) NOT NULL,
    "delta" DECIMAL(10,3) NOT NULL,
    "notes" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "FuelStockLog_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "FuelStockLog_productId_idx" ON "FuelStockLog"("productId");

-- CreateIndex
CREATE INDEX "FuelStockLog_createdAt_idx" ON "FuelStockLog"("createdAt");

-- AddForeignKey
ALTER TABLE "FuelStockLog" ADD CONSTRAINT "FuelStockLog_productId_fkey" FOREIGN KEY ("productId") REFERENCES "Product"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "FuelStockLog" ADD CONSTRAINT "FuelStockLog_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
