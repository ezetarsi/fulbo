-- AlterTable
ALTER TABLE "Person" ADD COLUMN "email" TEXT,
ADD COLUMN "phone" TEXT;

-- AlterTable
ALTER TABLE "Organization" ALTER COLUMN "defenseStat" SET DEFAULT true;

-- CreateIndex
CREATE UNIQUE INDEX "Person_email_key" ON "Person"("email");

-- CreateIndex
CREATE UNIQUE INDEX "Person_phone_key" ON "Person"("phone");

-- Defensa habilitada en todos los planteles
UPDATE "Organization" SET "defenseStat" = true;
