ALTER TABLE "Client" ADD COLUMN IF NOT EXISTS "clientType" TEXT NOT NULL DEFAULT 'persona';

-- Set entidad for clients that have RUC
UPDATE "Client" SET "clientType" = 'entidad' WHERE ruc IS NOT NULL AND ruc != '';
