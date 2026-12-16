"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireMembership } from "@/lib/auth";
import { STAT_MAX, STAT_MIN } from "@/lib/stats";
import { statKeys, type Stats } from "@/lib/stat-defs";

export type VoteResult = { ok: boolean; message: string };

/** Guarda (o actualiza) el voto del usuario a un jugador de la organización (incluido él mismo). */
export async function submitVote(slug: string, targetId: string, stats: Stats): Promise<VoteResult> {
  const { org, membership } = await requireMembership(slug);
  if (!membership) return { ok: false, message: "Solo los jugadores de la organización pueden votar." };

  const target = await db.membership.findFirst({ where: { id: targetId, organizationId: org.id }, select: { id: true } });
  if (!target) return { ok: false, message: "Ese jugador no está en la organización." };

  const clean: Record<string, number> = {};
  for (const key of statKeys(org.defenseStat)) {
    const v = Number(stats?.[key]);
    if (!Number.isInteger(v) || v < STAT_MIN || v > STAT_MAX) {
      return { ok: false, message: `Los valores van de ${STAT_MIN} a ${STAT_MAX}.` };
    }
    clean[key] = v;
  }
  const data = clean as { tiro: number; pase: number; gambeta: number; ritmo: number; defensa?: number };

  // Un voto anulado por el organizador vuelve a contar solo si el votante le cambia los puntajes.
  // Completar un stat que faltaba (ej. Defensa) no cuenta como cambio.
  const prev = await db.vote.findUnique({ where: { voterId_targetId: { voterId: membership.id, targetId: target.id } } });
  const changed =
    prev &&
    Object.entries(data).some(([k, v]) => {
      const before = prev[k as keyof typeof data];
      return before !== null && before !== undefined && before !== v;
    });
  await db.vote.upsert({
    where: { voterId_targetId: { voterId: membership.id, targetId: target.id } },
    create: { voterId: membership.id, targetId: target.id, ...data },
    update: { ...data, ...(changed ? { ignored: false } : {}) },
  });
  revalidatePath(`/o/${slug}`, "layout");
  revalidatePath("/");
  return { ok: true, message: "Voto guardado." };
}
