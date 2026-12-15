import "server-only";
import { db } from "./db";
import { average, type Stats } from "./stat-defs";

export type { Stats } from "./stat-defs";
export { BASE_KEYS as STAT_KEYS } from "./stat-defs";
export type PlayerRating = { stats: Stats | null; votes: number };

export const STAT_MIN = 1;
export const STAT_MAX = 10;

const round1 = (n: number) => Math.round(n * 10) / 10;

export function overall(s: Stats) {
  return average(s) ?? 0;
}

/** Promedio de votos recibidos por cada jugador de la organización, indexado por membershipId. */
export async function ratingsForOrg(organizationId: string): Promise<Map<string, PlayerRating>> {
  const rows = await db.vote.groupBy({
    by: ["targetId"],
    where: { target: { organizationId }, ignored: false, voter: { votesIgnored: false } },
    _avg: { tiro: true, pase: true, gambeta: true, ritmo: true, defensa: true },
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
        defensa: r._avg.defensa === null ? null : round1(r._avg.defensa),
      },
    });
  }
  return map;
}

/** Filtro de votos "completos": en orgas con Defensa, un voto sin Defensa queda pendiente. */
export function completeVoteWhere(withDefense: boolean) {
  return withDefense ? { defensa: { not: null } } : {};
}

/** Ids de los jugadores que este miembro ya votó (completo). */
export async function votedTargetIds(voterMembershipId: string, withDefense = false) {
  const votes = await db.vote.findMany({ where: { voterId: voterMembershipId, ...completeVoteWhere(withDefense) }, select: { targetId: true } });
  return new Set(votes.map((v) => v.targetId));
}
