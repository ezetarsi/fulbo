"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { deletePlayerPhoto, savePlayerPhoto } from "@/lib/photos";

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
