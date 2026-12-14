"use client";

import { useRef, useState, useTransition } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { PlayerCard } from "@/components/player-card";
import { submitVote } from "@/app/actions/votes";

type Stats = { tiro: number; pase: number; gambeta: number; ritmo: number };
type Draft = { [K in keyof Stats]: number | null };

export type VoteTarget = {
  id: string;
  isMe: boolean;
  name: string;
  nickname: string | null;
  photoUrl: string | null;
  position: string | null;
  myVote: Stats | null;
};

const STATS: { key: keyof Stats; label: string; hint: string; icon: string }[] = [
  { key: "tiro", label: "Tiro", hint: "Pegada y definición", icon: "🎯" },
  { key: "pase", label: "Pase", hint: "Precisión y visión", icon: "🧭" },
  { key: "gambeta", label: "Gambeta", hint: "Control y regate", icon: "🌀" },
  { key: "ritmo", label: "Ritmo", hint: "Velocidad y resistencia", icon: "⚡" },
];

const EMPTY: Draft = { tiro: null, pase: null, gambeta: null, ritmo: null };
const SCALE = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

function tone(v: number) {
  if (v >= 9) return "#39ff88";
  if (v >= 7) return "#a3e635";
  if (v >= 5) return "#fbbf24";
  return "#f87171";
}

const isComplete = (d: Draft): d is Stats => STATS.every((s) => d[s.key] !== null);

export function VoteFlow({
  slug,
  targets: initialTargets,
  pendingCount,
  single,
}: {
  slug: string;
  targets: VoteTarget[];
  pendingCount: number;
  single: boolean;
}) {
  // La lista se congela al entrar: al guardar un voto el servidor la reordena y no queremos que cambie bajo los pies.
  const [targets] = useState(() => initialTargets.map((t) => ({ ...t })));
  const [index, setIndex] = useState(0);
  const [values, setValues] = useState<Draft>(targets[0]?.myVote ?? EMPTY);
  const [voted, setVoted] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [direction, setDirection] = useState<1 | -1>(1);
  const [pending, startTransition] = useTransition();
  // Índice "real": la carta que sale animada conserva handlers viejos y no debe poder votar.
  const indexRef = useRef(0);

  const current = targets[index];
  const done = !current;
  const remainingPending = Math.max(0, pendingCount - voted);

  function go(next: number, dir: 1 | -1 = 1) {
    setDirection(dir);
    indexRef.current = next;
    setIndex(next);
    setValues(targets[next]?.myVote ?? EMPTY);
    setError(null);
  }

  const isLive = (id: string) => targets[indexRef.current]?.id === id;

  function save(cardId: string) {
    if (!current || !isLive(cardId) || pending) return;
    if (!isComplete(values)) return setError("Puntuá las 4 stats del 1 al 10.");
    const stats = values;
    startTransition(async () => {
      const res = await submitVote(slug, current.id, stats);
      if (!res.ok) return setError(res.message);
      if (!current.myVote) setVoted((v) => v + 1);
      current.myVote = stats;
      go(index + 1);
    });
  }

  if (targets.length === 0) {
    return <Empty slug={slug} title="No hay a quién votar todavía" text="Cuando el organizador convoque más jugadores, van a aparecer acá." />;
  }

  return (
    <div className="mt-4 flex flex-1 flex-col">
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-5xl tracking-wide">Votación</h1>
          <p className="text-sm text-white/60">
            Tu voto es anónimo. La carta de cada uno es el promedio de todos los votos.
          </p>
        </div>
        {!done && !single && (
          <span className="shrink-0 rounded-full bg-white/10 px-3 py-1 text-sm font-semibold">
            {index + 1} / {targets.length}
          </span>
        )}
      </div>

      {!single && (
        <div className="mb-8 h-1.5 overflow-hidden rounded-full bg-white/10">
          <motion.div
            className="h-full rounded-full bg-neon"
            animate={{ width: `${(Math.min(index, targets.length) / targets.length) * 100}%` }}
            transition={{ type: "spring", stiffness: 120, damping: 20 }}
          />
        </div>
      )}

      <AnimatePresence mode="wait" custom={direction}>
        {done ? (
          <motion.div key="done" initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }}>
            <Empty
              slug={slug}
              title={remainingPending === 0 ? "¡Votaste a todos!" : "Listo por ahora"}
              text={
                remainingPending === 0
                  ? "Ya están tus votos. Las cartas se actualizan con el promedio de todos."
                  : `Te quedan ${remainingPending} jugadores sin votar.`
              }
              celebrate={remainingPending === 0}
            />
          </motion.div>
        ) : (
          <motion.div
            key={current.id}
            custom={direction}
            initial={{ opacity: 0, x: direction * 120, rotate: direction * 6 }}
            animate={{ opacity: 1, x: 0, rotate: 0 }}
            exit={{ opacity: 0, x: direction * -160, rotate: direction * -8, pointerEvents: "none" }}
            transition={{ type: "spring", stiffness: 200, damping: 22 }}
            className="grid items-center gap-8 md:grid-cols-[240px_1fr]"
          >
            <div className="flex flex-col items-center gap-3">
              <PlayerCard
                name={current.name}
                nickname={current.nickname}
                photoUrl={current.photoUrl}
                position={current.position}
                stats={values}
                flippable={false}
                animateIn={false}
                badge={current.isMe ? "VOS" : current.myVote ? "VOTADO" : "NUEVO"}
              />
              <p className="text-center text-sm text-white/60">
                {current.isMe ? "Autoevaluación: sé honesto 😉" : current.name}
                {current.myVote && <span className="block text-xs text-white/40">Ya lo votaste: podés cambiar tu voto</span>}
              </p>
            </div>

            <div className="glass flex flex-col gap-5 rounded-3xl p-6">
              {STATS.map((s) => {
                const val = values[s.key];
                return (
                  <fieldset key={s.key}>
                    <legend className="mb-2 flex w-full items-baseline justify-between">
                      <span className="font-semibold">
                        <span aria-hidden>{s.icon}</span> {s.label}{" "}
                        <span className="text-xs font-normal text-white/40">{s.hint}</span>
                      </span>
                      <motion.span
                        key={val ?? "x"}
                        initial={{ scale: 1.4 }}
                        animate={{ scale: 1 }}
                        className="font-[family-name:var(--font-display)] text-3xl tabular-nums"
                        style={{ color: val ? tone(val) : "rgba(255,255,255,0.3)" }}
                      >
                        {val ?? "–"}
                      </motion.span>
                    </legend>
                    <div className="grid grid-cols-10 gap-1 sm:gap-1.5">
                      {SCALE.map((n) => {
                        const active = val !== null && n <= val;
                        const selected = n === val;
                        return (
                          <motion.button
                            key={n}
                            type="button"
                            whileTap={{ scale: 0.85 }}
                            whileHover={{ y: -2 }}
                            onClick={() => {
                              if (!isLive(current.id) || pending) return;
                              setValues((v) => ({ ...v, [s.key]: n }));
                              setError(null);
                            }}
                            aria-label={`${s.label}: ${n}`}
                            aria-pressed={selected}
                            className={`h-10 rounded-lg text-sm font-bold transition-colors ${
                              selected ? "text-pitch-950 ring-2 ring-white" : active ? "text-pitch-950" : "bg-white/5 text-white/50 hover:bg-white/15"
                            }`}
                            style={active ? { background: tone(val!) } : undefined}
                          >
                            {n}
                          </motion.button>
                        );
                      })}
                    </div>
                  </fieldset>
                );
              })}

              {error && (
                <p role="alert" className="rounded-xl bg-red-500/15 px-3 py-2 text-sm text-red-200">
                  {error}
                </p>
              )}

              <div className="mt-2 flex flex-wrap items-center gap-3">
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  onClick={() => save(current.id)}
                  disabled={pending || !isComplete(values)}
                  className="flex-1 rounded-2xl bg-neon px-5 py-3.5 font-bold text-pitch-950 shadow-[0_10px_30px_-10px_rgba(57,255,136,0.8)] disabled:opacity-50"
                >
                  {pending ? "Guardando…" : single || index === targets.length - 1 ? "Guardar voto" : "Guardar y siguiente →"}
                </motion.button>
                {!single && (
                  <>
                    {index > 0 && (
                      <button onClick={() => go(index - 1, -1)} className="rounded-2xl px-4 py-3 text-sm text-white/60 hover:bg-white/10 hover:text-white">
                        ← Anterior
                      </button>
                    )}
                    <button onClick={() => go(index + 1)} className="rounded-2xl px-4 py-3 text-sm text-white/60 hover:bg-white/10 hover:text-white">
                      Saltar
                    </button>
                  </>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function Empty({ slug, title, text, celebrate }: { slug: string; title: string; text: string; celebrate?: boolean }) {
  return (
    <div className="flex flex-col items-center gap-4 py-16 text-center">
      <motion.span
        className="text-6xl"
        aria-hidden
        animate={celebrate ? { y: [0, -30, 0], rotate: [0, 360] } : {}}
        transition={{ duration: 1, repeat: celebrate ? 2 : 0 }}
      >
        {celebrate ? "🏆" : "⚽"}
      </motion.span>
      <h2 className="text-shine font-[family-name:var(--font-display)] text-5xl tracking-wide">{title}</h2>
      <p className="max-w-sm text-white/60">{text}</p>
      <Link href={`/o/${slug}`} className="rounded-2xl bg-neon px-5 py-3 font-bold text-pitch-950">
        Ver el plantel
      </Link>
    </div>
  );
}
