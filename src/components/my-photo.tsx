"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Avatar } from "./avatar";
import { resizeImage } from "@/lib/resize-image";
import { PhotoCropper } from "./photo-cropper";
import { callAction } from "@/lib/call-action";
import { updateMyPhoto } from "@/app/actions/profile";

/** Botón (avatar o link) que abre un panel para que cada uno cambie su propia foto. */
export function MyPhoto({
  name,
  photoUrl,
  variant = "avatar",
}: {
  name: string;
  photoUrl: string | null;
  variant?: "avatar" | "link";
}) {
  const [open, setOpen] = useState(false);
  return (
    <>
      {variant === "avatar" ? (
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Cambiar mi foto"
          title="Cambiar mi foto"
          className="group relative rounded-full transition hover:scale-105"
        >
          <Avatar name={name} photoUrl={photoUrl} size={34} />
          <span className="absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full bg-neon text-[9px] text-pitch-950 shadow">
            📷
          </span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="rounded-full px-3 py-1 text-xs font-semibold text-white/50 transition hover:bg-white/10 hover:text-white"
        >
          📷 {photoUrl ? "Cambiar mi foto" : "Subir mi foto"}
        </button>
      )}
      <AnimatePresence>{open && <PhotoSheet name={name} photoUrl={photoUrl} onClose={() => setOpen(false)} />}</AnimatePresence>
    </>
  );
}

function PhotoSheet({ name, photoUrl, onClose }: { name: string; photoUrl: string | null; onClose: () => void }) {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(photoUrl);
  const [remove, setRemove] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
  const [source, setSource] = useState<string | null>(photoUrl); // foto completa, para volver a encuadrar
  const [committedSource, setCommittedSource] = useState<string | null>(photoUrl);
  const [cropping, setCropping] = useState(false);
  const [pending, startTransition] = useTransition();
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  useEffect(() => {
    return () => {
      if (preview?.startsWith("blob:")) URL.revokeObjectURL(preview);
    };
  }, [preview]);

  async function pick(f: File | undefined) {
    if (!f) return;
    setError(null);
    setProcessing(true);
    try {
      const big = await resizeImage(f, 1600);
      setRemove(false);
      if (big === f) {
        // El navegador no la puede abrir (ej. HEIC): se sube tal cual y la recorta el servidor.
        setFile(f);
        setPreview(null);
        setSource(null);
        setCommittedSource(null);
        return;
      }
      setSource(URL.createObjectURL(big));
      setCropping(true);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setProcessing(false);
    }
  }

  function save() {
    const form = new FormData();
    if (file) form.set("photo", file);
    else if (remove) form.set("removePhoto", "1");
    else return onClose();
    setError(null);
    startTransition(async () => {
      const res = await callAction(() => updateMyPhoto(form));
      if (!res.ok) return setError(res.message);
      setDone(res.message);
      setTimeout(onClose, 900);
    });
  }

  const changed = Boolean(file) || remove;

  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label="Mi foto"
        initial={{ y: 80, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 80, opacity: 0 }}
        transition={{ type: "spring", stiffness: 260, damping: 26 }}
        onClick={(e) => e.stopPropagation()}
        className="glass w-full max-w-sm rounded-t-3xl bg-pitch-900/95 p-6 text-center sm:rounded-3xl"
      >
        <h2 className="font-[family-name:var(--font-display)] text-4xl tracking-wide">Mi foto</h2>
        <p className="mb-5 text-sm text-white/60">Se ve en tu carta y en todas tus organizaciones.</p>
        {cropping && source ? (
          <PhotoCropper
            key={source}
            src={source}
            onCancel={() => {
              setSource(committedSource);
              setCropping(false);
            }}
            onDone={(f, url) => {
              setCommittedSource(source);
              setFile(f);
              setPreview(url);
              setRemove(false);
              setCropping(false);
            }}
          />
        ) : (
          <motion.div
            key={preview ?? "none"}
            initial={{ scale: 0.8, rotate: -6, opacity: 0 }}
            animate={{ scale: 1, rotate: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 220, damping: 14 }}
            className="mx-auto w-fit"
          >
            <Avatar name={name} photoUrl={preview} size={150} className="!ring-4 !ring-neon/60" />
          </motion.div>
        )}
        <AnimatePresence>
          {done && (
            <motion.p initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-3 font-bold text-neon">
              {done}
            </motion.p>
          )}
        </AnimatePresence>
        <div className={`mt-5 flex flex-wrap justify-center gap-2 text-sm ${cropping ? "hidden" : ""}`}>
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            disabled={processing || pending}
            className="rounded-full bg-white/10 px-4 py-2 font-semibold transition hover:bg-white/20 disabled:opacity-50"
          >
            {processing ? "Procesando…" : preview ? "📷 Elegir otra" : "📷 Elegir foto"}
          </button>
          {source && preview && (
            <button
              type="button"
              onClick={() => setCropping(true)}
              className="rounded-full bg-white/10 px-4 py-2 font-semibold transition hover:bg-white/20"
            >
              ✥ Encuadrar
            </button>
          )}
          {preview && (
            <button
              type="button"
              onClick={() => {
                setFile(null);
                setSource(null);
                setCommittedSource(null);
                setPreview(null);
                setRemove(Boolean(photoUrl));
              }}
              className="rounded-full bg-red-500/15 px-4 py-2 font-semibold text-red-200 transition hover:bg-red-500/30"
            >
              Quitar
            </button>
          )}
        </div>
        {!cropping && file && !preview && (
          <p className="mt-2 text-xs text-white/60">Foto lista para subir (este formato no se puede encuadrar acá).</p>
        )}
        {!cropping && preview && source && (
          <p className="mt-2 text-xs text-white/40">Tocá “Encuadrar” para moverla o hacer zoom.</p>
        )}
        <input
          ref={fileRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            pick(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        {error && (
          <p role="alert" className="mt-3 rounded-xl bg-red-500/15 px-3 py-2 text-sm text-red-200">
            {error}
          </p>
        )}
        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 rounded-2xl px-4 py-3 text-sm text-white/60 hover:bg-white/10"
          >
            Cancelar
          </button>
          <motion.button
            type="button"
            whileTap={{ scale: 0.97 }}
            onClick={save}
            disabled={!changed || pending || processing || cropping}
            className="flex-[2] rounded-2xl bg-neon px-5 py-3 font-bold text-pitch-950 shadow-[0_10px_30px_-10px_rgba(57,255,136,0.8)] disabled:opacity-50"
          >
            {pending ? "Guardando…" : "Guardar"}
          </motion.button>
        </div>
      </motion.div>
    </motion.div>
  );
}
