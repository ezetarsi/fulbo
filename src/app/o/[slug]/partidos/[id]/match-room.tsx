"use client";

import { useEffect, useState, useTransition } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Avatar } from "@/components/avatar";
import { fmt } from "@/components/player-card";
import { callAction } from "@/lib/call-action";
import { deleteMatch, drawTeams, setResult, toggleMySignup, toggleSignupFor, updateMatchPlace, voteMvp, type MatchResult } from "@/app/actions/matches";
import { Highlights, type Video } from "./highlights";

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
export type MvpInfo = {
  window: "not_started" | "open" | "closed";
  myVote: string | null;
  tally: { membershipId: string; votes: number }[];
  winners: string[];
  total: number;
};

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
  mvp,
  videos,
}: {
  slug: string;
  match: { id: string; dateLabel: string; timeLabel: string; startsAt: string; location: string | null; address: string | null; maxPlayers: number; drawn: boolean; goalsA: number | null; goalsB: number | null };
  signed: Signed[];
  others: RoomPlayer[];
  canSignUp: boolean;
  isOrganizer: boolean;
  mvp: MvpInfo;
  videos: Video[];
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
      const res = await callAction(fn);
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

      {match.drawn && mvp.window !== "not_started" && (match.goalsA !== null || isOrganizer) && (
        <ResultSection
          key={`${match.goalsA}-${match.goalsB}`}
          goalsA={match.goalsA}
          goalsB={match.goalsB}
          isOrganizer={isOrganizer}
          pending={pending}
          onSave={(a, b) => run(() => setResult(slug, match.id, a, b))}
        />
      )}

      {mvp.window !== "not_started" && (videos.length > 0 || isOrganizer) && (
        <Highlights slug={slug} matchId={match.id} videos={videos} canManage={isOrganizer} onResult={setToast} />
      )}

      <PlaceSection slug={slug} match={match} isOrganizer={isOrganizer} />

      {mvp.window !== "not_started" && signed.length > 1 && (
        <MvpSection
          mvp={mvp}
          players={signed}
          amPlaying={Boolean(me)}
          pending={pending}
          onVote={(id) => run(() => voteMvp(slug, match.id, id))}
        />
      )}

      {/* Equipos o lista */}
      {match.drawn && teams[0]!.length + teams[1]!.length > 0 ? (
        <section key={drawKey}>
          <div className="mb-4 flex items-center justify-between">
            <h2 className="font-[family-name:var(--font-display)] text-4xl tracking-wide">Equipos</h2>
            {isOrganizer && match.goalsA === null && (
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

      {isOrganizer && others.length > 0 && !full && mvp.window === "not_started" && (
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

function MvpSection({
  mvp,
  players,
  amPlaying,
  pending,
  onVote,
}: {
  mvp: MvpInfo;
  players: Signed[];
  amPlaying: boolean;
  pending: boolean;
  onVote: (membershipId: string) => void;
}) {
  const [changing, setChanging] = useState(false);
  const byId = new Map(players.map((p) => [p.membershipId, p]));
  const canVote = mvp.window === "open" && amPlaying;
  const showVoting = canVote && (!mvp.myVote || changing);
  const winners = mvp.winners.map((id) => byId.get(id)).filter(Boolean) as Signed[];
  const max = mvp.tally[0]?.votes ?? 1;

  return (
    <motion.section
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="relative overflow-hidden rounded-3xl p-6"
      style={{ background: "linear-gradient(135deg, rgba(251,191,36,0.18), rgba(251,191,36,0.04))", boxShadow: "inset 0 0 0 1px rgba(251,191,36,0.3)" }}
    >
      <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="font-[family-name:var(--font-display)] text-4xl tracking-wide text-gold-300">⭐ MVP del partido</h2>
          <p className="text-sm text-white/60">
            {mvp.window === "open"
              ? amPlaying
                ? "Votan los que jugaron. Elegí a la figura (no vale votarse)."
                : "Votan los que jugaron este partido."
              : "La votación cerró."}
          </p>
        </div>
        <span className="text-sm text-white/50">
          {mvp.total} {mvp.total === 1 ? "voto" : "votos"}
        </span>
      </div>

      {showVoting ? (
        <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {players
            .filter((p) => !p.isMe)
            .map((p) => (
              <motion.button
                key={p.membershipId}
                whileHover={{ y: -3 }}
                whileTap={{ scale: 0.95 }}
                disabled={pending}
                onClick={() => {
                  onVote(p.membershipId);
                  setChanging(false);
                }}
                className={`flex items-center gap-3 rounded-2xl px-3 py-2 text-left transition ${
                  mvp.myVote === p.membershipId ? "bg-gold-400 text-pitch-950" : "bg-black/30 hover:bg-gold-400/20"
                }`}
              >
                <Avatar name={p.name} photoUrl={p.photoUrl} size={40} />
                <span className="min-w-0 flex-1 truncate font-semibold">{p.nickname || p.name}</span>
                <span aria-hidden>⭐</span>
              </motion.button>
            ))}
        </div>
      ) : (
        <div className="flex flex-col gap-4">
          {winners.length > 0 ? (
            <div className="flex flex-wrap items-center gap-4">
              {winners.map((w, i) => (
                <motion.div
                  key={w.membershipId}
                  initial={{ scale: 0, rotate: -20 }}
                  animate={{ scale: 1, rotate: 0 }}
                  transition={{ delay: 0.2 + i * 0.15, type: "spring", stiffness: 180, damping: 12 }}
                  className="flex items-center gap-3 rounded-2xl bg-gold-400 px-4 py-3 text-pitch-950 shadow-[0_10px_40px_-10px_rgba(251,191,36,0.9)]"
                >
                  <span className="text-3xl" aria-hidden>
                    🏆
                  </span>
                  <Avatar name={w.name} photoUrl={w.photoUrl} size={48} />
                  <div>
                    <p className="font-[family-name:var(--font-display)] text-3xl leading-none">{w.nickname || w.name}</p>
                    <p className="text-xs font-semibold opacity-70">
                      {mvp.window === "open" ? "va ganando" : winners.length > 1 ? "MVP compartido" : "MVP"}
                    </p>
                  </div>
                </motion.div>
              ))}
            </div>
          ) : (
            <p className="text-white/60">Todavía nadie votó.</p>
          )}
          {mvp.tally.length > 0 && (
            <ul className="flex flex-col gap-1.5">
              {mvp.tally.map((t) => {
                const p = byId.get(t.membershipId);
                if (!p) return null;
                return (
                  <li key={t.membershipId} className="flex items-center gap-3 text-sm">
                    <span className="w-28 truncate">{p.nickname || p.name}</span>
                    <div className="h-2 flex-1 overflow-hidden rounded-full bg-white/10">
                      <motion.div
                        className="h-full rounded-full bg-gold-400"
                        initial={{ width: 0 }}
                        animate={{ width: `${(t.votes / max) * 100}%` }}
                        transition={{ delay: 0.3, type: "spring", stiffness: 80, damping: 16 }}
                      />
                    </div>
                    <span className="w-6 text-right tabular-nums text-white/70">{t.votes}</span>
                  </li>
                );
              })}
            </ul>
          )}
          {canVote && mvp.myVote && (
            <button onClick={() => setChanging(true)} className="self-start text-sm text-white/50 underline-offset-4 hover:text-white hover:underline">
              Cambiar mi voto ({byId.get(mvp.myVote)?.nickname ?? "—"})
            </button>
          )}
        </div>
      )}
    </motion.section>
  );
}

function mapsLink(address: string) {
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
}

function PlaceSection({
  slug,
  match,
  isOrganizer,
}: {
  slug: string;
  match: { id: string; location: string | null; address: string | null };
  isOrganizer: boolean;
}) {
  const [editing, setEditing] = useState(false);
  const [location, setLocation] = useState(match.location ?? "");
  const [address, setAddress] = useState(match.address ?? "");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  if (!match.address && !isOrganizer) return null;

  function save() {
    setError(null);
    startTransition(async () => {
      const res = await callAction(() => updateMatchPlace(slug, match.id, location, address));
      if (res.ok) setEditing(false);
      else setError(res.message);
    });
  }

  function startEdit() {
    setLocation(match.location ?? "");
    setAddress(match.address ?? "");
    setError(null);
    setEditing(true);
  }

  const inputCls = "w-full rounded-xl bg-black/30 px-4 py-3 outline-none ring-1 ring-white/10 focus:ring-neon";

  return (
    <motion.section initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="glass overflow-hidden rounded-3xl">
      <div className="flex flex-wrap items-center justify-between gap-3 p-5">
        <div className="min-w-0">
          <p className="text-xs font-semibold tracking-widest text-white/50">DÓNDE SE JUEGA</p>
          <p className="truncate font-semibold">{match.location ?? "Lugar a definir"}</p>
          {match.address ? (
            <p className="truncate text-sm text-white/60">📍 {match.address}</p>
          ) : (
            <p className="text-sm text-white/40">Sin dirección todavía.</p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {match.address && (
            <motion.a
              whileTap={{ scale: 0.95 }}
              whileHover={{ scale: 1.03 }}
              href={mapsLink(match.address)}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-2xl bg-neon px-4 py-2.5 text-sm font-bold text-pitch-950 shadow-[0_10px_30px_-10px_rgba(57,255,136,0.8)]"
            >
              Abrir en Google Maps ↗
            </motion.a>
          )}
          {isOrganizer && !editing && (
            <button onClick={startEdit} className="rounded-2xl bg-white/10 px-4 py-2.5 text-sm font-semibold hover:bg-white/15">
              {match.address ? "Editar" : "+ Agregar dirección"}
            </button>
          )}
        </div>
      </div>

      <AnimatePresence initial={false}>
        {editing && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <div className="flex flex-col gap-3 px-5 pb-5">
              <input value={location} onChange={(e) => setLocation(e.target.value)} maxLength={80} placeholder="Lugar (ej: Cancha 3, Club Ferro)" aria-label="Lugar" className={inputCls} />
              <input
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                maxLength={160}
                placeholder="📍 Dirección (ej: Av. Corrientes 1234, CABA)"
                aria-label="Dirección"
                className={inputCls}
              />
              {error && <p role="alert" className="rounded-xl bg-red-500/15 px-3 py-2 text-sm text-red-200">{error}</p>}
              <div className="flex gap-2">
                <button onClick={save} disabled={pending} className="rounded-2xl bg-neon px-5 py-2.5 font-bold text-pitch-950 disabled:opacity-50">
                  {pending ? "Guardando…" : "Guardar"}
                </button>
                <button onClick={() => setEditing(false)} className="rounded-2xl px-4 py-2.5 text-sm text-white/60 hover:bg-white/10">
                  Cancelar
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {match.address && (
        <a href={mapsLink(match.address)} target="_blank" rel="noopener noreferrer" className="group relative block h-64 sm:h-80" aria-label="Ver en Google Maps">
          <iframe
            key={match.address}
            title={`Mapa: ${match.address}`}
            src={`https://maps.google.com/maps?q=${encodeURIComponent(match.address)}&z=16&output=embed`}
            loading="lazy"
            referrerPolicy="no-referrer-when-downgrade"
            className="pointer-events-none h-full w-full border-0 [filter:invert(0.9)_hue-rotate(180deg)_saturate(0.8)] transition duration-500 group-hover:[filter:none]"
          />
          <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-pitch-950/90 to-transparent p-4 text-sm font-semibold text-white/80">
            Tocá el mapa para abrir en Google Maps
          </span>
        </a>
      )}
    </motion.section>
  );
}

function ResultSection({
  goalsA,
  goalsB,
  isOrganizer,
  pending,
  onSave,
}: {
  goalsA: number | null;
  goalsB: number | null;
  isOrganizer: boolean;
  pending: boolean;
  onSave: (a: number | null, b: number | null) => void;
}) {
  const has = goalsA !== null && goalsB !== null;
  const [editing, setEditing] = useState(!has);
  const [a, setA] = useState(goalsA ?? 0);
  const [b, setB] = useState(goalsB ?? 0);
  const shownA = editing ? a : goalsA ?? 0;
  const shownB = editing ? b : goalsB ?? 0;
  const winner = !has || editing ? null : goalsA === goalsB ? -1 : goalsA! > goalsB! ? 0 : 1;

  return (
    <motion.section initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="glass relative overflow-hidden rounded-3xl p-6">
      {winner !== null && winner >= 0 && (
        <div className="absolute -top-16 h-48 w-48 rounded-full blur-3xl" style={{ background: TEAMS[winner]!.soft, [winner === 0 ? "left" : "right"]: -20 }} aria-hidden />
      )}
      <p className="relative mb-3 text-center text-xs font-semibold tracking-widest text-white/50">
        {has && !editing ? "RESULTADO FINAL" : "CARGÁ EL RESULTADO"}
      </p>
      <div className="relative grid grid-cols-[1fr_auto_1fr] items-center gap-3">
        {[0, 1].map((t) => {
          const goals = t === 0 ? shownA : shownB;
          const set = t === 0 ? setA : setB;
          const meta = TEAMS[t]!;
          const won = winner === t;
          return (
            <div key={t} className={`flex flex-col items-center gap-2 ${t === 1 ? "col-start-3" : ""}`}>
              <span className="text-sm font-bold tracking-widest" style={{ color: meta.color }}>
                {meta.name.toUpperCase()} {won && <motion.span initial={{ scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} className="inline-block">🏆</motion.span>}
              </span>
              <div className="flex items-center gap-2">
                {editing && isOrganizer && (
                  <StepButton label={`Restar gol a ${meta.name}`} onClick={() => set((g) => Math.max(0, g - 1))}>
                    −
                  </StepButton>
                )}
                <motion.span
                  key={goals}
                  initial={{ y: -14, opacity: 0, scale: 1.3 }}
                  animate={{ y: 0, opacity: 1, scale: 1 }}
                  className="w-16 text-center font-[family-name:var(--font-display)] text-7xl leading-none tabular-nums"
                  style={{ color: won || winner === null || winner === -1 ? "white" : "rgba(255,255,255,0.45)", textShadow: won ? `0 0 24px ${meta.color}` : undefined }}
                >
                  {goals}
                </motion.span>
                {editing && isOrganizer && (
                  <StepButton label={`Sumar gol a ${meta.name}`} onClick={() => set((g) => Math.min(99, g + 1))}>
                    +
                  </StepButton>
                )}
              </div>
            </div>
          );
        }).flatMap((col, i) => (i === 0 ? [col, <span key="dash" className="font-[family-name:var(--font-display)] text-4xl text-white/30">–</span>] : [col]))}
      </div>
      {winner === -1 && <p className="relative mt-3 text-center font-semibold text-white/70">🤝 Empate</p>}
      {isOrganizer && (
        <div className="relative mt-5 flex flex-wrap justify-center gap-2">
          {editing ? (
            <>
              <motion.button
                whileTap={{ scale: 0.95 }}
                disabled={pending}
                onClick={() => onSave(a, b)}
                className="rounded-2xl bg-neon px-5 py-2.5 font-bold text-pitch-950 shadow-[0_10px_30px_-10px_rgba(57,255,136,0.8)] disabled:opacity-50"
              >
                {pending ? "Guardando…" : "Guardar resultado"}
              </motion.button>
              {has && (
                <button onClick={() => setEditing(false)} className="rounded-2xl px-4 py-2.5 text-sm text-white/60 hover:bg-white/10">
                  Cancelar
                </button>
              )}
            </>
          ) : (
            <>
              <button
                onClick={() => {
                  setA(goalsA ?? 0);
                  setB(goalsB ?? 0);
                  setEditing(true);
                }}
                className="rounded-2xl bg-white/10 px-4 py-2 text-sm font-semibold hover:bg-white/15"
              >
                Editar resultado
              </button>
              <button disabled={pending} onClick={() => onSave(null, null)} className="rounded-2xl px-4 py-2 text-sm text-white/50 hover:bg-red-500/20 hover:text-red-200">
                Borrar
              </button>
            </>
          )}
        </div>
      )}
    </motion.section>
  );
}

function StepButton({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.85 }}
      onClick={onClick}
      aria-label={label}
      className="flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-2xl font-bold hover:bg-white/20"
    >
      {children}
    </motion.button>
  );
}
