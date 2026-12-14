"use client";

import { motion } from "motion/react";

export type StreakInfo = { kind: "W" | "D" | "L"; n: number } | null | undefined;

/** Desde cuántos partidos seguidos se considera racha. */
export const STREAK_MIN = 2;

export function streakLabel(s: StreakInfo) {
  if (!s) return "Sin partidos";
  if (s.n < STREAK_MIN) return s.kind === "W" ? "Ganó el último" : s.kind === "L" ? "Perdió el último" : "Empató el último";
  if (s.kind === "W") return `🔥 ${s.n} victorias`;
  if (s.kind === "L") return `❄️ ${s.n} derrotas`;
  return `${s.n} empates seguidos`;
}

/** Fueguito animado (racha ganadora) o copo de hielo animado (racha perdedora). */
export function Streak({ streak, size = 18, showCount = true, onCard = false }: { streak: StreakInfo; size?: number; showCount?: boolean; onCard?: boolean }) {
  if (!streak || streak.n < STREAK_MIN || streak.kind === "D") return null;
  const hot = streak.kind === "W";
  const title = `${streak.n} ${hot ? "victorias" : "derrotas"} seguidas`;
  return (
    <span
      className={`inline-flex items-center gap-0.5 rounded-full px-1.5 py-0.5 font-bold leading-none ${
        onCard ? (hot ? "bg-pitch-950/85 text-orange-300" : "bg-pitch-950/85 text-sky-200") : hot ? "bg-orange-500/20 text-orange-200" : "bg-sky-400/20 text-sky-100"
      }`}
      style={{ fontSize: size * 0.62 }}
      title={title}
      aria-label={title}
    >
      {hot ? <Fire size={size} /> : <Ice size={size} />}
      {showCount && <span className="tabular-nums">{streak.n}</span>}
    </span>
  );
}

function Fire({ size }: { size: number }) {
  return (
    <span className="relative inline-flex items-center justify-center" style={{ width: size, height: size }} aria-hidden>
      {/* brasas que suben */}
      {[0, 1, 2].map((i) => (
        <motion.span
          key={i}
          className="absolute rounded-full bg-amber-300"
          style={{ width: size * 0.14, height: size * 0.14, left: `${30 + i * 18}%`, bottom: "40%" }}
          animate={{ y: [0, -size * 0.9], opacity: [0, 1, 0], scale: [1, 0.4] }}
          transition={{ duration: 1 + i * 0.25, repeat: Infinity, delay: i * 0.35, ease: "easeOut" }}
        />
      ))}
      <motion.span
        className="relative block origin-bottom"
        style={{ fontSize: size * 0.95, lineHeight: 1 }}
        animate={{
          scaleY: [1, 1.12, 0.94, 1.08, 1],
          scaleX: [1, 0.94, 1.04, 0.97, 1],
          rotate: [-3, 3, -2, 2, -3],
          filter: [
            "drop-shadow(0 0 2px rgba(251,146,60,0.6))",
            "drop-shadow(0 0 7px rgba(251,146,60,0.95))",
            "drop-shadow(0 0 3px rgba(251,146,60,0.7))",
          ],
        }}
        transition={{ duration: 0.9, repeat: Infinity, ease: "easeInOut" }}
      >
        🔥
      </motion.span>
    </span>
  );
}

function Ice({ size }: { size: number }) {
  return (
    <span className="relative inline-flex items-center justify-center" style={{ width: size, height: size }} aria-hidden>
      {/* destellos de escarcha */}
      {[0, 1].map((i) => (
        <motion.span
          key={i}
          className="absolute block rounded-full bg-white"
          style={{ width: size * 0.12, height: size * 0.12, top: i ? "8%" : "70%", left: i ? "78%" : "6%" }}
          animate={{ scale: [0, 1.3, 0], opacity: [0, 1, 0] }}
          transition={{ duration: 1.6, repeat: Infinity, delay: i * 0.8 }}
        />
      ))}
      <motion.span
        className="relative block"
        style={{ fontSize: size * 0.9, lineHeight: 1 }}
        animate={{
          rotate: [0, 360],
          scale: [1, 1.08, 1],
          filter: [
            "drop-shadow(0 0 2px rgba(125,211,252,0.6))",
            "drop-shadow(0 0 7px rgba(186,230,253,1))",
            "drop-shadow(0 0 2px rgba(125,211,252,0.6))",
          ],
        }}
        transition={{ rotate: { duration: 6, repeat: Infinity, ease: "linear" }, scale: { duration: 2, repeat: Infinity }, filter: { duration: 2, repeat: Infinity } }}
      >
        ❄️
      </motion.span>
    </span>
  );
}

/** Puntitos con los últimos resultados (G verde, E gris, P rojo). */
export function FormDots({ form }: { form: ("W" | "D" | "L")[] }) {
  return (
    <span className="inline-flex gap-1" aria-label={`Últimos: ${form.map((o) => (o === "W" ? "G" : o === "D" ? "E" : "P")).join(" ")}`}>
      {form.map((o, i) => (
        <motion.span
          key={i}
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ delay: i * 0.06, type: "spring", stiffness: 300, damping: 15 }}
          className={`flex h-5 w-5 items-center justify-center rounded-full text-[10px] font-bold ${
            o === "W" ? "bg-neon text-pitch-950" : o === "L" ? "bg-red-500 text-white" : "bg-white/25 text-white"
          }`}
        >
          {o === "W" ? "G" : o === "D" ? "E" : "P"}
        </motion.span>
      ))}
    </span>
  );
}
