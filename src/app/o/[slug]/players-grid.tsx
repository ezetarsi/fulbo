"use client";

import { PlayerCard } from "@/components/player-card";

type Player = {
  id: string;
  name: string;
  nickname: string | null;
  photoUrl: string | null;
  isMe: boolean;
  isOrganizer: boolean;
};

export function PlayersGrid({ players }: { players: Player[] }) {
  if (players.length === 0) {
    return <p className="py-20 text-center text-white/50">Todavía no hay jugadores.</p>;
  }
  return (
    <div className="grid grid-cols-2 justify-items-center gap-6 sm:grid-cols-3 lg:grid-cols-5">
      {players.map((p, i) => (
        <PlayerCard
          key={p.id}
          index={i}
          name={p.name}
          nickname={p.nickname}
          photoUrl={p.photoUrl}
          stats={null}
          badge={p.isMe ? "VOS" : p.isOrganizer ? "ORG" : undefined}
        />
      ))}
    </div>
  );
}
