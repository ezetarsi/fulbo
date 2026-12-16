"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import bcrypt from "bcryptjs";
import { deletePlayerPhoto, savePlayerPhoto } from "@/lib/photos";
import { isValidDni, isValidEmail, isValidPhone, isValidPin, normalizeDni, normalizePhone } from "@/lib/format";

export type ProfileResult = { ok: boolean; message: string; photoUrl?: string | null };

/** Cada jugador gestiona su propia foto (la de su persona, se ve en todas sus organizaciones). */
export async function updateMyPhoto(form: FormData): Promise<ProfileResult> {
  const user = await requireUser();
  const photo = form.get("photo");
  const remove = form.get("removePhoto") === "1";
  let photoUrl: string | null;
  try {
    if (photo instanceof File && photo.size > 0) photoUrl = await savePlayerPhoto(user.id, photo);
    else if (remove) {
      await deletePlayerPhoto(user.id);
      photoUrl = null;
    } else return { ok: false, message: "Elegí una foto." };
  } catch (e) {
    return { ok: false, message: (e as Error).message };
  }
  await db.person.update({ where: { id: user.id }, data: { photoUrl } });
  revalidatePath("/", "layout");
  return { ok: true, message: photoUrl ? "¡Foto actualizada!" : "Foto quitada.", photoUrl };
}

export type ProfileFields = { name: string; nickname: string; dni: string; email: string; phone: string };

/** Autogestión de datos personales. DNI, correo y celular no se pueden repetir. */
export async function updateProfile(fields: ProfileFields): Promise<ProfileResult> {
  const user = await requireUser();
  const name = String(fields.name ?? "").trim().replace(/\s+/g, " ");
  const nickname = String(fields.nickname ?? "").trim().replace(/\s+/g, " ") || null;
  const dni = normalizeDni(String(fields.dni ?? "")) || null;
  const email = String(fields.email ?? "").trim().toLowerCase() || null;
  const phone = normalizePhone(String(fields.phone ?? "")) || null;

  if (name.length < 2 || name.length > 60) return { ok: false, message: "Poné tu nombre y apellido (2 a 60 caracteres)." };
  if (nickname && nickname.length > 16) return { ok: false, message: "El apodo puede tener hasta 16 caracteres." };
  if (dni && !isValidDni(dni)) return { ok: false, message: "Ingresá un DNI válido (solo números)." };
  if (email && !isValidEmail(email)) return { ok: false, message: "El correo no parece válido." };
  if (phone && !isValidPhone(phone)) return { ok: false, message: "El celular tiene que tener 10 números con característica (ej: 11 5555 6666)." };

  if (!dni && !phone) return { ok: false, message: "Dejá cargado tu DNI o tu celular: es con lo que entrás." };

  const clash = await db.person.findFirst({
    where: { id: { not: user.id }, OR: [...(dni ? [{ dni }] : []), ...(email ? [{ email }] : []), ...(phone ? [{ phone }] : [])] },
    select: { dni: true, email: true, phone: true },
  });
  if (clash) {
    const what = dni && clash.dni === dni ? "Ese DNI" : email && clash.email === email ? "Ese correo" : "Ese celular";
    return { ok: false, message: `${what} ya lo usa otra persona. Si es tuyo, hablá con el organizador.` };
  }

  await db.person.update({ where: { id: user.id }, data: { name, nickname, dni, email, phone } });
  revalidatePath("/", "layout");
  return { ok: true, message: "¡Datos guardados!" };
}

/** Cambio de PIN: pide el actual. */
export async function changePin(current: string, next: string, confirm: string): Promise<ProfileResult> {
  const user = await requireUser();
  if (!isValidPin(next)) return { ok: false, message: "El PIN nuevo tiene que ser de 4 números." };
  if (next !== confirm) return { ok: false, message: "Los PIN nuevos no coinciden." };
  const person = await db.person.findUnique({ where: { id: user.id }, select: { pinHash: true } });
  if (!person?.pinHash || !(await bcrypt.compare(current, person.pinHash))) return { ok: false, message: "El PIN actual no es correcto." };
  await db.person.update({ where: { id: user.id }, data: { pinHash: await bcrypt.hash(next, 10), failedAttempts: 0, lockedUntil: null } });
  return { ok: true, message: "PIN cambiado." };
}
