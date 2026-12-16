"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { callAction } from "@/lib/call-action";
import { createOrganization } from "@/app/actions/orgs";
import { ORG_COLORS } from "@/lib/org-colors";

const input =
  "w-full rounded-xl bg-black/30 px-4 py-3 outline-none ring-1 ring-white/10 transition focus:ring-neon placeholder:text-white/30";

export function NewOrgForm() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [tagline, setTagline] = useState("");
  const [color, setColor] = useState<string>(ORG_COLORS[0]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    startTransition(async () => {
      const res = await callAction(() => createOrganization({ name, tagline, accentColor: color }));
      if (res.ok && res.slug) router.push(`/o/${res.slug}/admin`);
      else setError(res.message);
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-6">
      <motion.div
        layout
        className="glass relative overflow-hidden rounded-3xl p-6"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
      >
        <motion.div
          className="absolute -right-16 -top-16 h-48 w-48 rounded-full opacity-40 blur-3xl"
          animate={{ background: color }}
          aria-hidden
        />
        <p className="relative text-xs font-semibold tracking-widest text-white/50">VISTA PREVIA</p>
        <motion.h2
          key={name ? "n" : "p"}
          className="relative font-[family-name:var(--font-display)] text-5xl tracking-wide break-words"
          animate={{ color }}
        >
          {name.trim() || "Tu equipo"}
        </motion.h2>
        <p className="relative text-sm text-white/60">{tagline.trim() || "Los de los jueves"}</p>
      </motion.div>

      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold text-white/70">Nombre</span>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          maxLength={30}
          required
          autoFocus
          placeholder="Ej: Los Pibes del Jueves"
          className={input}
        />
      </label>
      <label className="flex flex-col gap-1.5">
        <span className="text-sm font-semibold text-white/70">Frase (opcional)</span>
        <input value={tagline} onChange={(e) => setTagline(e.target.value)} maxLength={60} placeholder="Ej: Fútbol 5 en Palermo" className={input} />
      </label>
      <fieldset className="flex flex-col gap-2">
        <legend className="mb-1.5 text-sm font-semibold text-white/70">Color</legend>
        <div className="flex flex-wrap gap-3">
          {ORG_COLORS.map((c) => (
            <motion.button
              key={c}
              type="button"
              aria-label={`Color ${c}`}
              aria-pressed={c === color}
              whileHover={{ scale: 1.12 }}
              whileTap={{ scale: 0.9 }}
              onClick={() => setColor(c)}
              className={`h-10 w-10 rounded-full ring-offset-2 ring-offset-pitch-950 transition ${c === color ? "ring-2 ring-white" : ""}`}
              style={{ background: c }}
            />
          ))}
        </div>
      </fieldset>

      <AnimatePresence>
        {error && (
          <motion.p
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            role="alert"
            className="rounded-xl bg-red-500/15 px-4 py-2 text-sm text-red-200"
          >
            {error}
          </motion.p>
        )}
      </AnimatePresence>

      <motion.button
        whileHover={{ scale: 1.02 }}
        whileTap={{ scale: 0.97 }}
        disabled={pending || name.trim().length < 2}
        className="rounded-2xl bg-neon px-5 py-4 text-lg font-bold text-pitch-950 shadow-[0_10px_30px_-10px_rgba(57,255,136,0.8)] disabled:opacity-40"
      >
        {pending ? "Creando…" : "Crear organización"}
      </motion.button>
    </form>
  );
}
