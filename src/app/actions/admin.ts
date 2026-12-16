"use server";

import { randomInt } from "node:crypto";
import bcrypt from "bcryptjs";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireOrganizer } from "@/lib/auth";
import { firstName, identifierWhere, parseIdentifier } from "@/lib/format";
import { notify } from "@/lib/notify";
import { deletePlayerPhoto, savePlayerPhoto } from "@/lib/photos";

export type AdminResult = { ok: boolean; message: string };

function readProfile(form: FormData) {
  const name = String(form.get("name") ?? "").trim().replace(/\s+/g, " ");
  const nickname = String(form.get("nickname") ?? "").trim().replace(/\s+/g, " ") || null;
  const photo = form.get("photo");
  const removePhoto = form.get("removePhoto") === "1";
  return { name, nickname, photo: photo instanceof File && photo.size > 0 ? photo : null, removePhoto };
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

/**
 * Convoca por DNI o celular. Si la persona ya tiene cuenta, le deja una invitación para aceptar.
 * Si no existe, la registra (sin PIN) con la invitación pendiente. La membresía nace al aceptar.
 */
export async function addMember(slug: string, form: FormData): Promise<AdminResult> {
  const { org, user, isMainOrganizer } = await requireOrganizer(slug);
  if (form.get("role") === "ASSISTANT" && !isMainOrganizer) return { ok: false, message: "Solo el organizador designa ayudantes." };
  const role = form.get("role") === "ASSISTANT" ? "ASSISTANT" : "MEMBER";
  const id = parseIdentifier(String(form.get("identifier") ?? form.get("dni") ?? ""));
  if (!id) return { ok: false, message: "Poné un DNI (6 a 9 números) o un celular con característica (10 números)." };
  const what = id.kind === "dni" ? "DNI" : "celular";

  const existing = await db.person.findUnique({
    where: identifierWhere(id) as { dni: string } | { phone: string },
    include: {
      memberships: { where: { organizationId: org.id } },
      invitations: { where: { organizationId: org.id } },
    },
  });

  if (existing) {
    if (existing.memberships.length) return { ok: false, message: `${existing.name} ya está en ${org.name}.` };
    const prev = existing.invitations[0];
    if (prev?.status === "PENDING") return { ok: false, message: `Ese ${what} ya tiene una invitación pendiente.` };
    // Ya tiene cuenta: no se le toca ningún dato, solo se lo invita.
    await db.invitation.upsert({
      where: { organizationId_personId: { organizationId: org.id, personId: existing.id } },
      create: { organizationId: org.id, personId: existing.id, invitedById: user.id, role },
      update: { status: "PENDING", role, invitedById: user.id, createdAt: new Date(), respondedAt: null },
    });
    await notifyInvite(existing.id, org, user, role);
    revalidatePath(`/o/${slug}`, "layout");
    // No se muestra el nombre: saber un DNI no alcanza para averiguar de quién es.
    return { ok: true, message: `Ese ${what} ya tiene cuenta: le mandamos la invitación. Cuando la acepte, aparece en el plantel.` };
  }

  const profile = readProfile(form);
  if (!profile.name) return { ok: false, message: `No hay nadie con ese ${what}. Poné su nombre para registrarlo.` };
  const invalid = validateProfile(profile);
  if (invalid) return { ok: false, message: invalid };

  const person = await db.person.create({
    data: {
      ...(id.kind === "dni" ? { dni: id.dni } : { phone: id.phone }),
      name: profile.name,
      nickname: profile.nickname,
      createdByOrgId: org.id,
    },
  });
  try {
    const photoUrl = await applyPhoto(person.id, { ...profile, removePhoto: false });
    if (photoUrl) await db.person.update({ where: { id: person.id }, data: { photoUrl } });
  } catch (e) {
    await db.person.delete({ where: { id: person.id } });
    return { ok: false, message: (e as Error).message };
  }
  await db.invitation.create({ data: { organizationId: org.id, personId: person.id, invitedById: user.id, role } });
  await notifyInvite(person.id, org, user, role);
  revalidatePath(`/o/${slug}`, "layout");
  return {
    ok: true,
    message: `${person.name} quedó registrado. Entra con su ${what}, elige su PIN y acepta la invitación.`,
  };
}

async function notifyInvite(
  personId: string,
  org: { id: string; name: string },
  by: { name: string; nickname: string | null },
  role: "ASSISTANT" | "MEMBER",
) {
  await notify([personId], {
    kind: "INVITATION",
    organizationId: org.id,
    title: `📩 Te convocaron a ${org.name}`,
    body: `${by.nickname?.trim() || firstName(by.name)} te invita${role === "ASSISTANT" ? " como ayudante" : ""}. Aceptá para sumarte al plantel.`,
    url: "/?elegir=1",
  });
}

/** Cancela una invitación pendiente. */
export async function cancelInvitation(slug: string, invitationId: string): Promise<AdminResult> {
  const { org } = await requireOrganizer(slug);
  const inv = await db.invitation.findFirst({
    where: { id: invitationId, organizationId: org.id, status: { in: ["PENDING", "DECLINED"] } },
    include: { person: { select: { name: true, createdByOrgId: true } } },
  });
  if (!inv) return { ok: false, message: "Esa invitación ya no está pendiente." };
  await db.invitation.update({ where: { id: inv.id }, data: { status: "CANCELLED", respondedAt: new Date() } });
  revalidatePath(`/o/${slug}`, "layout");
  // De una cuenta que no dio de alta esta orga no se revela el nombre.
  const who = inv.person.createdByOrgId === org.id ? ` de ${inv.person.name}` : "";
  return { ok: true, message: `Cancelaste la invitación${who}.` };
}

/** Edita nombre, apodo, posición y foto de un jugador de la organización. */
export async function updatePlayer(slug: string, membershipId: string, form: FormData): Promise<AdminResult> {
  const ctx = await membershipInOrg(slug, membershipId);
  const { target } = ctx;
  if (target.personId !== ctx.user.id && !(await controlsPerson(ctx, target.personId, { requireMain: false }))) {
    return {
      ok: false,
      message: `Los datos de ${target.person.name} los cambia él desde su perfil (no los dio de alta esta organización, o está en otra).`,
    };
  }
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
      ...(photoUrl !== undefined ? { photoUrl } : {}),
    },
  });
  revalidatePath(`/o/${slug}`, "layout");
  revalidatePath("/");
  return { ok: true, message: `Listo, guardé los cambios de ${profile.name}.` };
}

/**
 * ¿Puede este organizador tocar la cuenta de la persona (resetear PIN, editar nombre, apodo o foto)?
 * Los datos y el PIN son globales, así que solo si esta orga dio de alta la cuenta y la persona pertenece
 * únicamente a esta orga como jugador.
 * Si está en otra orga, es organizador o ayudante, o es el super admin, solo el super admin puede.
 */
async function controlsPerson(
  ctx: { user: { isSuperAdmin: boolean }; org: { id: string }; isMainOrganizer: boolean },
  personId: string,
  { requireMain }: { requireMain: boolean },
) {
  if (ctx.user.isSuperAdmin) return true;
  if (requireMain && !ctx.isMainOrganizer) return false;
  const person = await db.person.findUnique({
    where: { id: personId },
    select: { isSuperAdmin: true, createdByOrgId: true, memberships: { select: { organizationId: true, role: true } } },
  });
  if (!person || person.isSuperAdmin) return false;
  // Solo la organización que dio de alta la cuenta; quien se registró solo depende únicamente del super admin.
  if (person.createdByOrgId !== ctx.org.id) return false;
  return person.memberships.every((m) => m.organizationId === ctx.org.id && m.role === "MEMBER");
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
  const { target, user, isMainOrganizer } = await membershipInOrg(slug, membershipId);
  if (target.personId === user.id) return { ok: false, message: "No te podés sacar a vos mismo." };
  if (target.role === "ORGANIZER" && !isMainOrganizer) return { ok: false, message: "Un ayudante no puede sacar al organizador." };
  await db.membership.delete({ where: { id: target.id } });
  revalidatePath(`/o/${slug}`, "layout");
  return { ok: true, message: `${target.person.name} salió de la organización.` };
}

export async function resetPin(slug: string, membershipId: string): Promise<AdminResult> {
  const ctx = await membershipInOrg(slug, membershipId);
  const { target } = ctx;
  if (target.personId === ctx.user.id) return { ok: false, message: "Tu PIN lo cambiás desde tu perfil." };
  if (!(await controlsPerson(ctx, target.personId, { requireMain: true }))) {
    return { ok: false, message: `No podés resetear el PIN de ${target.person.name}. Pedíselo al super admin.` };
  }
  // Un organizador o ayudante sin PIN no puede elegir uno solo (sería reclamable sabiendo el DNI):
  // en ese caso el super admin le genera un PIN temporal para pasárselo en persona.
  const elevated = await db.membership.count({ where: { personId: target.personId, role: { not: "MEMBER" } } });
  if (elevated > 0) {
    const temp = String(randomInt(0, 10000)).padStart(4, "0");
    await db.person.update({
      where: { id: target.personId },
      data: { pinHash: await bcrypt.hash(temp, 10), failedAttempts: 0, lockedUntil: null },
    });
    return { ok: true, message: `PIN temporal de ${target.person.name}: ${temp}. Pasáselo y que lo cambie desde su perfil.` };
  }
  await db.person.update({
    where: { id: target.personId },
    data: { pinHash: null, failedAttempts: 0, lockedUntil: null },
  });
  revalidatePath(`/o/${slug}`, "layout");
  return { ok: true, message: `${target.person.name} va a elegir un PIN nuevo la próxima vez que entre.` };
}

/** Anula (o vuelve a contar) los votos que dio un jugador. No se borran: dejan de pesar en los promedios. */
export async function toggleIgnoreVotes(slug: string, membershipId: string): Promise<AdminResult> {
  const { target, isMainOrganizer } = await membershipInOrg(slug, membershipId);
  if (target.role === "ORGANIZER" && !isMainOrganizer) return { ok: false, message: "Un ayudante no puede anular los votos del organizador." };
  const votesIgnored = !target.votesIgnored;
  await db.membership.update({ where: { id: target.id }, data: { votesIgnored } });
  revalidatePath(`/o/${slug}`, "layout");
  return {
    ok: true,
    message: votesIgnored ? `Los votos de ${target.person.name} ya no cuentan.` : `Los votos de ${target.person.name} vuelven a contar.`,
  };
}

const ROLE_NAMES = { ORGANIZER: "organizador", ASSISTANT: "ayudante", MEMBER: "jugador" } as const;

/** Cambia el rol. Organizadores: ayudante o jugador. El super admin además puede nombrar organizadores. */
export async function setRole(slug: string, membershipId: string, role: "ORGANIZER" | "ASSISTANT" | "MEMBER"): Promise<AdminResult> {
  const { target, user, isMainOrganizer } = await membershipInOrg(slug, membershipId);
  if (!isMainOrganizer) return { ok: false, message: "Solo el organizador designa ayudantes." };
  if (!(role in ROLE_NAMES)) return { ok: false, message: "Rol inválido." };
  if (target.personId === user.id) return { ok: false, message: "No podés cambiar tu propio rol." };
  if (role !== "MEMBER" && !target.person.pinHash) {
    return { ok: false, message: `${target.person.name} todavía no eligió su PIN. Cuando entre por primera vez, lo podés hacer ayudante.` };
  }
  if ((role === "ORGANIZER" || target.role === "ORGANIZER") && !user.isSuperAdmin) {
    return { ok: false, message: "Solo el super admin cambia organizadores." };
  }
  await db.membership.update({ where: { id: target.id }, data: { role } });
  revalidatePath(`/o/${slug}`, "layout");
  return { ok: true, message: `${target.person.name} ahora es ${ROLE_NAMES[role]}.` };
}

/** Activa o apaga los avisos de votos todo 1 o todo 10 del plantel. */
export async function setVoteAlerts(slug: string, enabled: boolean): Promise<AdminResult> {
  const { org } = await requireOrganizer(slug);
  await db.organization.update({ where: { id: org.id }, data: { voteAlerts: Boolean(enabled) } });
  revalidatePath(`/o/${slug}`, "layout");
  return { ok: true, message: enabled ? "Te vamos a avisar de los votos todo 1 o todo 10." : "Avisos de votos apagados." };
}

/** Revisa un voto extremo: anularlo (deja de contar) o dejar que cuente. */
export async function reviewVote(slug: string, voteId: string, annul: boolean): Promise<AdminResult> {
  const { org, isMainOrganizer } = await requireOrganizer(slug);
  if (annul && !isMainOrganizer) {
    const vote = await db.vote.findFirst({ where: { id: voteId, voter: { organizationId: org.id } }, select: { voter: { select: { role: true } } } });
    if (vote?.voter.role === "ORGANIZER") return { ok: false, message: "Un ayudante no puede anular los votos del organizador." };
  }
  const res = await db.vote.updateMany({
    where: { id: voteId, voter: { organizationId: org.id } },
    data: { alertReviewed: true, ...(annul ? { ignored: true } : {}) },
  });
  if (res.count === 0) return { ok: false, message: "Ese voto ya no existe." };
  revalidatePath(`/o/${slug}`, "layout");
  revalidatePath("/");
  return { ok: true, message: annul ? "Voto anulado: ya no cuenta en el promedio." : "Listo, ese voto cuenta." };
}
