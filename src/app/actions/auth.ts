"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { db } from "@/lib/db";
import { createSession, destroySession } from "@/lib/session";
import { firstName, identifierWhere, isValidPin, parseIdentifier } from "@/lib/format";

const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 10;

export type DniCheck =
  | { status: "invalid"; message: string }
  | { status: "register"; kind: "dni" | "phone" }
  | { status: "blocked"; message: string }
  | { status: "set_pin"; name: string }
  | { status: "enter_pin"; name: string };

export type AuthResult = { ok: false; message: string } | { ok: true };

const INVALID_ID = "Ingresá tu DNI (solo números) o tu celular con característica (ej: 11 5555 6666).";

/** Una cuenta sin PIN que ya es organizador o ayudante no se puede reclamar solo sabiendo el DNI. */
function claimBlocked(person: { memberships: { role: string }[] }) {
  return person.memberships.some((m) => m.role !== "MEMBER");
}

/** Paso 1 del login: DNI o celular. Si no existe, se ofrece registrarse. */
export async function checkDni(raw: string): Promise<DniCheck> {
  const id = parseIdentifier(raw);
  if (!id) return { status: "invalid", message: INVALID_ID };

  const person = await db.person.findUnique({
    where: identifierWhere(id) as { dni: string } | { phone: string },
    select: { name: true, nickname: true, pinHash: true, memberships: { select: { role: true } } },
  });
  if (!person) return { status: "register", kind: id.kind };

  const name = person.nickname?.trim() || firstName(person.name);
  if (person.pinHash) return { status: "enter_pin", name };
  if (claimBlocked(person)) {
    return { status: "blocked", message: "Esta cuenta todavía no tiene PIN. Pedile al super admin que te lo habilite." };
  }
  return { status: "set_pin", name };
}

async function findByIdentifier(raw: string) {
  const id = parseIdentifier(raw);
  if (!id) return null;
  return db.person.findUnique({
    where: identifierWhere(id) as { dni: string } | { phone: string },
    select: { id: true, pinHash: true, failedAttempts: true, lockedUntil: true, memberships: { select: { role: true } } },
  });
}

/** Primer ingreso de alguien que convocaron: elige su PIN. */
export async function setPin(raw: string, pin: string, confirm: string): Promise<AuthResult> {
  if (!isValidPin(pin)) return { ok: false, message: "El PIN tiene que ser de 4 números." };
  if (pin !== confirm) return { ok: false, message: "Los PIN no coinciden." };

  const person = await findByIdentifier(raw);
  if (!person) return { ok: false, message: "No encontramos esa cuenta." };
  if (person.pinHash) return { ok: false, message: "Ya tenés un PIN. Ingresalo para entrar." };
  if (claimBlocked(person)) return { ok: false, message: "Esta cuenta todavía no tiene PIN. Pedile al super admin que te lo habilite." };

  // Evita que dos pedidos simultáneos pisen el PIN: solo se setea si sigue vacío.
  const updated = await db.person.updateMany({
    where: { id: person.id, pinHash: null },
    data: { pinHash: await bcrypt.hash(pin, 10), failedAttempts: 0, lockedUntil: null },
  });
  if (updated.count === 0) return { ok: false, message: "Ya tenés un PIN. Ingresalo para entrar." };

  await createSession(person.id);
  return { ok: true };
}

// Límite simple en memoria (un solo proceso): hasta 5 cuentas nuevas por IP por hora.
const REGISTER_LIMIT = 5;
const registrations = new Map<string, number[]>();

async function registerAllowed() {
  const h = await headers();
  // La última IP de x-forwarded-for la agrega nginx; las anteriores las puede inventar el cliente.
  const ip = h.get("x-real-ip") || (h.get("x-forwarded-for") ?? "").split(",").pop()?.trim() || "local";
  const now = Date.now();
  const recent = (registrations.get(ip) ?? []).filter((t) => now - t < 60 * 60 * 1000);
  if (recent.length >= REGISTER_LIMIT) return false;
  recent.push(now);
  registrations.set(ip, recent);
  if (registrations.size > 5000) registrations.clear();
  return true;
}

/** Registro propio con DNI o celular + PIN. No se admiten duplicados. */
export async function register(raw: string, rawName: string, pin: string, confirm: string): Promise<AuthResult> {
  const id = parseIdentifier(raw);
  if (!id) return { ok: false, message: INVALID_ID };
  const name = String(rawName ?? "").trim().replace(/\s+/g, " ");
  if (name.length < 2 || name.length > 60) return { ok: false, message: "Poné tu nombre y apellido (2 a 60 caracteres)." };
  if (!isValidPin(pin)) return { ok: false, message: "El PIN tiene que ser de 4 números." };
  if (pin !== confirm) return { ok: false, message: "Los PIN no coinciden." };
  if (!(await registerAllowed())) return { ok: false, message: "Se crearon muchas cuentas desde esta conexión. Probá más tarde." };

  try {
    const person = await db.person.create({
      data: { ...(id.kind === "dni" ? { dni: id.dni } : { phone: id.phone }), name, pinHash: await bcrypt.hash(pin, 10) },
      select: { id: true },
    });
    await createSession(person.id);
    return { ok: true };
  } catch (e) {
    if ((e as { code?: string }).code === "P2002") {
      return { ok: false, message: id.kind === "dni" ? "Ese DNI ya tiene cuenta. Volvé e ingresá." : "Ese celular ya tiene cuenta. Volvé e ingresá." };
    }
    throw e;
  }
}

/** Ingreso con DNI o celular + PIN. */
export async function login(raw: string, pin: string): Promise<AuthResult> {
  const person = await findByIdentifier(raw);
  if (!person?.pinHash) return { ok: false, message: "Datos o PIN incorrectos." };

  if (person.lockedUntil && person.lockedUntil > new Date()) {
    const mins = Math.ceil((person.lockedUntil.getTime() - Date.now()) / 60000);
    return { ok: false, message: `Demasiados intentos. Probá de nuevo en ${mins} min.` };
  }

  const valid = await bcrypt.compare(pin, person.pinHash);
  if (!valid) {
    const attempts = person.failedAttempts + 1;
    const lock = attempts >= MAX_ATTEMPTS;
    await db.person.update({
      where: { id: person.id },
      data: {
        failedAttempts: lock ? 0 : attempts,
        lockedUntil: lock ? new Date(Date.now() + LOCK_MINUTES * 60000) : null,
      },
    });
    return {
      ok: false,
      message: lock
        ? `Demasiados intentos. Probá de nuevo en ${LOCK_MINUTES} min.`
        : `PIN incorrecto. Te quedan ${MAX_ATTEMPTS - attempts} intentos.`,
    };
  }

  await db.person.update({ where: { id: person.id }, data: { failedAttempts: 0, lockedUntil: null } });
  await createSession(person.id);
  return { ok: true };
}

export async function logout() {
  await destroySession();
  redirect("/login");
}
