import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { VIDEO_CHUNK_BYTES } from "@/lib/video-limits";
import { appendChunk, deleteVideoFiles, detectVideoType, receivedBytes, streamVideo, videoWithAccess } from "@/lib/videos";

// Una parte por vez para cada video (la app corre en un solo proceso).
const writing = new Set<string>();

function parseRange(header: string | null, size: number) {
  const m = header && /^bytes=(\d*)-(\d*)$/.exec(header.trim());
  if (!m || (!m[1] && !m[2])) return null;
  const start = m[1] ? Number(m[1]) : Math.max(0, size - Number(m[2]));
  const end = m[1] && m[2] ? Math.min(Number(m[2]), size - 1) : size - 1;
  return start <= end && start < size ? { start, end } : "invalid";
}

/** Reproduce el video. Con Range, para poder adelantar (y porque iPhone lo exige). */
export async function GET(request: Request, ctx: RouteContext<"/api/videos/[id]">) {
  const found = await videoWithAccess((await ctx.params).id);
  if (!found?.video.readyAt) return new Response(null, { status: 404 });
  const { id, size, mimeType } = found.video;
  // El archivo es la fuente de verdad: si falta, mejor un 404 que un stream roto.
  if ((await receivedBytes(id)) !== size) return new Response(null, { status: 404 });

  const headers: Record<string, string> = {
    "Content-Type": mimeType ?? "video/mp4",
    "X-Content-Type-Options": "nosniff",
    "Accept-Ranges": "bytes",
    "Cache-Control": "private, max-age=31536000, immutable",
    // Que nginx no copie el video a su disco temporal mientras lo manda.
    "X-Accel-Buffering": "no",
  };
  const range = parseRange(request.headers.get("range"), size);
  if (range === "invalid") return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${size}` } });
  const { start, end } = range ?? { start: 0, end: size - 1 };
  headers["Content-Length"] = String(end - start + 1);
  if (range) headers["Content-Range"] = `bytes ${start}-${end}/${size}`;
  return new Response(streamVideo(id, start, end), { status: range ? 206 : 200, headers });
}

/** Recibe una parte (?offset=). Si no coincide con lo ya guardado, responde 409 con `received` para retomar desde ahí. */
export async function PUT(request: Request, ctx: RouteContext<"/api/videos/[id]">) {
  const found = await videoWithAccess((await ctx.params).id);
  if (!found) return Response.json({ error: "La subida ya no existe." }, { status: 404 });
  if (!found.canManage) return Response.json({ error: "Solo el organizador o un ayudante suben videos." }, { status: 403 });
  const { id, size, readyAt, match, matchId } = found.video;
  if (readyAt) return Response.json({ received: size, done: true });
  if (!request.body) return Response.json({ error: "Falta el contenido." }, { status: 400 });
  if (writing.has(id)) return Response.json({ error: "Ya se está guardando una parte." }, { status: 423 });

  writing.add(id);
  try {
    const offset = await receivedBytes(id);
    if (Number(new URL(request.url).searchParams.get("offset")) !== offset) {
      return Response.json({ received: offset }, { status: 409 });
    }
    const received = await appendChunk(id, request.body, offset, Math.min(VIDEO_CHUNK_BYTES, size - offset));
    // El formato se mira apenas llega la primera parte, para no subir 1 GB de algo que no es un video.
    const mimeType = received >= 12 ? await detectVideoType(id) : null;
    if (!mimeType) {
      await db.matchVideo.deleteMany({ where: { id } });
      await deleteVideoFiles(id);
      return Response.json({ error: "Ese formato no se puede reproducir en el navegador. Convertilo a MP4 y probá de nuevo." }, { status: 415 });
    }
    if (received < size) return Response.json({ received, done: false });

    const ready = await db.matchVideo.updateMany({ where: { id }, data: { readyAt: new Date(), mimeType } });
    if (ready.count === 0) {
      await deleteVideoFiles(id); // borraron el partido mientras subía
      return Response.json({ error: "El partido ya no existe." }, { status: 404 });
    }
    const org = await db.organization.findUnique({ where: { id: match.organizationId }, select: { slug: true } });
    if (org) revalidatePath(`/o/${org.slug}/partidos/${matchId}`);
    return Response.json({ received, done: true });
  } catch (e) {
    console.error("[videos] parte fallida", id, e);
    return Response.json({ error: "Se cortó la subida." }, { status: 500 });
  } finally {
    writing.delete(id);
  }
}
