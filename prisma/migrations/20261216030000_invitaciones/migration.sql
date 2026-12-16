-- DNI opcional (registro por celular) y cuenta dada de alta por una organización.
ALTER TABLE "Person" ALTER COLUMN "dni" DROP NOT NULL;
ALTER TABLE "Person" ADD COLUMN "createdByOrgId" TEXT;

-- Cuentas viejas que están en una sola organización: las dio de alta esa organización.
UPDATE "Person" p SET "createdByOrgId" = m."organizationId"
FROM (SELECT "personId", MIN("organizationId") AS "organizationId" FROM "Membership" GROUP BY "personId" HAVING COUNT(*) = 1) m
WHERE p.id = m."personId" AND p."isSuperAdmin" = false;

CREATE TYPE "InvitationStatus" AS ENUM ('PENDING', 'ACCEPTED', 'DECLINED', 'CANCELLED');

CREATE TABLE "Invitation" (
    "id" TEXT NOT NULL,
    "organizationId" TEXT NOT NULL,
    "personId" TEXT NOT NULL,
    "invitedById" TEXT,
    "role" "Role" NOT NULL DEFAULT 'MEMBER',
    "status" "InvitationStatus" NOT NULL DEFAULT 'PENDING',
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "respondedAt" TIMESTAMP(3),
    CONSTRAINT "Invitation_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX "Invitation_organizationId_personId_key" ON "Invitation"("organizationId", "personId");
CREATE INDEX "Invitation_personId_status_idx" ON "Invitation"("personId", "status");

ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_organizationId_fkey" FOREIGN KEY ("organizationId") REFERENCES "Organization"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_personId_fkey" FOREIGN KEY ("personId") REFERENCES "Person"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "Invitation" ADD CONSTRAINT "Invitation_invitedById_fkey" FOREIGN KEY ("invitedById") REFERENCES "Person"("id") ON DELETE SET NULL ON UPDATE CASCADE;
