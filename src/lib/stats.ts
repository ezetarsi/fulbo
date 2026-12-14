import "server-only";
import { db } from "./db";

export type Stats = { tiro: number; pase: number; gambeta: number; ritmo: number };
export type PlayerRating = { stats: Stats | null; votes: number };

export const STAT_KEYS = ["tiro", "pase", "gambeta", "ritmo"] as const;
export const STAT_MIN = 1;
export const STAT_MAX = 10;

const round1 = (n: number) => Math.round(n * 10) / 10;

export function overall(s: Stats) {
  return round1((s.tiro + s.pase + s.gambeta + s.ritmo) / 4);
}

/** Promedio de votos recibidos por cada jugador de la organización, indexado por membershipId. */
export async function ratingsForOrg(organizationId: string): Promise<Map<string, PlayerRating>> {
  const rows = await db.vote.groupBy({
    by: ["targetId"],
    where: { target: { organizationId } },
    _avg: { tiro: true, pase: true, gambeta: true, ritmo: true },
    _count: { _all: true },
  });
  const map = new Map<string, PlayerRating>();
  for (const r of rows) {
    map.set(r.targetId, {
      votes: r._count._all,
      stats: {
        tiro: round1(r._avg.tiro ?? 0),
        pase: round1(r._avg.pase ?? 0),
        gambeta: round1(r._avg.gambeta ?? 0),
        ritmo: round1(r._avg.ritmo ?? 0),
      },
    });
  }
  return map;
}

/** Ids de los jugadores que este miembro ya votó. */
export async function votedTargetIds(voterMembershipId: string) {
  const votes = await db.vote.findMany({ where: { voterId: voterMembershipId }, select: { targetId: true } });
  return new Set(votes.map((v) => v.targetId));
}
