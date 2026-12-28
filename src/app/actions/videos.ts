"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireOrganizer } from "@/lib/auth";
import { deleteVideoFiles } from "@/lib/videos";
import type { MatchResult } from "./matches";

/** Cambia el título de un video (organizador o ayudante). Vacío = sin título. */
export async function renameVideo(slug: string, videoId: string, title: string): Promise<MatchResult> {
  const { org } = await requireOrganizer(slug);
  const res = await db.matchVideo.updateMany({
    where: { id: videoId, match: { organizationId: org.id } },
    data: { title: title.trim().slice(0, 80) || null },
  });
  if (res.count === 0) return { ok: false, message: "Video no encontrado." };
  revalidatePath(`/o/${slug}`, "layout");
  return { ok: true, message: "Título guardado." };
}

/** Borra un video y su archivo (organizador o ayudante). También cancela una subida a medias. */
export async function deleteVideo(slug: string, videoId: string): Promise<MatchResult> {
  const { org } = await requireOrganizer(slug);
  const res = await db.matchVideo.deleteMany({ where: { id: videoId, match: { organizationId: org.id } } });
  if (res.count === 0) return { ok: false, message: "Video no encontrado." };
  await deleteVideoFiles(videoId);
  revalidatePath(`/o/${slug}`, "layout");
  return { ok: true, message: "Video borrado." };
}
