import { z } from "zod";
import { db } from "@/lib/db";
import { hasStarted } from "@/lib/datetime";
import { MAX_VIDEO_BYTES, MAX_VIDEOS_PER_MATCH } from "@/lib/video-limits";
import { cleanAbandonedUploads, orgAccess } from "@/lib/videos";

const schema = z.object({
  matchId: z.string().min(1).max(50),
  size: z.number().int().positive(),
  title: z.string().trim().max(80).nullish(),
  duration: z.number().int().positive().max(86_400).nullish(),
});

/** Empieza una subida: crea el registro. Después el archivo se manda en partes a PUT /api/videos/[id]. */
export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Datos inválidos." }, { status: 400 });
  const { matchId, size, title, duration } = parsed.data;

  const match = await db.match.findUnique({ where: { id: matchId } });
  const access = match && (await orgAccess(match.organizationId));
  if (!match || !access) return Response.json({ error: "Partido no encontrado." }, { status: 404 });
  if (!access.canManage) return Response.json({ error: "Solo el organizador o un ayudante suben videos." }, { status: 403 });
  if (!hasStarted(match.startsAt)) return Response.json({ error: "Los highlights se suben cuando empieza el partido." }, { status: 400 });
  if (size > MAX_VIDEO_BYTES) return Response.json({ error: "El video pesa más de 1 GB." }, { status: 413 });

  await cleanAbandonedUploads();
  if ((await db.matchVideo.count({ where: { matchId } })) >= MAX_VIDEOS_PER_MATCH) {
    return Response.json({ error: `Hay un máximo de ${MAX_VIDEOS_PER_MATCH} videos por partido.` }, { status: 400 });
  }
  const video = await db.matchVideo.create({
    data: { matchId, size, title: title || null, duration: duration ?? null, uploadedById: access.membership?.id ?? null },
  });
  return Response.json({ id: video.id }, { status: 201 });
}
