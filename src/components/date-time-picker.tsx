"use client";

import { useMemo, useState } from "react";
import { AnimatePresence, motion } from "motion/react";

const WEEKDAYS = ["L", "M", "M", "J", "V", "S", "D"];
const MONTHS = ["Enero", "Febrero", "Marzo", "Abril", "Mayo", "Junio", "Julio", "Agosto", "Septiembre", "Octubre", "Noviembre", "Diciembre"];
const SLOTS = ["18:00", "19:00", "19:30", "20:00", "20:30", "21:00", "21:30", "22:00", "22:30", "23:00"];

const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** Calendario + horario. Devuelve la fecha en hora local del navegador (Argentina). */
export function DateTimePicker({
  day,
  time,
  onDay,
  onTime,
}: {
  day: Date | null;
  time: string;
  onDay: (d: Date) => void;
  onTime: (t: string) => void;
}) {
  const today = useMemo(() => {
    const t = new Date();
    t.setHours(0, 0, 0, 0);
    return t;
  }, []);
  const [cursor, setCursor] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [dir, setDir] = useState(1);
  const [custom, setCustom] = useState(!SLOTS.includes(time));

  const cells = useMemo(() => {
    const first = new Date(cursor);
    const offset = (first.getDay() + 6) % 7; // lunes = 0
    const daysInMonth = new Date(cursor.getFullYear(), cursor.getMonth() + 1, 0).getDate();
    const out: (Date | null)[] = Array(offset).fill(null);
    for (let d = 1; d <= daysInMonth; d++) out.push(new Date(cursor.getFullYear(), cursor.getMonth(), d));
    return out;
  }, [cursor]);

  function move(delta: number) {
    setDir(delta);
    setCursor((c) => new Date(c.getFullYear(), c.getMonth() + delta, 1));
  }

  const canGoBack = cursor > new Date(today.getFullYear(), today.getMonth(), 1);

  return (
    <div className="grid gap-5 md:grid-cols-[1fr_200px]">
      <div className="glass rounded-3xl p-4">
        <div className="mb-3 flex items-center justify-between">
          <button
            type="button"
            onClick={() => move(-1)}
            disabled={!canGoBack}
            className="h-9 w-9 rounded-full text-lg hover:bg-white/10 disabled:opacity-20"
            aria-label="Mes anterior"
          >
            ‹
          </button>
          <AnimatePresence mode="wait" initial={false}>
            <motion.span
              key={cursor.toISOString()}
              initial={{ opacity: 0, y: dir * 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: dir * -10 }}
              className="font-[family-name:var(--font-display)] text-2xl tracking-wide"
            >
              {MONTHS[cursor.getMonth()]} {cursor.getFullYear()}
            </motion.span>
          </AnimatePresence>
          <button type="button" onClick={() => move(1)} className="h-9 w-9 rounded-full text-lg hover:bg-white/10" aria-label="Mes siguiente">
            ›
          </button>
        </div>
        <div className="grid grid-cols-7 gap-1 text-center text-xs font-semibold text-white/40">
          {WEEKDAYS.map((w, i) => (
            <span key={i} className="py-1">
              {w}
            </span>
          ))}
        </div>
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={cursor.toISOString()}
            initial={{ opacity: 0, x: dir * 30 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: dir * -30 }}
            transition={{ duration: 0.18 }}
            className="grid grid-cols-7 gap-1"
          >
            {cells.map((d, i) => {
              if (!d) return <span key={i} />;
              const past = d < today;
              const selected = day && sameDay(d, day);
              const isToday = sameDay(d, today);
              return (
                <motion.button
                  key={i}
                  type="button"
                  disabled={past}
                  whileTap={{ scale: 0.85 }}
                  onClick={() => onDay(d)}
                  aria-label={d.toLocaleDateString("es-AR", { weekday: "long", day: "numeric", month: "long" })}
                  aria-pressed={Boolean(selected)}
                  className={`relative aspect-square rounded-xl text-sm font-semibold transition ${
                    selected
                      ? "bg-neon text-pitch-950 shadow-[0_0_20px_rgba(57,255,136,0.5)]"
                      : past
                        ? "text-white/15"
                        : "hover:bg-white/10"
                  }`}
                >
                  {d.getDate()}
                  {isToday && !selected && <span className="absolute bottom-1 left-1/2 h-1 w-1 -translate-x-1/2 rounded-full bg-neon" />}
                </motion.button>
              );
            })}
          </motion.div>
        </AnimatePresence>
      </div>

      <div className="glass flex flex-col gap-2 rounded-3xl p-4">
        <span className="text-sm font-semibold text-white/60">Horario</span>
        <div className="grid grid-cols-2 gap-1.5">
          {SLOTS.map((s) => (
            <motion.button
              key={s}
              type="button"
              whileTap={{ scale: 0.9 }}
              onClick={() => {
                setCustom(false);
                onTime(s);
              }}
              aria-pressed={!custom && time === s}
              className={`rounded-xl py-2 text-sm font-bold tabular-nums transition ${
                !custom && time === s ? "bg-neon text-pitch-950" : "bg-white/5 hover:bg-white/15"
              }`}
            >
              {s}
            </motion.button>
          ))}
        </div>
        <label className="mt-1 flex items-center gap-2 text-sm text-white/60">
          Otra:
          <input
            type="time"
            value={custom ? time : ""}
            onChange={(e) => {
              setCustom(true);
              onTime(e.target.value);
            }}
            className="flex-1 rounded-xl bg-black/30 px-3 py-2 text-white outline-none ring-1 ring-white/10 focus:ring-neon"
            aria-label="Otro horario"
          />
        </label>
      </div>
    </div>
  );
}
