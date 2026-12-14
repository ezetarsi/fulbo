import "server-only";
import { db } from "./db";

export const MVP_WINDOW_DAYS = 7;

export type MvpWindow = "not_started" | "open" | "closed";

export function mvpWindow(startsAt: Date, now = new Date()): MvpWindow {
  const start = startsAt.getTime();
  const end = start + MVP_WINDOW_DAYS * 24 * 60 * 60 * 1000;
  if (now.getTime() < start) return "not_started";
  return now.getTime() < end ? "open" : "closed";
}

/** Votos por jugador en un partido, de más a menos. Los ganadores son los que empatan arriba. */
export async function mvpResults(matchId: string) {
  const rows = await db.mvpVote.groupBy({ by: ["targetId"], where: { matchId }, _count: { _all: true } });
  const tally = rows.map((r) => ({ membershipId: r.targetId, votes: r._count._all })).sort((a, b) => b.votes - a.votes);
  const top = tally[0]?.votes ?? 0;
  return { tally, winners: top > 0 ? tally.filter((t) => t.votes === top).map((t) => t.membershipId) : [], total: tally.reduce((s, t) => s + t.votes, 0) };
}

/** Cuántas veces fue MVP cada jugador de la organización (contando empates). */
export async function mvpCountsForOrg(organizationId: string) {
  const rows = await db.mvpVote.groupBy({
    by: ["matchId", "targetId"],
    where: { match: { organizationId } },
    _count: { _all: true },
  });
  const byMatch = new Map<string, { targetId: string; votes: number }[]>();
  for (const r of rows) byMatch.set(r.matchId, [...(byMatch.get(r.matchId) ?? []), { targetId: r.targetId, votes: r._count._all }]);
  const counts = new Map<string, number>();
  for (const list of byMatch.values()) {
    const top = Math.max(...list.map((l) => l.votes));
    for (const l of list) if (l.votes === top) counts.set(l.targetId, (counts.get(l.targetId) ?? 0) + 1);
  }
  return counts;
}

/** Partidos jugados por este miembro donde todavía puede votar MVP y no lo hizo. */
export async function pendingMvpMatches(membershipId: string, now = new Date()) {
  const from = new Date(now.getTime() - MVP_WINDOW_DAYS * 24 * 60 * 60 * 1000);
  return db.match.findMany({
    where: {
      startsAt: { gte: from, lte: now },
      signups: { some: { membershipId } },
      mvpVotes: { none: { voterId: membershipId } },
    },
    orderBy: { startsAt: "desc" },
  });
}
