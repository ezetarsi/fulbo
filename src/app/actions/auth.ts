"use server";

import bcrypt from "bcryptjs";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { createSession, destroySession } from "@/lib/session";
import { firstName, isValidDni, isValidPin, normalizeDni } from "@/lib/format";

const MAX_ATTEMPTS = 5;
const LOCK_MINUTES = 10;

export type DniCheck =
  | { status: "invalid"; message: string }
  | { status: "not_invited" }
  | { status: "set_pin"; name: string }
  | { status: "enter_pin"; name: string };

export type AuthResult = { ok: false; message: string } | { ok: true };

/** Paso 1 del login: ver si el DNI está invitado y si ya tiene PIN. */
export async function checkDni(rawDni: string): Promise<DniCheck> {
  const dni = normalizeDni(rawDni);
  if (!isValidDni(dni)) return { status: "invalid", message: "Ingresá un DNI válido (solo números)." };

  const person = await db.person.findUnique({
    where: { dni },
    select: { name: true, nickname: true, pinHash: true, _count: { select: { memberships: true } } },
  });
  if (!person || person._count.memberships === 0) return { status: "not_invited" };

  const name = person.nickname?.trim() || firstName(person.name);
  return person.pinHash ? { status: "enter_pin", name } : { status: "set_pin", name };
}

/** Primer ingreso: el jugador invitado elige su PIN. */
export async function setPin(rawDni: string, pin: string, confirm: string): Promise<AuthResult> {
  const dni = normalizeDni(rawDni);
  if (!isValidPin(pin)) return { ok: false, message: "El PIN tiene que ser de 4 números." };
  if (pin !== confirm) return { ok: false, message: "Los PIN no coinciden." };

  const person = await db.person.findUnique({
    where: { dni },
    select: { id: true, pinHash: true, _count: { select: { memberships: true } } },
  });
  if (!person || person._count.memberships === 0) return { ok: false, message: "Tu DNI no está invitado." };
  if (person.pinHash) return { ok: false, message: "Ya tenés un PIN. Ingresalo para entrar." };

  // Evita que dos pedidos simultáneos pisen el PIN: solo se setea si sigue vacío.
  const updated = await db.person.updateMany({
    where: { id: person.id, pinHash: null },
    data: { pinHash: await bcrypt.hash(pin, 10), failedAttempts: 0, lockedUntil: null },
  });
  if (updated.count === 0) return { ok: false, message: "Ya tenés un PIN. Ingresalo para entrar." };

  await createSession(person.id);
  return { ok: true };
}

/** Ingreso con DNI + PIN. */
export async function login(rawDni: string, pin: string): Promise<AuthResult> {
  const dni = normalizeDni(rawDni);
  const person = await db.person.findUnique({
    where: { dni },
    select: { id: true, pinHash: true, failedAttempts: true, lockedUntil: true },
  });
  if (!person?.pinHash) return { ok: false, message: "DNI o PIN incorrectos." };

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
