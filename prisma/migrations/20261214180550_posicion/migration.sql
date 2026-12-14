-- CreateEnum
CREATE TYPE "Position" AS ENUM ('ARQ', 'DEF', 'MED', 'DEL');

-- AlterTable
ALTER TABLE "Person" ADD COLUMN     "position" "Position";
