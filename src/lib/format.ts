export function normalizeDni(raw: string) {
  return raw.replace(/\D/g, "");
}

export function isValidDni(dni: string) {
  return /^\d{6,9}$/.test(dni);
}

export function isValidPin(pin: string) {
  return /^\d{4}$/.test(pin);
}

export function initials(name: string) {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]!.toUpperCase())
    .join("");
}

export function firstName(name: string) {
  return name.trim().split(/\s+/)[0] ?? name;
}
