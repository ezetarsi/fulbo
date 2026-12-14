"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireMembership } from "@/lib/auth";
import { STAT_KEYS, STAT_MAX, STAT_MIN, type Stats } from "@/lib/stats";

export type VoteResult = { ok: boolean; message: string };

/** Guarda (o actualiza) el voto del usuario a un compañero de la organización. */
export async function submitVote(slug: string, targetId: string, stats: Stats): Promise<VoteResult> {
  const { org, membership } = await requireMembership(slug);
  if (!membership) return { ok: false, message: "Solo los jugadores de la organización pueden votar." };
  if (membership.id === targetId) return { ok: false, message: "No te podés votar a vos mismo." };

  const target = await db.membership.findFirst({ where: { id: targetId, organizationId: org.id }, select: { id: true } });
  if (!target) return { ok: false, message: "Ese jugador no está en la organización." };

  const clean = {} as Stats;
  for (const key of STAT_KEYS) {
    const v = Number(stats?.[key]);
    if (!Number.isInteger(v) || v < STAT_MIN || v > STAT_MAX) {
      return { ok: false, message: `Los valores van de ${STAT_MIN} a ${STAT_MAX}.` };
    }
    clean[key] = v;
  }

  await db.vote.upsert({
    where: { voterId_targetId: { voterId: membership.id, targetId: target.id } },
    create: { voterId: membership.id, targetId: target.id, ...clean },
    update: clean,
  });
  revalidatePath(`/o/${slug}`, "layout");
  revalidatePath("/");
  return { ok: true, message: "Voto guardado." };
}
