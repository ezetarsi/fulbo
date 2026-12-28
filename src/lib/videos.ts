import "server-only";
import path from "node:path";
import { createReadStream, createWriteStream } from "node:fs";
import { mkdir, open, rm, stat, truncate, writeFile } from "node:fs/promises";
import { Readable, Transform } from "node:stream";
import { pipeline } from "node:stream/promises";
import type { ReadableStream as NodeReadableStream } from "node:stream/web";
import sharp from "sharp";
import { db } from "./db";
import { getSessionPersonId } from "./session";
import { uploadDir } from "./photos";

const ABANDONED_MS = 24 * 60 * 60 * 1000;

function videoFile(id: string, ext: "video" | "webp") {
  if (!/^[a-z0-9]+$/i.test(id)) throw new Error("id inválido");
  return path.join(uploadDir(), "videos", `${id}.${ext}`);
}

/** Qué puede hacer la persona logueada en una organización, para rutas de API (sin redirecciones). */
export async function orgAccess(organizationId: string) {
  const personId = await getSessionPersonId();
  if (!personId) return null;
  const [person, membership] = await Promise.all([
    db.person.findUnique({ where: { id: personId }, select: { isSuperAdmin: true } }),
    db.membership.findUnique({ where: { personId_organizationId: { personId, organizationId } } }),
  ]);
  if (!person || (!membership && !person.isSuperAdmin)) return null;
  const canManage = person.isSuperAdmin || membership?.role === "ORGANIZER" || membership?.role === "ASSISTANT";
  return { membership, canManage };
}

/** El video y el permiso de quien lo pide. null si no existe o no pertenece a una organización suya. */
export async function videoWithAccess(id: string) {
  const video = await db.matchVideo.findUnique({ where: { id }, include: { match: { select: { organizationId: true } } } });
  if (!video) return null;
  const access = await orgAccess(video.match.organizationId);
  return access ? { video, canManage: access.canManage } : null;
}

export async function receivedBytes(id: string) {
  try {
    return (await stat(videoFile(id, "video"))).size;
  } catch {
    return 0;
  }
}

/**
 * Agrega una parte al final del archivo, directo a disco. Si la conexión se corta por la mitad,
 * vuelve al tamaño anterior para que la parte se pueda reintentar entera.
 */
export async function appendChunk(id: string, body: ReadableStream<Uint8Array>, offset: number, maxBytes: number) {
  const file = videoFile(id, "video");
  await mkdir(path.dirname(file), { recursive: true });
  let written = 0;
  const limit = new Transform({
    transform(chunk: Buffer, _enc, cb) {
      written += chunk.length;
      if (written > maxBytes) cb(new Error("La parte es más grande de lo permitido"));
      else cb(null, chunk);
    },
  });
  try {
    await pipeline(Readable.fromWeb(body as NodeReadableStream<Uint8Array>), limit, createWriteStream(file, { flags: "a" }));
  } catch (e) {
    await truncate(file, offset).catch(() => {});
    throw e;
  }
  return offset + written;
}

/** Reconoce el formato por el contenido, no por el nombre. MOV se sirve como mp4: así lo reproducen Chrome y Android. */
export async function detectVideoType(id: string) {
  const handle = await open(videoFile(id, "video"), "r");
  try {
    const head = Buffer.alloc(12);
    await handle.read(head, 0, 12, 0);
    if (["ftyp", "moov", "mdat", "wide", "free"].includes(head.toString("latin1", 4, 8))) return "video/mp4";
    if (head.readUInt32BE(0) === 0x1a45dfa3) return "video/webm";
    return null;
  } finally {
    await handle.close();
  }
}

export function streamVideo(id: string, start: number, end: number) {
  return Readable.toWeb(createReadStream(videoFile(id, "video"), { start, end })) as ReadableStream;
}

export async function saveVideoPoster(id: string, input: Buffer) {
  const output = await sharp(input, { limitInputPixels: 40_000_000 }).resize(960, 960, { fit: "inside", withoutEnlargement: true }).webp({ quality: 78 }).toBuffer();
  const file = videoFile(id, "webp");
  await mkdir(path.dirname(file), { recursive: true });
  await writeFile(file, output);
}

export function streamPoster(id: string) {
  return Readable.toWeb(createReadStream(videoFile(id, "webp"))) as ReadableStream;
}

export async function deleteVideoFiles(id: string) {
  await Promise.all([rm(videoFile(id, "video"), { force: true }), rm(videoFile(id, "webp"), { force: true })]);
}

/** Subidas que nunca terminaron (se cerró la app, se cortó internet): se borran al día siguiente. */
export async function cleanAbandonedUploads() {
  const old = await db.matchVideo.findMany({
    where: { readyAt: null, createdAt: { lt: new Date(Date.now() - ABANDONED_MS) } },
    select: { id: true },
  });
  for (const v of old) {
    await db.matchVideo.deleteMany({ where: { id: v.id } });
    await deleteVideoFiles(v.id);
  }
}
