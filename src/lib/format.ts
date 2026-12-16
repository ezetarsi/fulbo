export function normalizeDni(raw: string) {
  return raw.replace(/\D/g, "");
}

export function isValidDni(dni: string) {
  return /^\d{6,9}$/.test(dni);
}

/** Celular argentino a solo dígitos, sin 0, sin +54 ni 9 de celular: 11 5555 6666 → "1155556666". */
export function normalizePhone(raw: string) {
  let d = raw.replace(/\D/g, "");
  if (d.startsWith("549")) d = d.slice(3);
  else if (d.startsWith("54")) d = d.slice(2);
  if (d.startsWith("0")) d = d.slice(1);
  return d;
}

export function isValidPhone(phone: string) {
  return /^\d{10}$/.test(phone);
}

export function isValidEmail(email: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 120;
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
