"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { motion } from "motion/react";
import { PlayerCard } from "@/components/player-card";
import { POSITIONS } from "@/lib/positions";
import { resizeImage } from "@/lib/resize-image";
import type { AdminResult } from "@/app/actions/admin";

export type EditablePlayer = {
  id: string;
  name: string;
  nickname: string | null;
  position: string | null;
  photoUrl: string | null;
};

const input =
  "w-full rounded-xl bg-black/30 px-4 py-3 outline-none ring-1 ring-white/10 transition focus:ring-neon placeholder:text-white/30";

/** Modal para convocar o editar un jugador, con vista previa de la carta en vivo. */
export function PlayerEditor({
  player,
  onClose,
  onSubmit,
}: {
  player: EditablePlayer | null; // null = convocar nuevo
  onClose: () => void;
  onSubmit: (form: FormData) => Promise<AdminResult>;
}) {
  const isNew = !player;
  const [name, setName] = useState(player?.name ?? "");
  const [nickname, setNickname] = useState(player?.nickname ?? "");
  const [position, setPosition] = useState(player?.position ?? "");
  const [photo, setPhoto] = useState<File | null>(null);
  const [preview, setPreview] = useState<string | null>(player?.photoUrl ?? null);
  const [removePhoto, setRemovePhoto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [processing, setProcessing] = useState(false);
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

  async function pickPhoto(file: File | undefined) {
    if (!file) return;
    setError(null);
    setProcessing(true);
    try {
      const small = await resizeImage(file);
      setPhoto(small);
      setPreview(URL.createObjectURL(small));
      setRemovePhoto(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setProcessing(false);
    }
  }

  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    form.delete("photoPicker");
    if (photo) form.set("photo", photo);
    if (removePhoto) form.set("removePhoto", "1");
    setError(null);
    startTransition(async () => {
      const res = await onSubmit(form);
      if (!res.ok) setError(res.message);
    });
  }

  return (
    <motion.div
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      onClick={onClose}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-label={isNew ? "Convocar jugador" : `Editar a ${player.name}`}
        initial={{ y: 80, opacity: 0, scale: 0.96 }}
        animate={{ y: 0, opacity: 1, scale: 1 }}
        exit={{ y: 80, opacity: 0 }}
        transition={{ type: "spring", stiffness: 260, damping: 26 }}
        onClick={(e) => e.stopPropagation()}
        className="glass max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-t-3xl bg-pitch-900/90 p-6 sm:rounded-3xl"
      >
        <div className="mb-5 flex items-center justify-between">
          <h2 className="font-[family-name:var(--font-display)] text-4xl tracking-wide">
            {isNew ? "Convocar jugador" : "Editar jugador"}
          </h2>
          <button onClick={onClose} className="rounded-full px-3 py-1 text-white/60 hover:bg-white/10 hover:text-white" aria-label="Cerrar">
            ✕
          </button>
        </div>

        <form onSubmit={submit} className="grid gap-6 sm:grid-cols-[1fr_220px]">
          <div className="flex flex-col gap-3">
            {isNew && (
              <div className="grid grid-cols-[1fr_auto] gap-3">
                <input name="dni" inputMode="numeric" required placeholder="DNI" aria-label="DNI" className={input} />
                <select name="role" aria-label="Rol" defaultValue="MEMBER" className={input}>
                  <option value="MEMBER">Jugador</option>
                  <option value="ORGANIZER">Organizador</option>
                </select>
              </div>
            )}
            <input
              name="name"
              required
              placeholder="Nombre y apellido"
              aria-label="Nombre y apellido"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className={input}
            />
            <div className="grid grid-cols-2 gap-3">
              <input
                name="nickname"
                placeholder="Apodo (opcional)"
                aria-label="Apodo"
                maxLength={16}
                value={nickname}
                onChange={(e) => setNickname(e.target.value)}
                className={input}
              />
              <select name="position" aria-label="Posición" value={position} onChange={(e) => setPosition(e.target.value)} className={input}>
                <option value="">Posición</option>
                {POSITIONS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </div>

            <div
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                pickPhoto(e.dataTransfer.files[0]);
              }}
              className="flex flex-col items-center gap-2 rounded-2xl border-2 border-dashed border-white/15 p-5 text-center text-sm text-white/60 transition hover:border-neon/60"
            >
              <span className="text-3xl" aria-hidden>
                📸
              </span>
              <span>Arrastrá una foto o</span>
              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  className="rounded-full bg-white/10 px-4 py-1.5 font-semibold text-white transition hover:bg-white/20"
                >
                  {processing ? "Procesando…" : preview ? "Cambiar foto" : "Elegir foto"}
                </button>
                {preview && (
                  <button
                    type="button"
                    onClick={() => {
                      setPhoto(null);
                      setPreview(null);
                      setRemovePhoto(!isNew);
                    }}
                    className="rounded-full bg-red-500/15 px-4 py-1.5 font-semibold text-red-200 transition hover:bg-red-500/30"
                  >
                    Quitar
                  </button>
                )}
              </div>
              <span className="text-xs text-white/40">Se recorta cuadrada, centrada en la cara.</span>
              <input
                ref={fileRef}
                name="photoPicker"
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => pickPhoto(e.target.files?.[0])}
              />
            </div>

            {error && (
              <p role="alert" className="rounded-xl bg-red-500/15 px-3 py-2 text-sm text-red-200">
                {error}
              </p>
            )}

            <motion.button
              whileTap={{ scale: 0.97 }}
              disabled={pending || processing}
              className="mt-1 rounded-2xl bg-neon px-5 py-3.5 font-bold text-pitch-950 shadow-[0_10px_30px_-10px_rgba(57,255,136,0.8)] transition disabled:opacity-50"
            >
              {pending ? "Guardando…" : isNew ? "Convocar" : "Guardar cambios"}
            </motion.button>
          </div>

          <div className="flex flex-col items-center gap-2">
            <span className="text-xs font-semibold tracking-widest text-white/40">VISTA PREVIA</span>
            <PlayerCard
              name={name || "Jugador"}
              nickname={nickname}
              photoUrl={preview}
              position={position || null}
              stats={null}
              flippable={false}
              animateIn={false}
            />
          </div>
        </form>
      </motion.div>
    </motion.div>
  );
}
