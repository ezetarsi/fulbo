"use client";

import { useState } from "react";
import { motion, useMotionValue, useSpring, useTransform } from "motion/react";
import { initials } from "@/lib/format";
import { Streak, type StreakInfo } from "./streak";
import { positionLabel } from "@/lib/positions";
import { BASE_KEYS, STAT_DEFS, average, statKeys, type StatKey } from "@/lib/stat-defs";

export type CardStats = Partial<Record<StatKey, number | null>> | null;

export type PlayerCardProps = {
  name: string;
  nickname?: string | null;
  photoUrl?: string | null;
  position?: string | null;
  stats: CardStats;
  badge?: string;
  index?: number;
  /** Líneas para el dorso de la carta. */
  details?: { label: string; value: string }[];
  /** Si es false, la carta no se da vuelta (por ejemplo, en la vista previa del editor). */
  flippable?: boolean;
  animateIn?: boolean;
  /** Cantidad de veces que fue MVP. */
  mvps?: number;
  streak?: StreakInfo;
  /** La organización vota también Defensa (LOSPI). */
  withDefense?: boolean;
};

/** Carta estilo FIFA: se inclina en 3D con el mouse y se da vuelta al tocarla. */
export function PlayerCard({
  name,
  nickname,
  photoUrl,
  position,
  stats,
  badge,
  index = 0,
  details = [],
  flippable = true,
  animateIn = true,
  mvps = 0,
  streak,
  withDefense = false,
}: PlayerCardProps) {
  const [flipped, setFlipped] = useState(false);
  const x = useMotionValue(0.5);
  const y = useMotionValue(0.5);
  const rotateX = useSpring(useTransform(y, [0, 1], [10, -10]), { stiffness: 200, damping: 18 });
  const rotateY = useSpring(useTransform(x, [0, 1], [-12, 12]), { stiffness: 200, damping: 18 });
  const glareX = useTransform(x, [0, 1], ["-60%", "60%"]);

  const keys = statKeys(withDefense);
  const complete = stats && BASE_KEYS.every((k) => typeof stats[k] === "number");
  const overall = complete ? average(stats, keys) : null;
  const display = (nickname || name.split(" ")[0] || name).toUpperCase();

  return (
    <motion.div
      initial={animateIn ? { opacity: 0, y: 30, rotateY: -90 } : false}
      animate={{ opacity: 1, y: 0, rotateY: 0 }}
      transition={{ delay: index * 0.06, type: "spring", stiffness: 120, damping: 14 }}
      style={{ perspective: 1000 }}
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
        className="w-full"
      >
        <motion.button
          type="button"
          disabled={!flippable}
          onClick={() => setFlipped((f) => !f)}
          aria-label={flipped ? `Ver frente de la carta de ${name}` : `Dar vuelta la carta de ${name}`}
          animate={{ rotateY: flipped ? 180 : 0 }}
          transition={{ type: "spring", stiffness: 90, damping: 14 }}
          style={{ transformStyle: "preserve-3d" }}
          className="relative block aspect-[3/4.3] w-full cursor-pointer select-none text-left disabled:cursor-default"
        >
          {/* Frente */}
          <div
            className="card-gold card-shape absolute inset-0 shadow-[0_20px_50px_-15px_rgba(251,191,36,0.45)]"
            style={{ backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden" }}
          >
            <motion.div className="card-glare pointer-events-none absolute inset-0" style={{ x: glareX }} />

            {/* Foto a la derecha, como en las cartas FIFA: la media y la posición quedan libres a la izquierda. */}
            <div
              className={`absolute right-[6%] top-[9%] w-[62%] overflow-hidden ${withDefense ? "h-[44%]" : "h-[47%]"}`}
              style={{
                maskImage: "linear-gradient(to bottom, black 72%, transparent 100%)",
                WebkitMaskImage: "linear-gradient(to bottom, black 72%, transparent 100%)",
              }}
            >
              {photoUrl ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={photoUrl} alt={name} className="h-full w-full rounded-t-2xl object-cover object-[50%_20%]" draggable={false} />
              ) : (
                <div className="flex h-full w-full items-end justify-center">
                  <span className="font-[family-name:var(--font-display)] text-6xl opacity-30">{initials(name)}</span>
                </div>
              )}
            </div>

            <div className="absolute left-[7%] top-[8%] z-10 flex w-[24%] flex-col items-center leading-none">
              <span className={`font-[family-name:var(--font-display)] ${overall !== null && !Number.isInteger(overall) ? "text-3xl" : "text-4xl"}`}>
                {overall !== null ? fmt(overall) : "?"}
              </span>
              <span className="mt-1 w-full border-t border-black/20 pt-1 text-center text-[10px] font-bold tracking-widest opacity-70">
                {position ?? (overall !== null ? "PROM" : "S/V")}
              </span>
              {mvps > 0 && (
                <span
                  className="mt-1.5 rounded-full bg-pitch-950/85 px-1.5 py-0.5 text-[10px] font-bold text-gold-300"
                  title={`${mvps} ${mvps === 1 ? "vez" : "veces"} MVP`}
                >
                  ⭐{mvps}
                </span>
              )}
              <span className="mt-1.5">
                <Streak streak={streak} size={16} onCard />
              </span>
            </div>

            {badge && (
              <span className="absolute right-[8%] top-[6%] z-10 rounded-full shadow bg-pitch-950/85 px-2 py-0.5 text-[9px] font-bold tracking-wider text-neon">
                {badge}
              </span>
            )}

            <div className={`absolute inset-x-[8%] z-10 border-b ${withDefense ? "top-[53%]" : "top-[56%]"} border-black/20 pb-1 text-center`}>
              <span
                className={`block truncate font-[family-name:var(--font-display)] tracking-wide ${
                  display.length > 13 ? "text-base" : display.length > 9 ? "text-xl" : "text-2xl"
                }`}
              >
                {display}
              </span>
            </div>

            <div className={`absolute inset-x-[14%] z-10 grid grid-cols-2 gap-x-4 text-sm ${withDefense ? "top-[65%] gap-y-0" : "top-[70%] gap-y-0.5"}`}>
              {keys.map((key) => [key, STAT_DEFS[key].short] as const).map(([key, label]) => (
                <div key={key} className={`flex items-baseline gap-1.5 ${key === "defensa" ? "col-span-2 justify-center" : ""}`}>
                  <span className="font-[family-name:var(--font-display)] text-xl leading-none">{typeof stats?.[key] === "number" ? fmt(stats[key]!) : "–"}</span>
                  <span className="text-[11px] font-bold opacity-70">{label}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Dorso */}
          <div
            className="card-shape absolute inset-0 flex flex-col items-center bg-gradient-to-br from-pitch-800 via-pitch-900 to-black px-[12%] pt-[12%] text-center text-white ring-1 ring-gold-400/40"
            style={{ transform: "rotateY(180deg)", backfaceVisibility: "hidden", WebkitBackfaceVisibility: "hidden" }}
          >
            <span className="font-[family-name:var(--font-display)] text-2xl tracking-wider text-gold-300">{display}</span>
            <span className="text-[11px] text-white/60">{name}</span>
            <span className="my-2 h-px w-full bg-gold-400/30" />
            <dl className="flex w-full flex-col gap-1 text-[11px]">
              <Row label="Posición" value={positionLabel(position) ?? "Sin definir"} />
              {details.map((d) => (
                <Row key={d.label} label={d.label} value={d.value} />
              ))}
            </dl>
            <span className="mt-auto mb-[16%] text-[10px] tracking-widest text-white/40">TOCÁ PARA VOLVER</span>
          </div>
        </motion.button>
      </motion.div>
    </motion.div>
  );
}

/** 7 → "7", 7.25 → "7,3" */
export function fmt(n: number) {
  return Number.isInteger(n) ? String(n) : n.toFixed(1).replace(".", ",");
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-2">
      <dt className="text-white/50">{label}</dt>
      <dd className="truncate font-semibold">{value}</dd>
    </div>
  );
}
