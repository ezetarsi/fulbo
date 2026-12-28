"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireMembership, requireOrganizer } from "@/lib/auth";
import { ratingsForOrg, overall } from "@/lib/stats";
import { balanceTeams } from "@/lib/teams";
import { mvpWindow } from "@/lib/mvp";
import { notify } from "@/lib/notify";
import { deleteVideoFiles } from "@/lib/videos";
import { formatMatchDate, formatTime } from "@/lib/datetime";

export type MatchResult = { ok: boolean; message: string };

const MIN_PLAYERS = 4;
const MAX_PLAYERS = 22;

function refresh(slug: string) {
  revalidatePath(`/o/${slug}`, "layout");
}

/** Crea un partido (solo organizadores). startsAt llega en ISO desde el navegador. */
export async function createMatch(slug: string, form: FormData): Promise<MatchResult> {
  const { org, membership } = await requireOrganizer(slug);
  const startsAt = new Date(String(form.get("startsAt") ?? ""));
  const location = String(form.get("location") ?? "").trim().slice(0, 80) || null;
  const address = String(form.get("address") ?? "").trim().slice(0, 160) || null;
  const maxPlayers = Number(form.get("maxPlayers"));
  const joinMe = form.get("joinMe") === "1";

  if (Number.isNaN(startsAt.getTime())) return { ok: false, message: "Elegí día y horario." };
  if (startsAt.getTime() < Date.now() - 60 * 60 * 1000) return { ok: false, message: "La fecha ya pasó." };
  if (!Number.isInteger(maxPlayers) || maxPlayers < MIN_PLAYERS || maxPlayers > MAX_PLAYERS) {
    return { ok: false, message: `El cupo va de ${MIN_PLAYERS} a ${MAX_PLAYERS} jugadores.` };
  }

  const match = await db.match.create({
    data: {
      organizationId: org.id,
      startsAt,
      location,
      address,
      maxPlayers,
      createdById: membership?.id ?? null,
      signups: joinMe && membership ? { create: { membershipId: membership.id } } : undefined,
    },
  });
  const members = await db.membership.findMany({ where: { organizationId: org.id }, select: { personId: true } });
  const place = location ? ` en ${location}` : "";
  await notify(
    members.map((m) => m.personId).filter((id) => id !== membership?.personId),
    {
      kind: "MATCH_NEW",
      organizationId: org.id,
      title: `⚽ Partido nuevo en ${org.name}`,
      body: `${formatMatchDate(startsAt)}, ${formatTime(startsAt)} h${place}. ¿Te anotás?`,
      url: `/o/${slug}/partidos/${match.id}`,
    },
  );
  refresh(slug);
  redirect(`/o/${slug}/partidos/${match.id}`);
}

/** Cambia el lugar y la dirección de un partido (solo organizadores). */
export async function updateMatchPlace(slug: string, matchId: string, location: string, address: string): Promise<MatchResult> {
  const { org } = await requireOrganizer(slug);
  const res = await db.match.updateMany({
    where: { id: matchId, organizationId: org.id },
    data: { location: location.trim().slice(0, 80) || null, address: address.trim().slice(0, 160) || null },
  });
  if (res.count === 0) return { ok: false, message: "Partido no encontrado." };
  refresh(slug);
  return { ok: true, message: "Lugar actualizado." };
}

async function matchInOrg(slug: string, matchId: string) {
  const ctx = await requireMembership(slug);
  const match = await db.match.findFirst({
    where: { id: matchId, organizationId: ctx.org.id },
    include: { _count: { select: { signups: true } } },
  });
  if (!match) throw new Error("Partido no encontrado");
  return { ...ctx, match };
}

/** Si cambia la lista después del sorteo, los equipos quedan sin efecto. */
async function resetDraw(matchId: string) {
  await db.$transaction([
    db.matchSignup.updateMany({ where: { matchId }, data: { team: null } }),
    db.match.update({ where: { id: matchId }, data: { drawnAt: null, goalsA: null, goalsB: null } }),
  ]);
}

/** El jugador logueado se anota o se baja. */
export async function toggleMySignup(slug: string, matchId: string): Promise<MatchResult> {
  const { match, membership } = await matchInOrg(slug, matchId);
  if (!membership) return { ok: false, message: "Solo los jugadores de la organización se pueden anotar." };
  return toggle(slug, match, membership.id, true);
}

/** El organizador anota o baja a otro jugador. */
export async function toggleSignupFor(slug: string, matchId: string, membershipId: string): Promise<MatchResult> {
  const { match, isOrganizer, org } = await matchInOrg(slug, matchId);
  if (!isOrganizer) return { ok: false, message: "Solo el organizador puede anotar a otros." };
  const target = await db.membership.findFirst({ where: { id: membershipId, organizationId: org.id } });
  if (!target) return { ok: false, message: "Ese jugador no está en la organización." };
  return toggle(slug, match, membershipId, false);
}

async function toggle(
  slug: string,
  match: { id: string; startsAt: Date; maxPlayers: number; _count: { signups: number } },
  membershipId: string,
  self: boolean,
): Promise<MatchResult> {
  if (match.startsAt.getTime() < Date.now() - 3 * 60 * 60 * 1000) return { ok: false, message: "Ese partido ya se jugó." };
  const existing = await db.matchSignup.findUnique({ where: { matchId_membershipId: { matchId: match.id, membershipId } } });
  if (existing) {
    await db.matchSignup.delete({ where: { id: existing.id } });
    await resetDraw(match.id);
    refresh(slug);
    return { ok: true, message: self ? "Te bajaste del partido." : "Lo bajé del partido." };
  }
  if (match._count.signups >= match.maxPlayers) return { ok: false, message: "El cupo está completo." };
  await db.matchSignup.create({ data: { matchId: match.id, membershipId } });
  await resetDraw(match.id);
  refresh(slug);
  return { ok: true, message: self ? "¡Estás adentro! ⚽" : "Lo anoté al partido." };
}

/** Arma (o vuelve a armar) dos equipos parejos según el promedio de votos de cada anotado. */
export async function drawTeams(slug: string, matchId: string): Promise<MatchResult> {
  const { match, isOrganizer, org } = await matchInOrg(slug, matchId);
  if (!isOrganizer) return { ok: false, message: "Solo el organizador arma los equipos." };
  const signups = await db.matchSignup.findMany({ where: { matchId: match.id } });
  if (signups.length < MIN_PLAYERS) return { ok: false, message: `Hacen falta al menos ${MIN_PLAYERS} anotados.` };

  const ratings = await ratingsForOrg(org.id);
  const known = signups.map((s) => ratings.get(s.membershipId)?.stats).filter(Boolean).map((st) => overall(st!));
  // Sin votos todavía: le damos el promedio del grupo para no desbalancear.
  const fallback = known.length ? known.reduce((a, b) => a + b, 0) / known.length : 5;
  const players = signups.map((s) => {
    const st = ratings.get(s.membershipId)?.stats;
    return { id: s.id, score: st ? overall(st) : fallback };
  });

  const split = balanceTeams(players);
  await db.$transaction([
    db.matchSignup.updateMany({ where: { id: { in: split.a } }, data: { team: 0 } }),
    db.matchSignup.updateMany({ where: { id: { in: split.b } }, data: { team: 1 } }),
    db.match.update({ where: { id: match.id }, data: { drawnAt: new Date(), goalsA: null, goalsB: null } }),
  ]);
  refresh(slug);
  return { ok: true, message: "¡Equipos armados!" };
}

/** Carga (o borra, con null) el resultado. Solo organizadores, con equipos armados y el partido ya empezado. */
export async function setResult(slug: string, matchId: string, goalsA: number | null, goalsB: number | null): Promise<MatchResult> {
  const { match, isOrganizer } = await matchInOrg(slug, matchId);
  if (!isOrganizer) return { ok: false, message: "Solo el organizador carga el resultado." };
  if (!match.drawnAt) return { ok: false, message: "Primero armá los equipos." };
  if (match.startsAt.getTime() > Date.now()) return { ok: false, message: "El resultado se carga cuando empieza el partido." };
  const clear = goalsA === null || goalsB === null;
  const valid = (g: number | null) => g !== null && Number.isInteger(g) && g >= 0 && g <= 99;
  if (!clear && (!valid(goalsA) || !valid(goalsB))) return { ok: false, message: "Los goles van de 0 a 99." };
  await db.match.update({ where: { id: match.id }, data: clear ? { goalsA: null, goalsB: null } : { goalsA, goalsB } });
  refresh(slug);
  return { ok: true, message: clear ? "Resultado borrado." : "¡Resultado cargado!" };
}

export async function deleteMatch(slug: string, matchId: string): Promise<MatchResult> {
  const { match, isOrganizer } = await matchInOrg(slug, matchId);
  if (!isOrganizer) return { ok: false, message: "Solo el organizador puede borrar el partido." };
  const videos = await db.matchVideo.findMany({ where: { matchId: match.id }, select: { id: true } });
  await db.match.delete({ where: { id: match.id } });
  await Promise.all(videos.map((v) => deleteVideoFiles(v.id)));
  refresh(slug);
  redirect(`/o/${slug}/partidos`);
}

/** Voto al MVP: solo participantes, a otro participante, dentro de la ventana de votación. Se puede cambiar. */
export async function voteMvp(slug: string, matchId: string, targetId: string): Promise<MatchResult> {
  const { match, membership } = await matchInOrg(slug, matchId);
  if (!membership) return { ok: false, message: "Solo los que jugaron votan el MVP." };
  const window = mvpWindow(match.startsAt);
  if (window === "not_started") return { ok: false, message: "El MVP se vota cuando empieza el partido." };
  if (window === "closed") return { ok: false, message: "La votación del MVP ya cerró." };
  if (targetId === membership.id) return { ok: false, message: "No te podés votar como MVP." };

  const signups = await db.matchSignup.findMany({
    where: { matchId: match.id, membershipId: { in: [membership.id, targetId] } },
    select: { membershipId: true },
  });
  const ids = new Set(signups.map((s) => s.membershipId));
  if (!ids.has(membership.id)) return { ok: false, message: "Solo los que jugaron votan el MVP." };
  if (!ids.has(targetId)) return { ok: false, message: "Ese jugador no jugó este partido." };

  await db.mvpVote.upsert({
    where: { matchId_voterId: { matchId: match.id, voterId: membership.id } },
    create: { matchId: match.id, voterId: membership.id, targetId },
    update: { targetId },
  });
  refresh(slug);
  revalidatePath("/");
  return { ok: true, message: "¡Voto de MVP guardado! ⭐" };
}
