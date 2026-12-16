"use client";

import { useState } from "react";
import Link from "next/link";
import { LayoutGroup, motion } from "motion/react";
import { PlayerCard, fmt } from "@/components/player-card";
import { MyPhoto } from "@/components/my-photo";
import { streakLabel } from "@/components/streak";
import { average } from "@/lib/stat-defs";

type Player = {
  id: string;
  name: string;
  nickname: string | null;
  photoUrl: string | null;
  position: string | null;
  isMe: boolean;
  role: "ORGANIZER" | "ASSISTANT" | "MEMBER";
  since: string;
  stats: { tiro: number; pase: number; gambeta: number; ritmo: number; defensa?: number | null } | null;
  votes: number;
  canVote: boolean;
  iVoted: boolean;
  mvps: number;
  record: { played: number; w: number; d: number; l: number; streak: { kind: "W" | "D" | "L"; n: number } | null } | null;
};

type StatKey = "tiro" | "pase" | "gambeta" | "ritmo" | "defensa";
type SortKey = "media" | StatKey | "mvps" | "nombre" | "votar" | "plantel";

const SORTS: { key: SortKey; label: string }[] = [
  { key: "media", label: "Media" },
  { key: "tiro", label: "🎯 Tiro" },
  { key: "pase", label: "🧭 Pase" },
  { key: "gambeta", label: "🌀 Gambeta" },
  { key: "ritmo", label: "⚡ Ritmo" },
  { key: "defensa", label: "🧤 Defensa" },
  { key: "mvps", label: "⭐ MVPs" },
  { key: "nombre", label: "Nombre" },
  { key: "votar", label: "Por votar" },
  { key: "plantel", label: "Llegada" },
];

const media = (p: Player) => (p.stats ? average(p.stats) : null);

/** Valor numérico por el que se ordena (null = sin votos, va al final). */
function metric(p: Player, key: SortKey): number | null {
  if (key === "media") return media(p);
  if (key === "mvps") return p.mvps;
  if (key === "tiro" || key === "pase" || key === "gambeta" || key === "ritmo" || key === "defensa") return p.stats?.[key] ?? null;
  return null;
}

const byName = (a: Player, b: Player) => (a.nickname ?? a.name).localeCompare(b.nickname ?? b.name, "es", { sensitivity: "base" });

function sortPlayers(players: Player[], key: SortKey, asc: boolean) {
  const base = players.map((p, i) => ({ p, i }));
  const dir = asc ? 1 : -1;
  base.sort((x, y) => {
    const a = x.p;
    const b = y.p;
    if (key === "plantel") return (x.i - y.i) * (asc ? 1 : -1);
    if (key === "nombre") return byName(a, b) * (asc ? 1 : -1);
    if (key === "votar") {
      const pa = a.canVote && !a.iVoted ? 0 : 1;
      const pb = b.canVote && !b.iVoted ? 0 : 1;
      return pa - pb || byName(a, b);
    }
    const ma = metric(a, key);
    const mb = metric(b, key);
    if (ma === null && mb === null) return byName(a, b);
    if (ma === null) return 1;
    if (mb === null) return -1;
    return (ma - mb) * dir || (media(b) ?? 0) - (media(a) ?? 0) || byName(a, b);
  });
  return base.map((x) => x.p);
}

// Para nombre y llegada lo natural es ascendente; para números, de mayor a menor.
const defaultAsc = (key: SortKey) => key === "nombre" || key === "plantel";

export function PlayersGrid({ players, slug, withDefense = false }: { players: Player[]; slug: string; withDefense?: boolean }) {
  const [sort, setSort] = useState<SortKey>("media");
  const [asc, setAsc] = useState(false);

  if (players.length === 0) {
    return <p className="py-20 text-center text-white/50">Todavía no hay jugadores.</p>;
  }

  function pick(key: SortKey) {
    if (key === sort && key !== "votar") return setAsc((v) => !v);
    setSort(key);
    setAsc(defaultAsc(key));
  }

  const sorted = sortPlayers(players, sort, asc);
  const showValue = sort !== "nombre" && sort !== "votar" && sort !== "plantel";

  return (
    <LayoutGroup>
      <div className="mb-6 flex items-center gap-2 overflow-x-auto pb-1 [scrollbar-width:none]" role="group" aria-label="Ordenar por">
        <span className="shrink-0 text-xs font-semibold tracking-widest text-white/40">ORDENAR POR</span>
        {SORTS.filter((o) => withDefense || o.key !== "defensa").map((o) => {
          const active = o.key === sort;
          return (
            <button
              key={o.key}
              type="button"
              onClick={() => pick(o.key)}
              aria-pressed={active}
              className={`relative shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold transition-colors ${
                active ? "text-pitch-950" : "text-white/60 hover:bg-white/10 hover:text-white"
              }`}
            >
              {active && (
                <motion.span
                  layoutId="sort-pill"
                  className="absolute inset-0 rounded-full bg-neon"
                  transition={{ type: "spring", stiffness: 400, damping: 32 }}
                />
              )}
              <span className="relative">
                {o.label}
                {active && o.key !== "votar" && (
                  <motion.span key={String(asc)} initial={{ rotate: -90, opacity: 0 }} animate={{ rotate: 0, opacity: 1 }} className="ml-1 inline-block">
                    {asc ? "↑" : "↓"}
                  </motion.span>
                )}
              </span>
            </button>
          );
        })}
      </div>
    <div className="grid grid-cols-2 justify-items-center gap-6 sm:grid-cols-3 lg:grid-cols-5">
      {sorted.map((p, i) => {
        const value = showValue ? metric(p, sort) : null;
        return (
        <motion.div
          key={p.id}
          layout
          transition={{ type: "spring", stiffness: 260, damping: 28 }}
          className="flex w-full flex-col items-center gap-2"
        >
        <PlayerCard
          index={i}
          name={p.name}
          nickname={p.nickname}
          photoUrl={p.photoUrl}
          position={p.position}
          stats={p.stats}
          mvps={p.mvps}
          streak={p.record?.streak}
          withDefense={withDefense}
          badge={p.canVote && !p.iVoted ? "VOTAR" : p.isMe ? "VOS" : p.role === "ORGANIZER" ? "ORG" : p.role === "ASSISTANT" ? "AYU" : undefined}
          details={[
            { label: "Rol", value: p.role === "ORGANIZER" ? "Organizador" : p.role === "ASSISTANT" ? "Ayudante" : "Jugador" },
            { label: "Desde", value: p.since },
            { label: "Votos", value: p.votes === 0 ? "sin votos" : String(p.votes) },
            { label: "MVP", value: p.mvps === 0 ? "todavía no" : `⭐ ${p.mvps} ${p.mvps === 1 ? "vez" : "veces"}` },
            { label: "Récord", value: p.record ? `${p.record.w}G · ${p.record.d}E · ${p.record.l}P` : "sin partidos" },
            ...(p.record ? [{ label: "Racha", value: streakLabel(p.record.streak) }] : []),
          ]}
        />
        <span className="max-w-[200px] truncate text-center text-xs text-white/50">
          {showValue && (
            <span className="mr-1 font-bold text-neon">
              {sort === "mvps" ? `⭐ ${p.mvps}` : value === null ? "–" : fmt(value)}
            </span>
          )}
          {p.name}
        </span>
        {p.isMe && <MyPhoto name={p.name} photoUrl={p.photoUrl} variant="link" />}
        {p.canVote && (
          <Link
            href={`/o/${slug}/votar?p=${p.id}`}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
              p.iVoted ? "text-white/40 hover:bg-white/10 hover:text-white" : "bg-neon/15 text-neon hover:bg-neon/25"
            }`}
          >
            {p.iVoted ? "Cambiar mi voto" : p.isMe ? "Autovotarme" : "Votar"}
          </Link>
        )}
        </motion.div>
        );
      })}
    </div>
    </LayoutGroup>
  );
}
