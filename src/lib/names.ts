// Nombre corto para mostrar en cartas y listas, sin repetidos dentro de la organización.
// Prueba en orden: apodo → nombre → nombre + inicial del apellido → nombre + apellido → nombre completo.

type P = { id: string; name: string; nickname: string | null };

const norm = (s: string) =>
  s
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();

function candidates(p: P): string[] {
  const parts = p.name.trim().split(/\s+/).filter(Boolean);
  const first = parts[0] ?? p.name;
  const last = parts.length > 1 ? parts[parts.length - 1]! : "";
  const out: string[] = [];
  if (p.nickname?.trim()) out.push(p.nickname.trim());
  out.push(first);
  if (last) {
    // Iniciales crecientes del apellido: "Matías O.", "Matías Or." …
    for (let n = 1; n < last.replace(/\.$/, "").length; n++) out.push(`${first} ${last.slice(0, n)}.`);
    out.push(`${first} ${last}`);
  }
  out.push(p.name.trim());
  return out;
}

export function displayNames(people: P[]): Map<string, string> {
  const result = new Map<string, string>();
  const options = new Map(people.map((p) => [p.id, candidates(p)]));
  const level = new Map(people.map((p) => [p.id, 0]));

  // Sube de nivel a los que chocan hasta que no haya repetidos (o se acaben las opciones).
  for (let guard = 0; guard < 20; guard++) {
    const byLabel = new Map<string, string[]>();
    for (const p of people) {
      const opts = options.get(p.id)!;
      const label = opts[Math.min(level.get(p.id)!, opts.length - 1)]!;
      result.set(p.id, label);
      const key = norm(label);
      byLabel.set(key, [...(byLabel.get(key) ?? []), p.id]);
    }
    let changed = false;
    for (const ids of byLabel.values()) {
      if (ids.length < 2) continue;
      for (const id of ids) {
        const max = options.get(id)!.length - 1;
        if (level.get(id)! < max) {
          level.set(id, level.get(id)! + 1);
          changed = true;
        }
      }
    }
    if (!changed) break;
  }
  return result;
}
