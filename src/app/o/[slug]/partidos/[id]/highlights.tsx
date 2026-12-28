"use client";

import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { callAction } from "@/lib/call-action";
import { uploadVideo, UploadError } from "@/lib/upload-video";
import { MAX_VIDEO_BYTES } from "@/lib/video-limits";
import { deleteVideo, renameVideo } from "@/app/actions/videos";
import type { MatchResult } from "@/app/actions/matches";

export type Video = {
  id: string;
  title: string | null;
  label: string;
  duration: number | null;
  hasPoster: boolean;
  uploadedBy: string | null;
};
type Upload = { key: string; file: File; progress: number; state: "waiting" | "uploading" | "error"; error?: string };

function clock(seconds: number) {
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

/** Avisa antes de cerrar la página y evita que se apague la pantalla del celu mientras se sube. */
async function whileUploading(work: () => Promise<void>) {
  const warn = (e: BeforeUnloadEvent) => e.preventDefault();
  window.addEventListener("beforeunload", warn);
  const lock = await navigator.wakeLock?.request("screen").catch(() => null);
  try {
    await work();
  } finally {
    window.removeEventListener("beforeunload", warn);
    await lock?.release().catch(() => {});
  }
}

export function Highlights({
  slug,
  matchId,
  videos,
  canManage,
  onResult,
}: {
  slug: string;
  matchId: string;
  videos: Video[];
  canManage: boolean;
  onResult: (r: MatchResult) => void;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const queue = useRef<Upload[]>([]);
  const running = useRef(false);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);
  const openIndex = videos.findIndex((v) => v.id === openId);

  const patch = (key: string, change: Partial<Upload>) => setUploads((list) => list.map((u) => (u.key === key ? { ...u, ...change } : u)));

  // De a uno por vez: con varios juntos, en 4G no termina ninguno.
  async function drain() {
    if (running.current) return;
    running.current = true;
    await whileUploading(async () => {
      for (let next = queue.current.shift(); next; next = queue.current.shift()) {
        const { key, file } = next;
        patch(key, { state: "uploading", progress: 0, error: undefined });
        try {
          await uploadVideo(matchId, file, (progress) => patch(key, { progress }));
          setUploads((list) => list.filter((u) => u.key !== key));
          onResult({ ok: true, message: "¡Video subido! 🎬" });
          router.refresh();
        } catch (e) {
          patch(key, { state: "error", error: e instanceof UploadError ? e.message : "No se pudo subir. Revisá tu conexión." });
        }
      }
    });
    running.current = false;
  }

  function enqueue(items: Upload[]) {
    queue.current.push(...items);
    void drain();
  }

  function pick(files: FileList | null) {
    const items = Array.from(files ?? []).map((file): Upload => {
      const tooBig = file.size > MAX_VIDEO_BYTES;
      return { key: crypto.randomUUID(), file, progress: 0, state: tooBig ? "error" : "waiting", error: tooBig ? "Pesa más de 1 GB. Recortalo y probá de nuevo." : undefined };
    });
    setUploads((list) => [...list, ...items]);
    enqueue(items.filter((u) => u.state === "waiting"));
    if (input.current) input.current.value = ""; // para poder elegir el mismo archivo otra vez
  }

  function retry(u: Upload) {
    patch(u.key, { state: "waiting", error: undefined });
    enqueue([u]);
  }

  return (
    <section>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-[family-name:var(--font-display)] text-4xl tracking-wide">🎬 Highlights</h2>
        {canManage && (
          <>
            <input ref={input} type="file" accept="video/*" multiple hidden onChange={(e) => pick(e.target.files)} aria-label="Elegir videos" />
            <motion.button
              whileHover={{ scale: 1.04 }}
              whileTap={{ scale: 0.95 }}
              onClick={() => input.current?.click()}
              className="rounded-2xl bg-neon px-5 py-3 font-bold text-pitch-950 shadow-[0_10px_30px_-10px_rgba(57,255,136,0.8)]"
            >
              + Subir videos
            </motion.button>
          </>
        )}
      </div>

      {uploads.length > 0 && (
        <ul className="mb-4 flex flex-col gap-2" aria-label="Subidas en curso">
          <AnimatePresence>
            {uploads.map((u) => (
              <motion.li key={u.key} layout initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.95 }} className="glass rounded-2xl px-4 py-3 text-sm">
                <div className="flex items-center justify-between gap-3">
                  <span className="min-w-0 truncate font-semibold">{u.file.name}</span>
                  {u.state === "error" ? (
                    <span className="flex shrink-0 gap-1">
                      {u.file.size <= MAX_VIDEO_BYTES && (
                        <button onClick={() => retry(u)} className="rounded-full bg-white/10 px-3 py-1 font-semibold hover:bg-white/20">
                          Reintentar
                        </button>
                      )}
                      <button
                        onClick={() => setUploads((list) => list.filter((x) => x.key !== u.key))}
                        className="rounded-full px-2 text-white/50 hover:bg-white/10 hover:text-white"
                        aria-label={`Descartar ${u.file.name}`}
                      >
                        ✕
                      </button>
                    </span>
                  ) : (
                    <span className="shrink-0 tabular-nums text-white/60">{u.state === "waiting" ? "En espera" : `${Math.floor(u.progress * 100)}%`}</span>
                  )}
                </div>
                {u.error ? (
                  <p role="alert" className="mt-1 text-red-200">
                    {u.error}
                  </p>
                ) : (
                  <div className="mt-2 h-2 overflow-hidden rounded-full bg-white/10">
                    <div className="h-full rounded-full bg-neon transition-[width] duration-300" style={{ width: `${u.progress * 100}%` }} />
                  </div>
                )}
              </motion.li>
            ))}
          </AnimatePresence>
          {uploads.some((u) => u.state !== "error") && <li className="px-1 text-xs text-white/50">No cierres esta pantalla hasta que termine.</li>}
        </ul>
      )}

      {videos.length === 0 ? (
        <p className="glass rounded-3xl p-8 text-center text-white/50">Todavía no hay videos. Subí los goles y las mejores jugadas.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 lg:grid-cols-3">
          {videos.map((v, i) => (
            <motion.li key={v.id} initial={{ opacity: 0, scale: 0.9 }} animate={{ opacity: 1, scale: 1, transition: { delay: Math.min(i, 8) * 0.04 } }}>
              <button onClick={() => setOpenId(v.id)} className="group block w-full text-left" aria-label={`Ver ${v.label}`}>
                <span className="relative block aspect-video overflow-hidden rounded-2xl bg-black/40 ring-1 ring-white/10 transition group-hover:ring-neon">
                  {v.hasPoster && (
                    // eslint-disable-next-line @next/next/no-img-element -- requiere sesión, next/image no manda la cookie
                    <img src={`/api/videos/${v.id}/poster`} alt="" loading="lazy" className="h-full w-full object-cover transition duration-300 group-hover:scale-105" />
                  )}
                  <span className="absolute inset-0 flex items-center justify-center">
                    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-black/60 pl-1 text-xl text-white transition group-hover:bg-neon group-hover:text-pitch-950" aria-hidden>
                      ▶
                    </span>
                  </span>
                  {v.duration !== null && (
                    <span className="absolute bottom-2 right-2 rounded-md bg-black/70 px-1.5 py-0.5 text-xs font-semibold tabular-nums">{clock(v.duration)}</span>
                  )}
                </span>
                <span className="mt-1.5 block truncate px-1 text-sm font-semibold">{v.label}</span>
              </button>
            </motion.li>
          ))}
        </ul>
      )}

      <AnimatePresence>
        {openIndex >= 0 && (
          <Player
            slug={slug}
            video={videos[openIndex]!}
            position={`${openIndex + 1} de ${videos.length}`}
            canManage={canManage}
            onClose={() => setOpenId(null)}
            onPrev={openIndex > 0 ? () => setOpenId(videos[openIndex - 1]!.id) : undefined}
            onNext={openIndex < videos.length - 1 ? () => setOpenId(videos[openIndex + 1]!.id) : undefined}
            onResult={onResult}
          />
        )}
      </AnimatePresence>
    </section>
  );
}

function Player({
  slug,
  video,
  position,
  canManage,
  onClose,
  onPrev,
  onNext,
  onResult,
}: {
  slug: string;
  video: Video;
  position: string;
  canManage: boolean;
  onClose: () => void;
  onPrev?: () => void;
  onNext?: () => void;
  onResult: (r: MatchResult) => void;
}) {
  const closeButton = useRef<HTMLButtonElement>(null);
  const close = useCallback(() => onClose(), [onClose]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close]);

  useEffect(() => {
    const before = document.activeElement as HTMLElement | null;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButton.current?.focus();
    return () => {
      document.body.style.overflow = overflow;
      before?.focus();
    };
  }, []);

  const navCls = "rounded-full bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/20 disabled:opacity-30";
  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label={video.label}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={(e) => e.target === e.currentTarget && onClose()}
      className="fixed inset-0 z-40 flex flex-col items-center justify-center gap-3 overflow-y-auto bg-pitch-950 p-4"
    >
      <div className="flex w-full max-w-4xl items-center justify-between gap-3">
        <div className="min-w-0">
          <p className="truncate text-lg font-semibold">{video.label}</p>
          <p className="text-xs text-white/50">
            {position}
            {video.uploadedBy && ` · Lo subió ${video.uploadedBy}`}
          </p>
        </div>
        <button ref={closeButton} onClick={onClose} className="shrink-0 rounded-full bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/20">
          ✕ Cerrar
        </button>
      </div>
      <Screen key={video.id} video={video} />
      <div className="flex w-full max-w-4xl items-center justify-between gap-3">
        <button onClick={onPrev} disabled={!onPrev} className={navCls}>
          ← Anterior
        </button>
        <button onClick={onNext} disabled={!onNext} className={navCls}>
          Siguiente →
        </button>
      </div>
      {canManage && <Manage key={`m-${video.id}`} slug={slug} video={video} onDeleted={onClose} onResult={onResult} />}
    </motion.div>
  );
}

function Screen({ video }: { video: Video }) {
  const [failed, setFailed] = useState(false);
  const src = `/api/videos/${video.id}`;
  if (failed) {
    return (
      <div className="glass w-full max-w-4xl rounded-2xl p-8 text-center">
        <p>Este dispositivo no puede reproducir el video.</p>
        <a href={src} download className="mt-3 inline-block rounded-2xl bg-neon px-5 py-2.5 font-bold text-pitch-950">
          Descargarlo
        </a>
      </div>
    );
  }
  return (
    <video
      src={src}
      poster={video.hasPoster ? `${src}/poster` : undefined}
      controls
      autoPlay
      playsInline
      onError={() => setFailed(true)}
      className="max-h-[65vh] w-full max-w-4xl rounded-2xl bg-black"
    />
  );
}

function Manage({ slug, video, onDeleted, onResult }: { slug: string; video: Video; onDeleted: () => void; onResult: (r: MatchResult) => void }) {
  const [title, setTitle] = useState(video.title ?? "");
  const [confirming, setConfirming] = useState(false);
  const [pending, startTransition] = useTransition();

  function run(fn: () => Promise<MatchResult>, after?: () => void) {
    startTransition(async () => {
      const res = await callAction(fn);
      onResult(res);
      if (res.ok) after?.();
    });
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        run(() => renameVideo(slug, video.id, title));
      }}
      className="flex w-full max-w-4xl flex-wrap items-center gap-2"
    >
      <input
        value={title}
        onChange={(e) => setTitle(e.target.value)}
        maxLength={80}
        placeholder="Título (ej: Golazo de Eze)"
        aria-label="Título del video"
        className="min-w-0 flex-1 basis-52 rounded-xl bg-black/30 px-4 py-2.5 outline-none ring-1 ring-white/10 focus:ring-neon"
      />
      <button disabled={pending || title.trim() === (video.title ?? "")} className="rounded-2xl bg-white/10 px-4 py-2.5 text-sm font-semibold hover:bg-white/20 disabled:opacity-40">
        Guardar título
      </button>
      <button
        type="button"
        disabled={pending}
        onClick={() => (confirming ? run(() => deleteVideo(slug, video.id), onDeleted) : setConfirming(true))}
        className={`rounded-2xl px-4 py-2.5 text-sm ${confirming ? "bg-red-500/20 font-semibold text-red-200 hover:bg-red-500/40" : "text-white/50 hover:bg-white/10 hover:text-white"}`}
      >
        {confirming ? "¿Seguro? Borrar video" : "Borrar"}
      </button>
    </form>
  );
}
