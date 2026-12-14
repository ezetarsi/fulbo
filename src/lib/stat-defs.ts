// Definición de stats compartida entre servidor y cliente.
export type StatKey = "tiro" | "pase" | "gambeta" | "ritmo" | "defensa";
export type Stats = { tiro: number; pase: number; gambeta: number; ritmo: number; defensa?: number | null };

export const BASE_KEYS: StatKey[] = ["tiro", "pase", "gambeta", "ritmo"];
export const DEFENSE_KEYS: StatKey[] = [...BASE_KEYS, "defensa"];

export const STAT_DEFS: Record<StatKey, { short: string; label: string; hint: string; icon: string }> = {
  tiro: { short: "TIR", label: "Tiro", hint: "Pegada y definición", icon: "🎯" },
  pase: { short: "PAS", label: "Pase", hint: "Precisión y visión", icon: "🧭" },
  gambeta: { short: "GAM", label: "Gambeta", hint: "Control y regate", icon: "🌀" },
  ritmo: { short: "RIT", label: "Ritmo", hint: "Velocidad y resistencia", icon: "⚡" },
  defensa: { short: "DEF", label: "Defensa", hint: "Marca, quite y atajadas", icon: "🧤" },
};

/** Stats que se votan en la organización: LOSPI suma Defensa. */
export function statKeys(withDefense: boolean | undefined): StatKey[] {
  return withDefense ? DEFENSE_KEYS : BASE_KEYS;
}

/** Media: promedio de las stats que tiene (Defensa cuenta solo si ya tiene votos). */
export function average(s: Partial<Record<StatKey, number | null | undefined>>, keys: StatKey[] = DEFENSE_KEYS) {
  const vals = keys.map((k) => s[k]).filter((v): v is number => typeof v === "number");
  if (vals.length === 0) return null;
  return Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10;
}
