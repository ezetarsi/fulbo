"use client";

import { motion, useMotionValue, useSpring, useTransform } from "motion/react";
import { initials } from "@/lib/format";

export type CardStats = { tiro: number; pase: number; gambeta: number; ritmo: number } | null;

const STAT_LABELS: [keyof NonNullable<CardStats>, string][] = [
  ["tiro", "TIR"],
  ["pase", "PAS"],
  ["gambeta", "GAM"],
  ["ritmo", "RIT"],
];

/** Carta estilo FIFA con inclinación 3D al pasar el mouse. */
export function PlayerCard({
  name,
  nickname,
  photoUrl,
  stats,
  badge,
  index = 0,
}: {
  name: string;
  nickname?: string | null;
  photoUrl?: string | null;
  stats: CardStats;
  badge?: string;
  index?: number;
}) {
  const x = useMotionValue(0.5);
  const y = useMotionValue(0.5);
  const rotateX = useSpring(useTransform(y, [0, 1], [10, -10]), { stiffness: 200, damping: 18 });
  const rotateY = useSpring(useTransform(x, [0, 1], [-12, 12]), { stiffness: 200, damping: 18 });
  const glareX = useTransform(x, [0, 1], ["-60%", "60%"]);

  const overall = stats
    ? Math.round((stats.tiro + stats.pase + stats.gambeta + stats.ritmo) / 4)
    : null;
  const display = (nickname || name.split(" ")[0] || name).toUpperCase();

  return (
    <motion.div
      initial={{ opacity: 0, y: 30, rotateY: -90 }}
      animate={{ opacity: 1, y: 0, rotateY: 0 }}
      transition={{ delay: index * 0.06, type: "spring", stiffness: 120, damping: 14 }}
      style={{ perspective: 900 }}
      className="w-full max-w-[200px]"
    >
      <motion.div
        onPointerMove={(e) => {
          const r = e.currentTarget.getBoundingClientRect();
          x.set((e.clientX - r.left) / r.width);
          y.set((e.clientY - r.top) / r.height);
        }}
        onPointerLeave={() => {
          x.set(0.5);
          y.set(0.5);
        }}
        whileHover={{ scale: 1.05 }}
        style={{ rotateX, rotateY, transformStyle: "preserve-3d" }}
        className="card-gold card-shape relative aspect-[3/4.3] w-full cursor-pointer select-none shadow-[0_20px_50px_-15px_rgba(251,191,36,0.45)]"
      >
        <motion.div className="card-glare pointer-events-none absolute inset-0" style={{ x: glareX }} />

        <div className="absolute left-[9%] top-[8%] flex flex-col items-center leading-none">
          <span className="font-[family-name:var(--font-display)] text-4xl">{overall ?? "?"}</span>
          <span className="mt-0.5 text-[10px] font-bold tracking-widest opacity-70">{overall ? "MED" : "S/V"}</span>
        </div>

        {badge && (
          <span className="absolute right-[8%] top-[8%] rounded-full bg-pitch-950/85 px-2 py-0.5 text-[9px] font-bold tracking-wider text-neon">
            {badge}
          </span>
        )}

        <div className="absolute left-1/2 top-[14%] h-[40%] w-[58%] -translate-x-1/2 overflow-hidden rounded-b-[40%]">
          {photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={photoUrl} alt={name} className="h-full w-full object-cover object-top" />
          ) : (
            <div className="flex h-full w-full items-end justify-center bg-gradient-to-b from-transparent to-black/10">
              <span className="font-[family-name:var(--font-display)] text-6xl opacity-30">{initials(name)}</span>
            </div>
          )}
        </div>

        <div className="absolute inset-x-[8%] top-[56%] border-b border-black/20 pb-1 text-center">
          <span className="font-[family-name:var(--font-display)] text-2xl tracking-wide">{display}</span>
        </div>

        <div className="absolute inset-x-[14%] top-[70%] grid grid-cols-2 gap-x-4 gap-y-0.5 text-sm">
          {STAT_LABELS.map(([key, label]) => (
            <div key={key} className="flex items-baseline gap-1.5">
              <span className="font-[family-name:var(--font-display)] text-xl leading-none">
                {stats ? stats[key] : "–"}
              </span>
              <span className="text-[11px] font-bold opacity-70">{label}</span>
            </div>
          ))}
        </div>
      </motion.div>
    </motion.div>
  );
}
