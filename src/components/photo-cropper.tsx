"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";

const OUT = 640; // lado de la foto cuadrada que se sube (el servidor la deja en 512)
const MAX_ZOOM = 4;
const NUDGE = 0.04; // cuánto mueve cada flecha, en fracción del recuadro

type View = { z: number; x: number; y: number }; // x/y: desplazamiento en fracción del recuadro

/**
 * Editor para encuadrar la foto antes de guardarla: se arrastra para moverla
 * (arriba, abajo, costados), se hace zoom con el control, la rueda o pellizcando,
 * y las flechas la corren de a poquito. Devuelve un recorte cuadrado en webp.
 */
/** Usar con key={src} para que se reinicie al cambiar de foto. */
export function PhotoCropper({
  src,
  onCancel,
  onDone,
}: {
  src: string;
  onCancel: () => void;
  onDone: (file: File, previewUrl: string) => void;
}) {
  const boxRef = useRef<HTMLDivElement>(null);
  const imgRef = useRef<HTMLImageElement>(null);
  const [natural, setNatural] = useState<{ w: number; h: number } | null>(null);
  const [view, setView] = useState<View>({ z: 1, x: 0, y: 0 });
  const [failed, setFailed] = useState(false);
  const [saving, setSaving] = useState(false);
  const pointers = useRef(new Map<number, { x: number; y: number }>());
  const pinch = useRef<{ dist: number; z: number } | null>(null);

  // Tamaño de la imagen en fracción del recuadro, con zoom 1 = la cubre justo.
  const base = natural
    ? { w: natural.w / Math.min(natural.w, natural.h), h: natural.h / Math.min(natural.w, natural.h) }
    : { w: 1, h: 1 };

  function clamp(v: View): View {
    const z = Math.min(MAX_ZOOM, Math.max(1, v.z));
    const mx = (base.w * z - 1) / 2;
    const my = (base.h * z - 1) / 2;
    return { z, x: Math.min(mx, Math.max(-mx, v.x)), y: Math.min(my, Math.max(-my, v.y)) };
  }

  const update = (fn: (v: View) => View) => setView((v) => clamp(fn(v)));

  const clampRef = useRef(clamp);
  useLayoutEffect(() => {
    clampRef.current = clamp;
  });

  // Rueda del mouse: zoom (listener nativo para poder cancelar el scroll de la página).
  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const factor = Math.exp(-e.deltaY * 0.0015);
      setView((v) => clampRef.current({ ...v, z: v.z * factor }));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  function onPointerDown(e: React.PointerEvent) {
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size === 2) {
      const [a, b] = [...pointers.current.values()];
      pinch.current = { dist: Math.hypot(a.x - b.x, a.y - b.y), z: view.z };
    }
  }

  function onPointerMove(e: React.PointerEvent) {
    const prev = pointers.current.get(e.pointerId);
    if (!prev || !boxRef.current) return;
    const size = boxRef.current.clientWidth;
    pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointers.current.size >= 2 && pinch.current) {
      const [a, b] = [...pointers.current.values()];
      const dist = Math.hypot(a.x - b.x, a.y - b.y);
      const z0 = pinch.current.z;
      const d0 = pinch.current.dist;
      update((v) => ({ ...v, z: (z0 * dist) / d0 }));
      return;
    }
    const dx = (e.clientX - prev.x) / size;
    const dy = (e.clientY - prev.y) / size;
    update((v) => ({ ...v, x: v.x + dx, y: v.y + dy }));
  }

  function onPointerUp(e: React.PointerEvent) {
    pointers.current.delete(e.pointerId);
    if (pointers.current.size < 2) pinch.current = null;
  }

  function onKeyDown(e: React.KeyboardEvent) {
    const moves: Record<string, [number, number]> = {
      ArrowUp: [0, -NUDGE],
      ArrowDown: [0, NUDGE],
      ArrowLeft: [-NUDGE, 0],
      ArrowRight: [NUDGE, 0],
    };
    const m = moves[e.key];
    if (m) {
      e.preventDefault();
      update((v) => ({ ...v, x: v.x + m[0], y: v.y + m[1] }));
    } else if (e.key === "+" || e.key === "=") update((v) => ({ ...v, z: v.z * 1.1 }));
    else if (e.key === "-") update((v) => ({ ...v, z: v.z / 1.1 }));
  }

  async function apply() {
    const img = imgRef.current;
    if (!img || !natural) return;
    setSaving(true);
    try {
      // Pasamos el recuadro visible a coordenadas de la imagen original.
      const scale = Math.min(natural.w, natural.h); // px de imagen por recuadro con zoom 1
      const side = scale / view.z;
      const sx = natural.w / 2 - (view.x * scale) / view.z - side / 2;
      const sy = natural.h / 2 - (view.y * scale) / view.z - side / 2;
      const canvas = document.createElement("canvas");
      canvas.width = OUT;
      canvas.height = OUT;
      const ctx = canvas.getContext("2d")!;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(img, sx, sy, side, side, 0, 0, OUT, OUT);
      const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/webp", 0.9));
      if (!blob) throw new Error("no blob");
      const file = new File([blob], "foto.webp", { type: "image/webp" });
      onDone(file, URL.createObjectURL(file));
    } catch {
      setFailed(true);
    } finally {
      setSaving(false);
    }
  }

  const arrow =
    "flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-lg font-bold text-white transition hover:bg-white/20 active:scale-95";

  return (
    <div className="flex w-full flex-col items-center gap-3">
      <div
        ref={boxRef}
        tabIndex={0}
        role="application"
        aria-label="Encuadre de la foto. Arrastrá para moverla, usá las flechas o la rueda para el zoom."
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onKeyDown={onKeyDown}
        className="relative aspect-square w-full max-w-[260px] cursor-grab touch-none select-none overflow-hidden rounded-2xl bg-black/40 outline-none ring-2 ring-neon/60 focus-visible:ring-4 active:cursor-grabbing"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          ref={(el) => {
            imgRef.current = el;
            // Si ya estaba en caché, onLoad puede haber pasado antes de hidratar.
            if (el?.complete && el.naturalWidth && !natural) setNatural({ w: el.naturalWidth, h: el.naturalHeight });
          }}
          src={src}
          alt="Foto a encuadrar"
          draggable={false}
          onLoad={(e) => setNatural({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })}
          onError={() => setFailed(true)}
          className="pointer-events-none absolute left-1/2 top-1/2 max-w-none"
          style={{
            width: `${base.w * view.z * 100}%`,
            height: `${base.h * view.z * 100}%`,
            transform: `translate(calc(-50% + ${(view.x / (base.w * view.z)) * 100}%), calc(-50% + ${(view.y / (base.h * view.z)) * 100}%))`,
            opacity: natural ? 1 : 0,
          }}
        />
        {/* Guías: tercios y el círculo del avatar */}
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute inset-y-0 left-1/3 w-px bg-white/20" />
          <div className="absolute inset-y-0 left-2/3 w-px bg-white/20" />
          <div className="absolute inset-x-0 top-1/3 h-px bg-white/20" />
          <div className="absolute inset-x-0 top-2/3 h-px bg-white/20" />
          <div className="absolute inset-0 rounded-full ring-1 ring-white/50 ring-inset" />
        </div>
        {!natural && !failed && (
          <div className="absolute inset-0 flex items-center justify-center text-sm text-white/50">Cargando…</div>
        )}
      </div>

      <p className="text-xs text-white/50">Arrastrá la foto para encuadrarla. Pellizcá o usá el control para el zoom.</p>

      <div className="grid grid-cols-3 gap-1" aria-label="Mover foto">
        <span />
        <button type="button" className={arrow} aria-label="Subir" onClick={() => update((v) => ({ ...v, y: v.y - NUDGE }))}>
          ↑
        </button>
        <span />
        <button type="button" className={arrow} aria-label="Izquierda" onClick={() => update((v) => ({ ...v, x: v.x - NUDGE }))}>
          ←
        </button>
        <button
          type="button"
          className={`${arrow} text-xs`}
          aria-label="Centrar"
          title="Centrar"
          onClick={() => setView({ z: 1, x: 0, y: 0 })}
        >
          ⟲
        </button>
        <button type="button" className={arrow} aria-label="Derecha" onClick={() => update((v) => ({ ...v, x: v.x + NUDGE }))}>
          →
        </button>
        <span />
        <button type="button" className={arrow} aria-label="Bajar" onClick={() => update((v) => ({ ...v, y: v.y + NUDGE }))}>
          ↓
        </button>
        <span />
      </div>

      <label className="flex w-full max-w-[260px] items-center gap-2 text-sm text-white/60">
        <span aria-hidden>−</span>
        <input
          type="range"
          min={1}
          max={MAX_ZOOM}
          step={0.01}
          value={view.z}
          onChange={(e) => update((v) => ({ ...v, z: Number(e.target.value) }))}
          aria-label="Zoom"
          className="flex-1 accent-neon"
        />
        <span aria-hidden>+</span>
      </label>

      {failed && (
        <p role="alert" className="rounded-xl bg-red-500/15 px-3 py-2 text-sm text-red-200">
          No pude abrir la foto para encuadrarla. Probá con otra.
        </p>
      )}

      <div className="flex w-full max-w-[260px] gap-2">
        <button type="button" onClick={onCancel} className="flex-1 rounded-2xl px-3 py-2 text-sm text-white/60 hover:bg-white/10">
          Cancelar
        </button>
        <button
          type="button"
          onClick={apply}
          disabled={!natural || saving}
          className="flex-[2] rounded-2xl bg-neon px-3 py-2 text-sm font-bold text-pitch-950 disabled:opacity-50"
        >
          {saving ? "…" : "Listo"}
        </button>
      </div>
    </div>
  );
}
