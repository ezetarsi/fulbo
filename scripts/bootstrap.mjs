// Crea las organizaciones base y el organizador principal. Es idempotente: se puede correr en cada arranque.
import { PrismaClient } from "@prisma/client";

const db = new PrismaClient();

const ORGS = [
  { slug: "sebigus", name: "SEBIGUS", tagline: "Los del laburo", accentColor: "#22d3ee" },
  { slug: "lospi", name: "LOSPI", tagline: "Los de siempre", accentColor: "#a3e635" },
];

async function main() {
  for (const org of ORGS) {
    await db.organization.upsert({ where: { slug: org.slug }, update: {}, create: org });
  }

  const dni = (process.env.ADMIN_DNI ?? "").replace(/\D/g, "");
  if (!dni) {
    console.log("[bootstrap] ADMIN_DNI vacío: no se crea organizador principal.");
    return;
  }
  const name = process.env.ADMIN_NAME || "Organizador";
  // Si ya hay un super admin (aunque haya cambiado su DNI desde el perfil), se usa ese: nunca se crea otro.
  const existing = await db.person.findFirst({ where: { isSuperAdmin: true }, orderBy: { createdAt: "asc" } });
  const admin =
    existing ??
    (await db.person.upsert({
      where: { dni },
      update: { isSuperAdmin: true },
      create: { dni, name, isSuperAdmin: true },
    }));
  const orgs = await db.organization.findMany({ where: { slug: { in: ORGS.map((o) => o.slug) } } });
  for (const org of orgs) {
    await db.membership.upsert({
      where: { personId_organizationId: { personId: admin.id, organizationId: org.id } },
      update: { role: "ORGANIZER" },
      create: { personId: admin.id, organizationId: org.id, role: "ORGANIZER" },
    });
  }
  console.log(`[bootstrap] Organizador principal listo (${name}).`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
