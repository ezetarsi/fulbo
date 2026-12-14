"use client";

import Link from "next/link";
import { PlayerCard } from "@/components/player-card";

type Player = {
  id: string;
  name: string;
  nickname: string | null;
  photoUrl: string | null;
  position: string | null;
  isMe: boolean;
  isOrganizer: boolean;
  since: string;
  stats: { tiro: number; pase: number; gambeta: number; ritmo: number } | null;
  votes: number;
  canVote: boolean;
  iVoted: boolean;
  mvps: number;
};

export function PlayersGrid({ players, slug }: { players: Player[]; slug: string }) {
  if (players.length === 0) {
    return <p className="py-20 text-center text-white/50">Todavía no hay jugadores.</p>;
  }
  return (
    <div className="grid grid-cols-2 justify-items-center gap-6 sm:grid-cols-3 lg:grid-cols-5">
      {players.map((p, i) => (
        <div key={p.id} className="flex w-full flex-col items-center gap-2">
        <PlayerCard
          index={i}
          name={p.name}
          nickname={p.nickname}
          photoUrl={p.photoUrl}
          position={p.position}
          stats={p.stats}
          mvps={p.mvps}
          badge={p.canVote && !p.iVoted ? "VOTAR" : p.isMe ? "VOS" : p.isOrganizer ? "ORG" : undefined}
          details={[
            { label: "Rol", value: p.isOrganizer ? "Organizador" : "Jugador" },
            { label: "Desde", value: p.since },
            { label: "Votos", value: p.votes === 0 ? "sin votos" : String(p.votes) },
            { label: "MVP", value: p.mvps === 0 ? "todavía no" : `⭐ ${p.mvps} ${p.mvps === 1 ? "vez" : "veces"}` },
          ]}
        />
        <span className="max-w-[200px] truncate text-center text-xs text-white/50">{p.name}</span>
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
        </div>
      ))}
    </div>
  );
}
