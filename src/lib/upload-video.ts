import { VIDEO_CHUNK_BYTES } from "./video-limits";

const RETRIES = 6;

export class UploadError extends Error {}

type PartResponse = { status: number; body: { received?: number; done?: boolean; error?: string } };

/** XHR en vez de fetch: es la única forma de saber cuánto va subiendo. */
function putPart(url: string, part: Blob, onProgress: (sent: number) => void) {
  return new Promise<PartResponse>((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.responseType = "json";
    xhr.setRequestHeader("Content-Type", "application/octet-stream");
    xhr.upload.onprogress = (e) => onProgress(e.loaded);
    xhr.onload = () => resolve({ status: xhr.status, body: xhr.response ?? {} });
    xhr.onerror = () => reject(new Error("sin conexión"));
    xhr.send(part);
  });
}

/** Saca una portada y la duración en el navegador. Si no puede leer el formato, sigue sin portada. */
export async function readVideoInfo(file: File): Promise<{ duration: number | null; poster: Blob | null }> {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.muted = true;
  video.playsInline = true;
  video.preload = "auto";
  const wait = (event: string) =>
    new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error("timeout")), 8000);
      video.addEventListener(event, () => (clearTimeout(timer), resolve()), { once: true });
      video.addEventListener("error", () => (clearTimeout(timer), reject(new Error("formato"))), { once: true });
    });
  let duration: number | null = null;
  try {
    const loaded = wait("loadeddata");
    video.src = url;
    video.load(); // iPhone no carga nada hasta que se lo piden
    await loaded;
    if (Number.isFinite(video.duration)) duration = Math.max(1, Math.round(video.duration));
    const seeked = wait("seeked");
    video.currentTime = Math.min(1, (duration ?? 1) / 2);
    await seeked;
    if (!video.videoWidth) return { duration, poster: null };
    const scale = Math.min(1, 960 / Math.max(video.videoWidth, video.videoHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    canvas.getContext("2d")!.drawImage(video, 0, 0, canvas.width, canvas.height);
    const poster = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", 0.85));
    return { duration, poster };
  } catch {
    return { duration, poster: null };
  } finally {
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
  }
}

/** Usa el nombre del archivo como título, salvo que sea el que pone la cámara (VID_2026…, IMG_1234…). */
export function titleFromName(name: string) {
  const base = name.replace(/\.[^.]+$/, "").replace(/[_]+/g, " ").trim();
  if (/^(vid|img|mov|mvi|pxl|dsc|gopr|gx|dji|whatsapp|video|screen|trim|\d)/i.test(base) || !/\p{L}{3}/u.test(base)) return null;
  return base.slice(0, 80);
}

/** Sube un video en partes, reintentando si se corta la conexión. */
export async function uploadVideo(matchId: string, file: File, onProgress: (fraction: number) => void) {
  const { duration, poster } = await readVideoInfo(file);
  const res = await fetch("/api/videos", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ matchId, size: file.size, title: titleFromName(file.name), duration }),
  });
  const created = (await res.json().catch(() => ({}))) as { id?: string; error?: string };
  if (!created.id) throw new UploadError(created.error ?? "No pude empezar la subida.");

  // La portada va primero: así el video ya aparece con ella. Si falla, no importa.
  if (poster) await fetch(`/api/videos/${created.id}/poster`, { method: "PUT", body: poster }).catch(() => {});

  let offset = 0;
  let failures = 0;
  for (;;) {
    let part: PartResponse | null = null;
    try {
      const sentBefore = offset;
      part = await putPart(`/api/videos/${created.id}?offset=${offset}`, file.slice(offset, offset + VIDEO_CHUNK_BYTES), (sent) =>
        onProgress(Math.min(1, (sentBefore + sent) / file.size)),
      );
    } catch {
      // sin conexión: se reintenta abajo
    }
    if (part?.status === 200) {
      if (part.body.done) return;
      offset = part.body.received ?? offset;
      failures = 0;
      continue;
    }
    // El server ya tenía más (o menos) de lo que creíamos: seguimos desde ahí.
    if (part?.status === 409 && typeof part.body.received === "number") offset = part.body.received;
    else if (part && part.status >= 400 && part.status < 500 && part.status !== 423) {
      throw new UploadError(part.body.error ?? "No se pudo subir el video.");
    }
    if (++failures > RETRIES) throw new UploadError("Se cortó la conexión. Probá de nuevo.");
    await new Promise((r) => setTimeout(r, Math.min(15_000, 1000 * 2 ** (failures - 1))));
  }
}
