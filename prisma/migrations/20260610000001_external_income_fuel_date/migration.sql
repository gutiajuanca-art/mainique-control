-- Add date field to FuelStockLog (nullable, existing rows get NULL)
ALTER TABLE "FuelStockLog" ADD COLUMN "date" TIMESTAMP(3);

-- Create ExternalIncome table
CREATE TABLE "ExternalIncome" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "celular" TEXT,
    "fechaElegible" TIMESTAMP(3),
    "monto" DECIMAL(10,2) NOT NULL,
    "montoPagado" DECIMAL(10,2) NOT NULL DEFAULT 0,
    "notes" TEXT,
    "createdById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "ExternalIncome_pkey" PRIMARY KEY ("id")
);

-- Create indexes
CREATE INDEX "ExternalIncome_createdAt_idx" ON "ExternalIncome"("createdAt");
CREATE INDEX "ExternalIncome_createdById_idx" ON "ExternalIncome"("createdById");

-- Add foreign key constraint
ALTER TABLE "ExternalIncome" ADD CONSTRAINT "ExternalIncome_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
