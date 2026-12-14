"use client";

import { useEffect, useRef, useState, useSyncExternalStore, useTransition } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "motion/react";
import { PlayerCard } from "@/components/player-card";
import { submitVote } from "@/app/actions/votes";
import { callAction } from "@/lib/call-action";
import { STAT_DEFS, statKeys, type StatKey, type Stats } from "@/lib/stat-defs";

type Draft = Record<StatKey, number | null>;

export type VoteTarget = {
  id: string;
  isMe: boolean;
  name: string;
  nickname: string | null;
  photoUrl: string | null;
  position: string | null;
  myVote: Stats | null;
  done: boolean;
};

const EMPTY: Draft = { tiro: null, pase: null, gambeta: null, ritmo: null, defensa: null };
const toDraft = (v: Stats | null | undefined): Draft => (v ? { ...EMPTY, ...v, defensa: v.defensa ?? null } : EMPTY);
const SCALE = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];

function tone(v: number) {
  if (v >= 9) return "#39ff88";
  if (v >= 7) return "#a3e635";
  if (v >= 5) return "#fbbf24";
  return "#f87171";
}

const INTRO_KEY = "sebigol:intro-votacion:v1";
const introListeners = new Set<() => void>();
function subscribeIntro(cb: () => void) {
  introListeners.add(cb);
  return () => introListeners.delete(cb);
}
function introSeen() {
  try {
    return localStorage.getItem(INTRO_KEY) === "1";
  } catch {
    return false;
  }
}
function markIntroSeen() {
  try {
    localStorage.setItem(INTRO_KEY, "1");
  } catch {}
  introListeners.forEach((cb) => cb());
}


type VoteFlowProps = {
  slug: string;
  targets: VoteTarget[];
  pendingCount: number;
  single: boolean;
  withDefense?: boolean;
};

export function VoteFlow(props: VoteFlowProps) {
  // Next guarda la página oculta (Activity) al navegar a otra: sus efectos se limpian.
  // Al volver, se arranca una votación nueva con los datos frescos en vez de quedar en "¡Votaste a todos!".
  const [visit, setVisit] = useState(0);
  useEffect(() => () => setVisit((v) => v + 1), []);
  return <Flow key={visit} {...props} />;
}

function Flow({
  slug,
  targets: initialTargets,
  pendingCount,
  single,
  withDefense,
}: VoteFlowProps) {
  const keys = statKeys(withDefense);
  const isComplete = (d: Draft) => keys.every((k) => d[k] !== null);
  // La lista se congela al entrar: al guardar un voto el servidor la reordena y no queremos que cambie bajo los pies.
  const [targets] = useState(() => initialTargets.map((t) => ({ ...t })));
  // En el servidor no hay localStorage: el cartel aparece recién al hidratar.
  const seen = useSyncExternalStore(subscribeIntro, introSeen, () => true);
  const [introClosed, setIntroClosed] = useState(false);
  const showIntro = !seen && !introClosed;
  const [index, setIndex] = useState(0);
  const [values, setValues] = useState<Draft>(toDraft(targets[0]?.myVote));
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
    setValues(toDraft(targets[next]?.myVote));
    setError(null);
  }

  const isLive = (id: string) => targets[indexRef.current]?.id === id;

  function save(cardId: string) {
    if (!current || !isLive(cardId) || pending) return;
    if (!isComplete(values)) return setError(`Puntuá las ${keys.length} stats del 1 al 10.`);
    const stats = Object.fromEntries(keys.map((k) => [k, values[k]])) as Stats;
    startTransition(async () => {
      const res = await callAction(() => submitVote(slug, current.id, stats));
      if (!res.ok) return setError(res.message);
      if (!current.done) setVoted((v) => v + 1);
      current.myVote = stats;
      current.done = true;
      go(index + 1);
    });
  }

  if (targets.length === 0) {
    return <Empty slug={slug} title="No hay a quién votar todavía" text="Cuando el organizador convoque más jugadores, van a aparecer acá." />;
  }

  return (
    <div className="mt-4 flex flex-1 flex-col">
      <AnimatePresence>{showIntro && <VoteIntro onClose={(dontShow) => (dontShow ? markIntroSeen() : setIntroClosed(true))} />}</AnimatePresence>
      <div className="mb-6 flex items-end justify-between gap-4">
        <div>
          <h1 className="font-[family-name:var(--font-display)] text-5xl tracking-wide">Votación</h1>
          <p className="text-sm text-white/60">
            Tu voto es anónimo. Votá de buena fe: el objetivo es armar equipos parejos.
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
            {single ? (
              <Empty slug={slug} title="¡Voto guardado!" text="La carta se actualiza con el promedio de todos." celebrate more />
            ) : (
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
            )}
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
                badge={current.isMe ? "VOS" : current.done ? "VOTADO" : current.myVote ? "FALTA DEF" : "NUEVO"}
                withDefense={withDefense}
              />
              <p className="text-center text-sm text-white/60">
                {current.isMe ? "Autoevaluación: sé honesto 😉" : current.name}
                {current.myVote && (
                  <span className={`block text-xs ${current.done ? "text-white/40" : "text-amber-300"}`}>
                    {current.done ? "Ya lo votaste: podés cambiar tu voto" : "Ya lo votaste: falta sumarle Defensa 🧤"}
                  </span>
                )}
              </p>
            </div>

            <div className="glass flex flex-col gap-5 rounded-3xl p-6">
              {keys.map((key) => ({ key, ...STAT_DEFS[key] })).map((s) => {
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

function Empty({ slug, title, text, celebrate, more }: { slug: string; title: string; text: string; celebrate?: boolean; more?: boolean }) {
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
      <div className="flex flex-wrap justify-center gap-3">
        <Link href={`/o/${slug}`} className="rounded-2xl bg-neon px-5 py-3 font-bold text-pitch-950">
          Ver el plantel
        </Link>
        {more && (
          <Link href={`/o/${slug}/votar`} className="rounded-2xl bg-white/10 px-5 py-3 font-bold hover:bg-white/15">
            Votar a los demás →
          </Link>
        )}
      </div>
    </div>
  );
}

function VoteIntro({ onClose }: { onClose: (dontShowAgain: boolean) => void }) {
  const [dontShow, setDontShow] = useState(true);
  const rules = [
    { icon: "🤝", title: "De buena fe", text: "Puntuá lo que ves en la cancha, no a quién le tenés cariño (o bronca)." },
    { icon: "⚖️", title: "Para equipos parejos", text: "Con estos números se arman los equipos. Si inflás o hundís a alguien, el partido sale desparejo." },
    { icon: "🪞", title: "Incluido vos", text: "También te votás a vos. Sé honesto: nadie es 10 en todo." },
    { icon: "🕶️", title: "Es anónimo", text: "Nadie ve qué votaste. La carta muestra el promedio de todos." },
  ];
  return (
    <motion.div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 backdrop-blur-sm sm:items-center sm:p-4"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
    >
      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="vote-intro-title"
        initial={{ y: 60, scale: 0.92, opacity: 0 }}
        animate={{ y: 0, scale: 1, opacity: 1 }}
        exit={{ y: 60, opacity: 0 }}
        transition={{ type: "spring", stiffness: 220, damping: 22 }}
        className="glass w-full max-w-lg rounded-t-3xl bg-pitch-900/95 p-6 sm:rounded-3xl"
      >
        <motion.div
          className="mx-auto mb-2 w-fit text-5xl"
          aria-hidden
          initial={{ rotate: -20, scale: 0.5 }}
          animate={{ rotate: 0, scale: 1 }}
          transition={{ delay: 0.15, type: "spring", stiffness: 200, damping: 10 }}
        >
          🟨
        </motion.div>
        <h2 id="vote-intro-title" className="text-center font-[family-name:var(--font-display)] text-4xl tracking-wide">
          Antes de votar
        </h2>
        <p className="mb-5 text-center text-sm text-white/60">El fair play empieza acá.</p>
        <ul className="flex flex-col gap-3">
          {rules.map((r, i) => (
            <motion.li
              key={r.title}
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.25 + i * 0.1 }}
              className="flex gap-3 rounded-2xl bg-white/5 p-3"
            >
              <span className="text-2xl" aria-hidden>
                {r.icon}
              </span>
              <div>
                <p className="font-semibold">{r.title}</p>
                <p className="text-sm text-white/60">{r.text}</p>
              </div>
            </motion.li>
          ))}
        </ul>
        <label className="mt-4 flex items-center gap-2 text-sm text-white/60">
          <input type="checkbox" checked={dontShow} onChange={(e) => setDontShow(e.target.checked)} className="accent-[#39ff88]" />
          No volver a mostrar
        </label>
        <motion.button
          whileTap={{ scale: 0.97 }}
          onClick={() => onClose(dontShow)}
          autoFocus
          className="mt-4 w-full rounded-2xl bg-neon px-5 py-4 font-bold text-pitch-950 shadow-[0_10px_30px_-10px_rgba(57,255,136,0.8)]"
        >
          Entendido, voto de buena fe
        </motion.button>
      </motion.div>
    </motion.div>
  );
}
