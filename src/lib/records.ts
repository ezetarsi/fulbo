import "server-only";
import { db } from "./db";

export type Outcome = "W" | "D" | "L";
export type PlayerRecord = {
  played: number;
  w: number;
  d: number;
  l: number;
  /** Racha actual: tipo y largo (el último partido cuenta). */
  streak: { kind: Outcome; n: number } | null;
  /** Últimos 5, del más viejo al más nuevo. */
  form: Outcome[];
};

/** Resultado para el equipo `team` (0 = Verdes / goalsA, 1 = Celestes / goalsB). */
export function outcomeFor(team: number, goalsA: number, goalsB: number): Outcome {
  if (goalsA === goalsB) return "D";
  return (goalsA > goalsB) === (team === 0) ? "W" : "L";
}

/** Récord de cada jugador de la organización con los partidos que tienen resultado cargado. */
export async function recordsForOrg(organizationId: string): Promise<Map<string, PlayerRecord>> {
  const matches = await db.match.findMany({
    where: { organizationId, goalsA: { not: null }, goalsB: { not: null }, drawnAt: { not: null } },
    orderBy: { startsAt: "asc" },
    select: { goalsA: true, goalsB: true, signups: { where: { team: { not: null } }, select: { membershipId: true, team: true } } },
  });
  const history = new Map<string, Outcome[]>();
  for (const m of matches) {
    for (const s of m.signups) {
      const list = history.get(s.membershipId) ?? [];
      list.push(outcomeFor(s.team!, m.goalsA!, m.goalsB!));
      history.set(s.membershipId, list);
    }
  }
  const records = new Map<string, PlayerRecord>();
  for (const [id, list] of history) {
    const last = list[list.length - 1]!;
    let n = 0;
    for (let i = list.length - 1; i >= 0 && list[i] === last; i--) n++;
    records.set(id, {
      played: list.length,
      w: list.filter((o) => o === "W").length,
      d: list.filter((o) => o === "D").length,
      l: list.filter((o) => o === "L").length,
      streak: { kind: last, n },
      form: list.slice(-5),
    });
  }
  return records;
}
