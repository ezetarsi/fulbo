// Todo se muestra en hora de Argentina, sin importar la zona del servidor.
export const TZ = "America/Argentina/Buenos_Aires";

export function formatMatchDate(d: Date) {
  const s = new Intl.DateTimeFormat("es-AR", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" }).format(d);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

export function formatTime(d: Date) {
  return new Intl.DateTimeFormat("es-AR", { timeZone: TZ, hour: "2-digit", minute: "2-digit", hour12: false }).format(d);
}

export function formatShort(d: Date) {
  return new Intl.DateTimeFormat("es-AR", { timeZone: TZ, weekday: "short", day: "numeric", month: "short" }).format(d);
}

/** Un partido se considera "en curso o próximo" hasta 3 horas después de empezar. */
export function recentCutoff() {
  return new Date(Date.now() - 3 * 60 * 60 * 1000);
}

export function hasStarted(d: Date) {
  return d.getTime() <= Date.now();
}
