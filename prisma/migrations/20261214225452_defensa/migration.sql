-- AlterTable
ALTER TABLE "Organization" ADD COLUMN     "defenseStat" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "Vote" ADD COLUMN     "defensa" INTEGER;

-- Defensa solo en LOSPI
UPDATE "Organization" SET "defenseStat" = true WHERE "slug" = 'lospi';
