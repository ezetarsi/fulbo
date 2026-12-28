import { db } from "@/lib/db";
import { saveVideoPoster, streamPoster, videoWithAccess } from "@/lib/videos";

const MAX_BYTES = 2 * 1024 * 1024;

/** Portada del video. */
export async function GET(_request: Request, ctx: RouteContext<"/api/videos/[id]/poster">) {
  const found = await videoWithAccess((await ctx.params).id);
  if (!found?.video.hasPoster) return new Response(null, { status: 404 });
  return new Response(streamPoster(found.video.id), {
    headers: { "Content-Type": "image/webp", "Cache-Control": "private, max-age=31536000, immutable" },
  });
}

/** La portada la saca el navegador de quien sube (el server no tiene ffmpeg). */
export async function PUT(request: Request, ctx: RouteContext<"/api/videos/[id]/poster">) {
  const found = await videoWithAccess((await ctx.params).id);
  if (!found) return Response.json({ error: "No existe." }, { status: 404 });
  if (!found.canManage) return Response.json({ error: "Sin permiso." }, { status: 403 });
  if (!(Number(request.headers.get("content-length")) <= MAX_BYTES)) return Response.json({ error: "Muy pesada." }, { status: 413 });
  try {
    await saveVideoPoster(found.video.id, Buffer.from(await request.arrayBuffer()));
  } catch {
    return Response.json({ error: "Imagen inválida." }, { status: 400 });
  }
  await db.matchVideo.updateMany({ where: { id: found.video.id }, data: { hasPoster: true } });
  return Response.json({ ok: true });
}
