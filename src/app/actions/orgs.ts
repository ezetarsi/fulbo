"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { ORG_COLORS } from "@/lib/org-colors";

export type OrgResult = { ok: boolean; message: string; slug?: string };


function slugify(name: string) {
  return (
    name
      .normalize("NFD")
      .replace(/[̀-ͯ]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 30) || "equipo"
  );
}

/** Cualquier usuario puede crear una organización: queda como organizador. */
export async function createOrganization(input: { name: string; tagline: string; accentColor: string }): Promise<OrgResult> {
  const user = await requireUser();
  const name = String(input?.name ?? "").trim().replace(/\s+/g, " ");
  const tagline = String(input?.tagline ?? "").trim().slice(0, 60) || null;
  const accentColor = ORG_COLORS.includes(input?.accentColor as (typeof ORG_COLORS)[number]) ? input.accentColor : ORG_COLORS[0];

  if (name.length < 2 || name.length > 30) return { ok: false, message: "El nombre tiene que tener entre 2 y 30 letras." };

  // Freno simple contra abusos: hasta 10 organizaciones creadas por persona.
  const owned = await db.membership.count({ where: { personId: user.id, role: "ORGANIZER" } });
  if (owned >= 10 && !user.isSuperAdmin) return { ok: false, message: "Ya organizás 10 equipos. Es el máximo por ahora." };

  const base = slugify(name);
  let slug = base;
  for (let i = 2; await db.organization.findUnique({ where: { slug }, select: { id: true } }); i++) slug = `${base}-${i}`;

  await db.organization.create({
    data: {
      slug,
      name,
      tagline,
      accentColor,
      defenseStat: true,
      memberships: { create: { personId: user.id, role: "ORGANIZER" } },
    },
  });
  revalidatePath("/");
  return { ok: true, message: `¡${name} está lista!`, slug };
}
