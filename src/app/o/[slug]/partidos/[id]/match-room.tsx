"use client";

import { useEffect, useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Avatar } from "@/components/avatar";
import { fmt } from "@/components/player-card";
import { deleteMatch, drawTeams, toggleMySignup, toggleSignupFor, type MatchResult } from "@/app/actions/matches";

export type RoomPlayer = {
  membershipId: string;
  name: string;
  nickname: string | null;
  photoUrl: string | null;
  position: string | null;
  score: number | null;
  isMe: boolean;
};
type Signed = RoomPlayer & { team: number | null };

const TEAMS = [
  { name: "Verdes", color: "#39ff88", soft: "rgba(57,255,136,0.12)" },
  { name: "Celestes", color: "#22d3ee", soft: "rgba(34,211,238,0.12)" },
];

function useCountdown(iso: string) {
  const [now, setNow] = useState<number | null>(null);
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const first = setTimeout(tick, 0);
    const t = setInterval(tick, 30_000);
    return () => {
      clearTimeout(first);
      clearInterval(t);
    };
  }, []);
  if (now === null) return null;
  const diff = new Date(iso).getTime() - now;
  if (diff <= 0) return diff > -3 * 3600_000 ? "¡Se está jugando!" : "Ya se jugó";
  const d = Math.floor(diff / 86_400_000);
  const h = Math.floor((diff % 86_400_000) / 3_600_000);
  const m = Math.floor((diff % 3_600_000) / 60_000);
  return d > 0 ? `Faltan ${d}d ${h}h` : h > 0 ? `Faltan ${h}h ${m}m` : `Faltan ${m} min`;
}

export function MatchRoom({
  slug,
  match,
  signed,
  others,
  canSignUp,
  isOrganizer,
}: {
  slug: string;
  match: { id: string; dateLabel: string; timeLabel: string; startsAt: string; location: string | null; maxPlayers: number; drawn: boolean };
  signed: Signed[];
  others: RoomPlayer[];
  canSignUp: boolean;
  isOrganizer: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [toast, setToast] = useState<MatchResult | null>(null);
  const [drawKey, setDrawKey] = useState(0);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const countdown = useCountdown(match.startsAt);
  const me = signed.find((p) => p.isMe);
  const full = signed.length >= match.maxPlayers;
  const teams = [0, 1].map((t) => signed.filter((p) => p.team === t));

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3000);
    return () => clearTimeout(t);
  }, [toast]);

  function run(fn: () => Promise<MatchResult | void>, after?: () => void) {
    startTransition(async () => {
      const res = await fn();
      if (res) setToast(res);
      if (res?.ok) after?.();
    });
  }

  return (
    <div className="mt-3 flex flex-col gap-8">
      {/* Encabezado */}
      <motion.section
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="glass relative overflow-hidden rounded-3xl p-6"
      >
        <div className="absolute -right-10 -top-10 h-48 w-48 rounded-full bg-neon/20 blur-3xl" aria-hidden />
        <div className="relative flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="text-sm font-semibold tracking-widest text-white/50">{countdown ?? " "}</p>
            <h1 className="font-[family-name:var(--font-display)] text-5xl leading-none tracking-wide sm:text-6xl">{match.dateLabel}</h1>
            <p className="mt-1 text-lg text-white/80">
              <span className="font-bold text-neon">{match.timeLabel} hs</span> · {match.location ?? "Lugar a definir"}
            </p>
          </div>
          <div className="min-w-[180px]">
            <div className="mb-1 flex justify-between text-sm">
              <span className="text-white/60">Anotados</span>
              <span className={`font-bold tabular-nums ${full ? "text-amber-300" : ""}`}>
                {signed.length}/{match.maxPlayers}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-white/10">
              <motion.div
                className={`h-full rounded-full ${full ? "bg-amber-300" : "bg-neon"}`}
                animate={{ width: `${Math.min(100, (signed.length / match.maxPlayers) * 100)}%` }}
                transition={{ type: "spring", stiffness: 120, damping: 18 }}
              />
            </div>
            {canSignUp && (
              <motion.button
                whileTap={{ scale: 0.95 }}
                whileHover={{ scale: 1.02 }}
                disabled={pending || (!me && full)}
                onClick={() => run(() => toggleMySignup(slug, match.id))}
                className={`mt-3 w-full rounded-2xl px-4 py-3 font-bold transition disabled:opacity-40 ${
                  me ? "bg-white/10 text-white hover:bg-red-500/30" : "bg-neon text-pitch-950 shadow-[0_10px_30px_-10px_rgba(57,255,136,0.8)]"
                }`}
              >
                {me ? "Me bajo" : full ? "Cupo completo" : "¡Me anoto!"}
              </motion.button>
            )}
          </div>
        </div>
      </motion.section>

      {/* Equipos o lista */}
      {match.drawn && teams[0]!.length + teams[1]!.length > 0 ? (
        <section key={drawKey}>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-[family-name:var(--font-display)] text-4xl tracking-wide">Equipos</h2>
            {isOrganizer && (
              <DrawButton pending={pending} label="Volver a sortear" onClick={() => run(() => drawTeams(slug, match.id), () => setDrawKey((k) => k + 1))} />
            )}
          </div>
          <div className="grid items-start gap-4 md:grid-cols-[1fr_auto_1fr]">
            {teams.map((team, t) => (
              <TeamColumn key={t} team={team} meta={TEAMS[t]!} side={t} />
            )).flatMap((col, i) =>
              i === 0
                ? [
                    col,
                    <motion.div
                      key="vs"
                      initial={{ scale: 0, rotate: -180 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ delay: 0.3, type: "spring", stiffness: 160, damping: 12 }}
                      className="flex items-center justify-center self-center font-[family-name:var(--font-display)] text-5xl text-white/80"
                    >
                      VS
                    </motion.div>,
                  ]
                : [col],
            )}
          </div>
          <BalanceBar a={teamScore(teams[0]!)} b={teamScore(teams[1]!)} />
        </section>
      ) : (
        <section>
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-[family-name:var(--font-display)] text-4xl tracking-wide">Anotados</h2>
            {isOrganizer && (
              <DrawButton
                pending={pending}
                disabled={signed.length < 4}
                label={signed.length < 4 ? "Faltan anotados para armar" : "Armar equipos parejos"}
                onClick={() => run(() => drawTeams(slug, match.id), () => setDrawKey((k) => k + 1))}
              />
            )}
          </div>
          {signed.length === 0 ? (
            <p className="glass rounded-3xl p-8 text-center text-white/50">Todavía no se anotó nadie. ¡Sé el primero!</p>
          ) : (
            <motion.ul layout className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              <AnimatePresence>
                {signed.map((p, i) => (
                  <motion.li
                    key={p.membershipId}
                    layout
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1, transition: { delay: i * 0.03 } }}
                    exit={{ opacity: 0, scale: 0.8 }}
                  >
                    <PlayerChip p={p} onRemove={isOrganizer && !p.isMe ? () => run(() => toggleSignupFor(slug, match.id, p.membershipId)) : undefined} />
                  </motion.li>
                ))}
              </AnimatePresence>
            </motion.ul>
          )}
        </section>
      )}

      {isOrganizer && others.length > 0 && !full && (
        <section>
          <h3 className="mb-2 text-sm font-semibold tracking-widest text-white/40">ANOTAR A OTRO</h3>
          <div className="flex flex-wrap gap-2">
            {others.map((p) => (
              <button
                key={p.membershipId}
                disabled={pending}
                onClick={() => run(() => toggleSignupFor(slug, match.id, p.membershipId))}
                className="flex items-center gap-2 rounded-full bg-white/5 py-1 pl-1 pr-3 text-sm transition hover:bg-white/15 disabled:opacity-40"
              >
                <Avatar name={p.name} photoUrl={p.photoUrl} size={26} />+ {p.nickname || p.name}
              </button>
            ))}
          </div>
        </section>
      )}

      {isOrganizer && (
        <div className="flex justify-end">
          {confirmDelete ? (
            <button
              onClick={() => run(() => deleteMatch(slug, match.id))}
              className="rounded-full bg-red-500/20 px-4 py-2 text-sm font-semibold text-red-200 hover:bg-red-500/40"
            >
              ¿Seguro? Borrar partido
            </button>
          ) : (
            <button onClick={() => setConfirmDelete(true)} className="rounded-full px-4 py-2 text-sm text-white/40 hover:bg-white/10 hover:text-white">
              Borrar partido
            </button>
          )}
        </div>
      )}

      <AnimatePresence>
        {toast && (
          <motion.div
            role="status"
            initial={{ opacity: 0, y: 30, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 30 }}
            className={`fixed bottom-6 left-1/2 z-50 -translate-x-1/2 rounded-2xl px-5 py-3 text-sm font-semibold shadow-2xl ${
              toast.ok ? "bg-neon text-pitch-950" : "bg-red-500 text-white"
            }`}
          >
            {toast.message}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function teamScore(team: Signed[]) {
  const known = team.map((p) => p.score).filter((s): s is number => s !== null);
  return known.length ? Math.round((known.reduce((a, b) => a + b, 0) / known.length) * 10) / 10 : 0;
}

function DrawButton({ label, onClick, pending, disabled }: { label: string; onClick: () => void; pending: boolean; disabled?: boolean }) {
  return (
    <motion.button
      whileHover={{ scale: 1.04 }}
      whileTap={{ scale: 0.95 }}
      onClick={onClick}
      disabled={pending || disabled}
      className="flex items-center gap-2 rounded-2xl bg-gradient-to-r from-neon to-cyan-400 px-5 py-3 font-bold text-pitch-950 shadow-[0_10px_30px_-10px_rgba(34,211,238,0.8)] disabled:opacity-40"
    >
      <motion.span
        aria-hidden
        animate={pending ? { rotate: 360 } : { rotate: 0 }}
        transition={pending ? { repeat: Infinity, duration: 0.6, ease: "linear" } : {}}
      >
        🎲
      </motion.span>
      {pending ? "Sorteando…" : label}
    </motion.button>
  );
}

function PlayerChip({ p, onRemove, accent }: { p: RoomPlayer; onRemove?: () => void; accent?: string }) {
  return (
    <div className="glass flex items-center gap-3 rounded-2xl px-3 py-2" style={accent ? { borderColor: accent + "55" } : undefined}>
      <Avatar name={p.name} photoUrl={p.photoUrl} size={40} />
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold">
          {p.nickname || p.name} {p.isMe && <span className="text-xs text-neon">(vos)</span>}
        </p>
        <p className="truncate text-xs text-white/50">
          {p.nickname && p.nickname !== p.name ? p.name : ""}
          {p.position ? `${p.nickname && p.nickname !== p.name ? " · " : ""}${p.position}` : ""}
        </p>
      </div>
      <span
        className="rounded-lg px-2 py-1 font-[family-name:var(--font-display)] text-xl leading-none"
        style={{ background: accent ? accent + "22" : "rgba(251,191,36,0.15)", color: accent ?? "#fbbf24" }}
        title={p.score === null ? "Sin votos todavía" : "Promedio de votos"}
      >
        {p.score === null ? "S/V" : fmt(p.score)}
      </span>
      {onRemove && (
        <button onClick={onRemove} className="rounded-full px-2 text-white/40 hover:bg-red-500/20 hover:text-red-200" aria-label={`Bajar a ${p.name}`}>
          ✕
        </button>
      )}
    </div>
  );
}

function TeamColumn({ team, meta, side }: { team: Signed[]; meta: (typeof TEAMS)[number]; side: number }) {
  return (
    <div className="rounded-3xl p-4" style={{ background: meta.soft, boxShadow: `inset 0 0 0 1px ${meta.color}33` }}>
      <div className="mb-3 flex items-baseline justify-between">
        <h3 className="font-[family-name:var(--font-display)] text-3xl tracking-wide" style={{ color: meta.color }}>
          {meta.name}
        </h3>
        <span className="text-sm text-white/60">
          prom. <strong className="text-white">{fmt(teamScore(team))}</strong>
        </span>
      </div>
      <ul className="flex flex-col gap-2">
        {team.map((p, i) => (
          <motion.li
            key={p.membershipId}
            initial={{ opacity: 0, x: side === 0 ? 120 : -120, y: -40, rotate: side === 0 ? 20 : -20, scale: 0.6 }}
            animate={{ opacity: 1, x: 0, y: 0, rotate: 0, scale: 1 }}
            transition={{ delay: 0.15 + i * 0.12 + side * 0.06, type: "spring", stiffness: 160, damping: 16 }}
          >
            <PlayerChip p={p} accent={meta.color} />
          </motion.li>
        ))}
      </ul>
    </div>
  );
}

function BalanceBar({ a, b }: { a: number; b: number }) {
  const total = a + b || 1;
  const pctA = (a / total) * 100;
  return (
    <div className="mt-5">
      <div className="flex h-3 overflow-hidden rounded-full bg-white/10">
        <motion.div className="h-full" style={{ background: TEAMS[0]!.color }} initial={{ width: "50%" }} animate={{ width: `${pctA}%` }} transition={{ delay: 0.8 }} />
        <div className="h-full flex-1" style={{ background: TEAMS[1]!.color }} />
      </div>
      <p className="mt-1 text-center text-xs text-white/50">
        Diferencia de promedio: <strong className="text-white">{fmt(Math.round(Math.abs(a - b) * 10) / 10)}</strong>
      </p>
    </div>
  );
}
