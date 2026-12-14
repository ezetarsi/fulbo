"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireOrganizer } from "@/lib/auth";
import { isValidDni, normalizeDni } from "@/lib/format";

export type AdminResult = { ok: boolean; message: string };

/** Invita un DNI a la organización. Si la persona ya existe (por ejemplo, está en otra orga), la reutiliza. */
export async function addMember(slug: string, _prev: AdminResult | null, form: FormData): Promise<AdminResult> {
  const { org } = await requireOrganizer(slug);
  const dni = normalizeDni(String(form.get("dni") ?? ""));
  const name = String(form.get("name") ?? "").trim().replace(/\s+/g, " ");
  const role = form.get("role") === "ORGANIZER" ? "ORGANIZER" : "MEMBER";

  if (!isValidDni(dni)) return { ok: false, message: "El DNI tiene que tener entre 6 y 9 números." };
  if (name.length < 2 || name.length > 60) return { ok: false, message: "Poné un nombre (2 a 60 caracteres)." };

  const person = await db.person.upsert({ where: { dni }, update: {}, create: { dni, name } });
  const existing = await db.membership.findUnique({
    where: { personId_organizationId: { personId: person.id, organizationId: org.id } },
  });
  if (existing) return { ok: false, message: `${person.name} ya está en ${org.name}.` };

  await db.membership.create({ data: { personId: person.id, organizationId: org.id, role } });
  revalidatePath(`/o/${slug}`, "layout");
  return { ok: true, message: `${person.name} ya puede entrar con su DNI.` };
}

async function membershipInOrg(slug: string, membershipId: string) {
  const ctx = await requireOrganizer(slug);
  const m = await db.membership.findFirst({
    where: { id: membershipId, organizationId: ctx.org.id },
    include: { person: true },
  });
  if (!m) throw new Error("Jugador no encontrado");
  return { ...ctx, target: m };
}

export async function removeMember(slug: string, membershipId: string): Promise<AdminResult> {
  const { target, user } = await membershipInOrg(slug, membershipId);
  if (target.personId === user.id) return { ok: false, message: "No te podés sacar a vos mismo." };
  await db.membership.delete({ where: { id: target.id } });
  revalidatePath(`/o/${slug}`, "layout");
  return { ok: true, message: `${target.person.name} salió de la organización.` };
}

export async function resetPin(slug: string, membershipId: string): Promise<AdminResult> {
  const { target } = await membershipInOrg(slug, membershipId);
  await db.person.update({
    where: { id: target.personId },
    data: { pinHash: null, failedAttempts: 0, lockedUntil: null },
  });
  revalidatePath(`/o/${slug}`, "layout");
  return { ok: true, message: `${target.person.name} va a elegir un PIN nuevo la próxima vez que entre.` };
}

export async function toggleRole(slug: string, membershipId: string): Promise<AdminResult> {
  const { target, user } = await membershipInOrg(slug, membershipId);
  if (target.personId === user.id) return { ok: false, message: "No podés cambiar tu propio rol." };
  const role = target.role === "ORGANIZER" ? "MEMBER" : "ORGANIZER";
  await db.membership.update({ where: { id: target.id }, data: { role } });
  revalidatePath(`/o/${slug}`, "layout");
  return {
    ok: true,
    message: role === "ORGANIZER" ? `${target.person.name} ahora es organizador.` : `${target.person.name} ahora es jugador.`,
  };
}
