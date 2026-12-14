export const POSITIONS = [
  { value: "ARQ", label: "Arquero" },
  { value: "DEF", label: "Defensor" },
  { value: "MED", label: "Mediocampista" },
  { value: "DEL", label: "Delantero" },
] as const;

export type PositionCode = (typeof POSITIONS)[number]["value"];

export function positionLabel(code: string | null | undefined) {
  return POSITIONS.find((p) => p.value === code)?.label ?? null;
}

export function parsePosition(raw: unknown): PositionCode | null {
  return POSITIONS.some((p) => p.value === raw) ? (raw as PositionCode) : null;
}
