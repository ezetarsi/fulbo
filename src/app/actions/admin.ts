"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireOrganizer } from "@/lib/auth";
import { isValidDni, normalizeDni } from "@/lib/format";
import { parsePosition } from "@/lib/positions";
import { deletePlayerPhoto, savePlayerPhoto } from "@/lib/photos";

export type AdminResult = { ok: boolean; message: string };

function readProfile(form: FormData) {
  const name = String(form.get("name") ?? "").trim().replace(/\s+/g, " ");
  const nickname = String(form.get("nickname") ?? "").trim().replace(/\s+/g, " ") || null;
  const position = parsePosition(form.get("position"));
  const photo = form.get("photo");
  const removePhoto = form.get("removePhoto") === "1";
  return { name, nickname, position, photo: photo instanceof File && photo.size > 0 ? photo : null, removePhoto };
}

function validateProfile(p: ReturnType<typeof readProfile>): string | null {
  if (p.name.length < 2 || p.name.length > 60) return "Poné un nombre (2 a 60 caracteres).";
  if (p.nickname && p.nickname.length > 16) return "El apodo puede tener hasta 16 caracteres.";
  return null;
}

async function applyPhoto(personId: string, p: ReturnType<typeof readProfile>) {
  if (p.photo) return savePlayerPhoto(personId, p.photo);
  if (p.removePhoto) {
    await deletePlayerPhoto(personId);
    return null;
  }
  return undefined; // sin cambios
}

/** Convoca un DNI a la organización. Si la persona ya existe (por ejemplo, está en otra orga), la reutiliza. */
export async function addMember(slug: string, form: FormData): Promise<AdminResult> {
  const { org } = await requireOrganizer(slug);
  const dni = normalizeDni(String(form.get("dni") ?? ""));
  const role = form.get("role") === "ORGANIZER" ? "ORGANIZER" : "MEMBER";
  const profile = readProfile(form);

  if (!isValidDni(dni)) return { ok: false, message: "El DNI tiene que tener entre 6 y 9 números." };
  const invalid = validateProfile(profile);
  if (invalid) return { ok: false, message: invalid };

  const existing = await db.person.findUnique({
    where: { dni },
    include: { memberships: { where: { organizationId: org.id } } },
  });
  if (existing?.memberships.length) return { ok: false, message: `${existing.name} ya está en ${org.name}.` };

  // Si ya existía (está en otra orga) no le pisamos los datos, salvo que se cargue foto nueva.
  const person =
    existing ??
    (await db.person.create({
      data: { dni, name: profile.name, nickname: profile.nickname, position: profile.position },
    }));

  try {
    const photoUrl = await applyPhoto(person.id, { ...profile, removePhoto: false });
    if (photoUrl) await db.person.update({ where: { id: person.id }, data: { photoUrl } });
  } catch (e) {
    if (!existing) await db.person.delete({ where: { id: person.id } });
    return { ok: false, message: (e as Error).message };
  }

  await db.membership.create({ data: { personId: person.id, organizationId: org.id, role } });
  revalidatePath(`/o/${slug}`, "layout");
  return {
    ok: true,
    message: existing
      ? `${existing.name} ya estaba en otra organización: ahora también está en ${org.name}.`
      : `${person.name} ya puede entrar con su DNI.`,
  };
}

/** Edita nombre, apodo, posición y foto de un jugador de la organización. */
export async function updatePlayer(slug: string, membershipId: string, form: FormData): Promise<AdminResult> {
  const { target } = await membershipInOrg(slug, membershipId);
  const profile = readProfile(form);
  const invalid = validateProfile(profile);
  if (invalid) return { ok: false, message: invalid };

  let photoUrl: string | null | undefined;
  try {
    photoUrl = await applyPhoto(target.personId, profile);
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }

  await db.person.update({
    where: { id: target.personId },
    data: {
      name: profile.name,
      nickname: profile.nickname,
      position: profile.position,
      ...(photoUrl !== undefined ? { photoUrl } : {}),
    },
  });
  revalidatePath(`/o/${slug}`, "layout");
  revalidatePath("/");
  return { ok: true, message: `Listo, guardé los cambios de ${profile.name}.` };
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

/** Anula (o vuelve a contar) los votos que dio un jugador. No se borran: dejan de pesar en los promedios. */
export async function toggleIgnoreVotes(slug: string, membershipId: string): Promise<AdminResult> {
  const { target } = await membershipInOrg(slug, membershipId);
  const votesIgnored = !target.votesIgnored;
  await db.membership.update({ where: { id: target.id }, data: { votesIgnored } });
  revalidatePath(`/o/${slug}`, "layout");
  return {
    ok: true,
    message: votesIgnored ? `Los votos de ${target.person.name} ya no cuentan.` : `Los votos de ${target.person.name} vuelven a contar.`,
  };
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
