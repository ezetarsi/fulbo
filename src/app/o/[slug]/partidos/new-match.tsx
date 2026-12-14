"use client";

import { useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { DateTimePicker } from "@/components/date-time-picker";
import { createMatch } from "@/app/actions/matches";
import { callAction } from "@/lib/call-action";

const CUPOS = [10, 12, 14, 16];

export function NewMatch({ slug }: { slug: string }) {
  const [open, setOpen] = useState(false);
  const [day, setDay] = useState<Date | null>(null);
  const [time, setTime] = useState("21:00");
  const [location, setLocation] = useState("");
  const [address, setAddress] = useState("");
  const [cupo, setCupo] = useState(10);
  const [joinMe, setJoinMe] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit() {
    if (!day) return setError("Elegí el día en el calendario.");
    if (!/^\d{2}:\d{2}$/.test(time)) return setError("Elegí el horario.");
    const [h, m] = time.split(":").map(Number);
    const startsAt = new Date(day);
    startsAt.setHours(h!, m!, 0, 0);
    const form = new FormData();
    form.set("startsAt", startsAt.toISOString());
    form.set("location", location);
    form.set("address", address);
    form.set("maxPlayers", String(cupo));
    if (joinMe) form.set("joinMe", "1");
    setError(null);
    startTransition(async () => {
      const res = await callAction(() => createMatch(slug, form));
      if (res && !res.ok) setError(res.message);
    });
  }

  const summary =
    day &&
    `${day.toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" })} a las ${time}`;

  return (
    <>
      <motion.button
        whileHover={{ scale: 1.03 }}
        whileTap={{ scale: 0.96 }}
        onClick={() => setOpen(true)}
        className="rounded-2xl bg-neon px-5 py-3 font-bold text-pitch-950 shadow-[0_10px_30px_-10px_rgba(57,255,136,0.8)]"
      >
        + Nuevo partido
      </motion.button>
      <AnimatePresence>
        {open && (
          <motion.div
            className="fixed inset-0 z-40 flex items-end justify-center bg-black/60 backdrop-blur-sm sm:items-center sm:p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
          >
            <motion.div
              role="dialog"
              aria-modal="true"
              aria-label="Nuevo partido"
              initial={{ y: 80, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 80, opacity: 0 }}
              transition={{ type: "spring", stiffness: 260, damping: 26 }}
              onClick={(e) => e.stopPropagation()}
              className="glass max-h-[94vh] w-full max-w-2xl overflow-y-auto rounded-t-3xl bg-pitch-900/95 p-6 sm:rounded-3xl"
            >
              <div className="mb-5 flex items-center justify-between">
                <h2 className="font-[family-name:var(--font-display)] text-4xl tracking-wide">Nuevo partido</h2>
                <button onClick={() => setOpen(false)} className="rounded-full px-3 py-1 text-white/60 hover:bg-white/10" aria-label="Cerrar">
                  ✕
                </button>
              </div>

              <DateTimePicker day={day} time={time} onDay={setDay} onTime={setTime} />

              <div className="mt-5 grid gap-3 sm:grid-cols-[1fr_auto]">
                <input
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  maxLength={80}
                  placeholder="Lugar (ej: Cancha 3, Club Ferro)"
                  aria-label="Lugar"
                  className="rounded-xl bg-black/30 px-4 py-3 outline-none ring-1 ring-white/10 focus:ring-neon"
                />
                <div className="flex items-center gap-1 rounded-xl bg-black/30 p-1 ring-1 ring-white/10" role="group" aria-label="Cupo">
                  {CUPOS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setCupo(c)}
                      aria-pressed={cupo === c}
                      className={`rounded-lg px-3 py-2 text-sm font-bold transition ${cupo === c ? "bg-neon text-pitch-950" : "text-white/60 hover:bg-white/10"}`}
                    >
                      {c}
                    </button>
                  ))}
                </div>
              </div>
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                maxLength={160}
                placeholder="📍 Dirección (ej: Av. Corrientes 1234, CABA)"
                aria-label="Dirección"
                className="mt-3 w-full rounded-xl bg-black/30 px-4 py-3 outline-none ring-1 ring-white/10 focus:ring-neon"
              />
              <label className="mt-3 flex items-center gap-2 text-sm text-white/70">
                <input type="checkbox" checked={joinMe} onChange={(e) => setJoinMe(e.target.checked)} className="accent-[#39ff88]" />
                Anotarme yo también
              </label>

              {error && (
                <p role="alert" className="mt-3 rounded-xl bg-red-500/15 px-3 py-2 text-sm text-red-200">
                  {error}
                </p>
              )}

              <motion.button
                whileTap={{ scale: 0.97 }}
                onClick={submit}
                disabled={pending || !day}
                className="mt-5 w-full rounded-2xl bg-neon px-5 py-4 font-bold text-pitch-950 shadow-[0_10px_30px_-10px_rgba(57,255,136,0.8)] disabled:opacity-40"
              >
                {pending ? "Creando…" : summary ? `Crear partido · ${summary}` : "Elegí un día"}
              </motion.button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
