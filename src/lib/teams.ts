// Armado de equipos parejos. Puro (sin base de datos) para poder probarlo aparte.

export type Rated = { id: string; score: number };
export type Split = { a: string[]; b: string[]; scoreA: number; scoreB: number };

const sum = (xs: number[]) => xs.reduce((s, x) => s + x, 0);

/** Diferencia entre equipos: suma si tienen el mismo tamaño, promedio si uno tiene uno más. */
function gap(a: number[], b: number[]) {
  return a.length === b.length ? Math.abs(sum(a) - sum(b)) : Math.abs(sum(a) / a.length - sum(b) / b.length) * ((a.length + b.length) / 2);
}

function* combinations(n: number, k: number, start = 0, acc: number[] = []): Generator<number[]> {
  if (acc.length === k) {
    yield acc;
    return;
  }
  for (let i = start; i <= n - (k - acc.length); i++) yield* combinations(n, k, i + 1, [...acc, i]);
}

/**
 * Busca las divisiones más parejas y elige una al azar entre las mejores, así "volver a sortear"
 * da equipos distintos pero siempre equilibrados. `tolerance` es cuánto más que el mínimo se acepta.
 */
export function balanceTeams(players: Rated[], tolerance = 0.6, random = Math.random): Split {
  const n = players.length;
  if (n < 2) throw new Error("Hacen falta al menos 2 jugadores.");
  const k = Math.floor(n / 2);
  const scores = players.map((p) => p.score);
  const candidates: { idx: Set<number>; gap: number }[] = [];

  if (n <= 18) {
    for (const combo of combinations(n, k)) {
      // Con tamaños iguales, cada división aparece dos veces (A/B y B/A): nos quedamos con una.
      if (n % 2 === 0 && combo[0] !== 0) break;
      const set = new Set(combo);
      const a = combo.map((i) => scores[i]!);
      const b = scores.filter((_, i) => !set.has(i));
      candidates.push({ idx: set, gap: gap(a, b) });
    }
  } else {
    for (let t = 0; t < 20000; t++) {
      const order = [...scores.keys()].sort(() => random() - 0.5);
      const set = new Set(order.slice(0, k));
      const a = [...set].map((i) => scores[i]!);
      const b = scores.filter((_, i) => !set.has(i));
      candidates.push({ idx: set, gap: gap(a, b) });
    }
  }

  const best = Math.min(...candidates.map((c) => c.gap));
  const pool = candidates.filter((c) => c.gap <= best + tolerance);
  const pick = pool[Math.floor(random() * pool.length)]!;
  let a = players.filter((_, i) => pick.idx.has(i));
  let b = players.filter((_, i) => !pick.idx.has(i));
  if (random() < 0.5) [a, b] = [b, a];
  return {
    a: a.map((p) => p.id),
    b: b.map((p) => p.id),
    scoreA: Math.round(sum(a.map((p) => p.score)) * 10) / 10,
    scoreB: Math.round(sum(b.map((p) => p.score)) * 10) / 10,
  };
}
