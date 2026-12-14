"use client";

import { useEffect, useRef } from "react";

/**
 * Fondo animado: un partido 5 vs 5 en loop. Los jugadores son mini cartas con la silueta
 * de "contacto sin foto" y la pelota deja un trazo en pases, centros y remates.
 * Todo en un canvas para que sea liviano. Con "reducir movimiento" queda una foto fija.
 */

type Vec = { x: number; y: number };
type Player = { team: 0 | 1; home: Vec; pos: Vec; phase: number; isKeeper: boolean };
type Kind = "pass" | "cross" | "shot" | "restart";
type Flight = { from: Vec; to: Vec; t0: number; dur: number; kind: Kind; peak: number; target: number | null };

const TEAM_COLORS = ["#39ff88", "#22d3ee"] as const;
// Formación para el equipo que ataca hacia la derecha (x normalizado 0..1, y 0..1)
const FORMATION: [number, number][] = [
  [0.05, 0.5],
  [0.24, 0.28],
  [0.24, 0.72],
  [0.45, 0.5],
  [0.62, 0.32],
];

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const dist = (a: Vec, b: Vec) => Math.hypot(a.x - b.x, a.y - b.y);
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

function makePlayers(): Player[] {
  const players: Player[] = [];
  for (const team of [0, 1] as const) {
    FORMATION.forEach(([x, y], i) => {
      const home = team === 0 ? { x, y } : { x: 1 - x, y: 1 - y };
      players.push({ team, home, pos: { ...home }, phase: Math.random() * Math.PI * 2, isKeeper: i === 0 });
    });
  }
  return players;
}

export function MatchBackground({ className = "" }: { className?: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current!;
    const ctx = canvas.getContext("2d")!;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    // El canvas no entiende var(--...): leemos la familia real de la fuente de títulos.
    const displayFont = getComputedStyle(document.documentElement).getPropertyValue("--font-display").trim() || "sans-serif";

    let w = 0;
    let h = 0;
    let dpr = 1;
    let portrait = false;
    // Rectángulo de la cancha en pantalla
    let fx = 0;
    let fy = 0;
    let fw = 0;
    let fh = 0;

    function resize() {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = canvas.clientWidth;
      h = canvas.clientHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      portrait = h > w;
      const margin = Math.min(w, h) * 0.06;
      const long = (portrait ? h : w) - margin * 2;
      const short = (portrait ? w : h) - margin * 2;
      // Proporción de cancha ~ 1.6:1
      let L = long;
      let S = long / 1.6;
      if (S > short) {
        S = short;
        L = short * 1.6;
      }
      if (portrait) {
        fw = S;
        fh = L;
      } else {
        fw = L;
        fh = S;
      }
      fx = (w - fw) / 2;
      fy = (h - fh) / 2;
    }

    // Coordenadas normalizadas de cancha (x = largo) a pantalla
    function toScreen(p: Vec): Vec {
      if (portrait) return { x: fx + p.y * fw, y: fy + (1 - p.x) * fh };
      return { x: fx + p.x * fw, y: fy + p.y * fh };
    }
    const unit = () => Math.min(fw, fh);

    const players = makePlayers();
    let owner = 0; // índice del jugador con la pelota
    let ball: Vec = { ...players[0]!.pos };
    let flight: Flight | null = null;
    let holdUntil = 0;
    let trail: { p: Vec; z: number; t: number }[] = [];
    let flash: { at: Vec; t: number } | null = null;

    const attackDir = (team: number) => (team === 0 ? 1 : -1);
    const progress = (pl: Player) => (pl.team === 0 ? pl.pos.x : 1 - pl.pos.x); // 0 = arco propio, 1 = arco rival

    function launch(now: number, to: Vec, kind: Kind, target: number | null) {
      const d = dist(ball, to);
      const speed = kind === "shot" ? 1.1 : kind === "cross" ? 0.42 : kind === "restart" ? 0.5 : 0.55;
      flight = {
        from: { ...ball },
        to,
        t0: now,
        dur: Math.max(0.35, d / speed) * 1000,
        kind,
        peak: kind === "cross" ? 0.09 : kind === "restart" ? 0.12 : kind === "shot" ? 0.015 : 0,
        target,
      };
    }

    function decide(now: number) {
      const pl = players[owner]!;
      const mates = players.map((p, i) => ({ p, i })).filter(({ p, i }) => p.team === pl.team && i !== owner);
      const rivals = players.map((p, i) => ({ p, i })).filter(({ p }) => p.team !== pl.team);
      const prog = progress(pl);

      // Remate
      if (prog > 0.58 && Math.random() < 0.55) {
        const goalX = pl.team === 0 ? 1 : 0;
        launch(now, { x: goalX, y: rand(0.42, 0.58) }, "shot", null);
        return;
      }
      // Centro desde la banda
      const wide = pl.pos.y < 0.3 || pl.pos.y > 0.7;
      if (prog > 0.45 && wide && Math.random() < 0.6) {
        const fwd = mates.filter(({ p }) => !p.isKeeper).sort((a, b) => progress(b.p) - progress(a.p))[0]!;
        const box = { x: pl.team === 0 ? rand(0.8, 0.88) : rand(0.12, 0.2), y: rand(0.4, 0.6) };
        fwd.p.home = { ...box };
        launch(now, box, "cross", fwd.i);
        return;
      }
      // Pase, preferentemente hacia adelante
      const options = mates
        .filter(({ p }) => !p.isKeeper || prog < 0.2)
        .map((m) => ({ ...m, score: progress(m.p) - prog + rand(-0.15, 0.35) }))
        .sort((a, b) => b.score - a.score);
      const pick = options[0]!;
      // A veces la intercepta un rival
      if (Math.random() < 0.18) {
        const mid = { x: (pl.pos.x + pick.p.pos.x) / 2, y: (pl.pos.y + pick.p.pos.y) / 2 };
        const thief = rivals.filter(({ p }) => !p.isKeeper).sort((a, b) => dist(a.p.pos, mid) - dist(b.p.pos, mid))[0]!;
        launch(now, { ...thief.p.pos }, "pass", thief.i);
        return;
      }
      // Pase al espacio: un poco adelante del compañero
      const lead = { x: pick.p.pos.x + attackDir(pl.team) * rand(0.02, 0.07), y: pick.p.pos.y + rand(-0.05, 0.05) };
      launch(now, lead, "pass", pick.i);
    }

    function land(now: number, f: Flight) {
      if (f.kind === "shot") {
        flash = { at: { ...f.to }, t: now };
        // Saca el arquero rival
        const keeper = players.findIndex((p) => p.isKeeper && p.team !== players[owner]!.team);
        owner = keeper;
        ball = { ...players[keeper]!.home };
        trail = [];
        holdUntil = now + 1400;
        resetShape();
        return;
      }
      if (f.target !== null) owner = f.target;
      holdUntil = now + rand(350, 900);
    }

    function resetShape() {
      players.forEach((p, i) => {
        const [x, y] = FORMATION[i % 5]!;
        p.home = p.team === 0 ? { x, y } : { x: 1 - x, y: 1 - y };
      });
    }

    function step(now: number) {
      const t = now / 1000;
      // Movimiento de jugadores
      players.forEach((p, i) => {
        const sway = { x: Math.sin(t * 0.7 + p.phase) * 0.025, y: Math.cos(t * 0.9 + p.phase) * 0.035 };
        let target = { x: p.home.x + sway.x, y: p.home.y + sway.y };
        if (!p.isKeeper) {
          // El bloque acompaña a la pelota
          target.x = lerp(target.x, ball.x, 0.18);
          target.y = lerp(target.y, ball.y, 0.22);
        } else {
          target.y = lerp(0.5, ball.y, 0.25);
        }
        if (i === owner && !flight) target = { ...ball };
        if (flight && i === flight.target) target = { ...flight.to };
        const k = i === owner || (flight && i === flight.target) ? 0.06 : 0.025;
        p.pos.x = lerp(p.pos.x, target.x, k);
        p.pos.y = lerp(p.pos.y, target.y, k);
      });

      let z = 0;
      if (flight) {
        const f: Flight = flight;
        const raw = Math.min(1, (now - f.t0) / f.dur);
        const e = f.kind === "shot" ? raw : ease(raw);
        ball = { x: lerp(f.from.x, f.to.x, e), y: lerp(f.from.y, f.to.y, e) };
        z = Math.sin(Math.PI * raw) * f.peak;
        trail.push({ p: { ...ball }, z, t: now });
        if (raw >= 1) {
          flight = null;
          land(now, f);
        }
      } else {
        // Conducción: avanza un poquito con la pelota
        const pl = players[owner]!;
        if (!pl.isKeeper) pl.home.x += attackDir(pl.team) * 0.0006;
        ball = { x: pl.pos.x + attackDir(pl.team) * 0.012, y: pl.pos.y + 0.008 };
        if (now > holdUntil) {
          if (pl.isKeeper) {
            const mates = players.map((p, i) => ({ p, i })).filter(({ p, i }) => p.team === pl.team && i !== owner && !p.isKeeper);
            const m = mates[Math.floor(Math.random() * mates.length)]!;
            launch(now, { ...m.p.pos }, "restart", m.i);
          } else decide(now);
        }
      }
      trail = trail.filter((s) => now - s.t < 900);
      return z;
    }

    function drawField() {
      const u = unit();
      ctx.save();
      ctx.strokeStyle = "rgba(255,255,255,0.10)";
      ctx.lineWidth = Math.max(1, u * 0.004);
      ctx.strokeRect(fx, fy, fw, fh);
      const c = toScreen({ x: 0.5, y: 0.5 });
      ctx.beginPath();
      if (portrait) {
        ctx.moveTo(fx, c.y);
        ctx.lineTo(fx + fw, c.y);
      } else {
        ctx.moveTo(c.x, fy);
        ctx.lineTo(c.x, fy + fh);
      }
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(c.x, c.y, u * 0.15, 0, Math.PI * 2);
      ctx.stroke();
      // Áreas
      for (const side of [0, 1]) {
        const x0 = side === 0 ? 0 : 1 - 0.16;
        const a = toScreen({ x: x0, y: 0.22 });
        const b = toScreen({ x: x0 + 0.16, y: 0.78 });
        ctx.strokeRect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
        const g1 = toScreen({ x: side === 0 ? -0.015 : 1, y: 0.42 });
        const g2 = toScreen({ x: side === 0 ? 0 : 1.015, y: 0.58 });
        ctx.strokeStyle = "rgba(255,255,255,0.18)";
        ctx.strokeRect(Math.min(g1.x, g2.x), Math.min(g1.y, g2.y), Math.abs(g2.x - g1.x), Math.abs(g2.y - g1.y));
        ctx.strokeStyle = "rgba(255,255,255,0.10)";
      }
      ctx.restore();
    }

    function drawPlayer(p: Player, hasBall: boolean) {
      const u = unit();
      const s = toScreen(p.pos);
      const cw = u * 0.045;
      const ch = cw * 1.38;
      const color = TEAM_COLORS[p.team];
      ctx.save();
      ctx.translate(s.x, s.y);
      // Sombra
      ctx.fillStyle = "rgba(0,0,0,0.35)";
      ctx.beginPath();
      ctx.ellipse(0, ch * 0.55, cw * 0.55, cw * 0.16, 0, 0, Math.PI * 2);
      ctx.fill();
      // Carta
      ctx.shadowColor = color;
      ctx.shadowBlur = hasBall ? 18 : 6;
      ctx.fillStyle = "rgba(10,30,20,0.85)";
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(1, cw * 0.06);
      roundRect(-cw / 2, -ch / 2, cw, ch, cw * 0.18);
      ctx.fill();
      ctx.stroke();
      ctx.shadowBlur = 0;
      // Silueta de contacto sin foto
      ctx.fillStyle = color;
      ctx.globalAlpha = 0.85;
      ctx.beginPath();
      ctx.arc(0, -ch * 0.12, cw * 0.17, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, ch * 0.2, cw * 0.3, cw * 0.2, 0, Math.PI, 0);
      ctx.fill();
      ctx.restore();
    }

    function roundRect(x: number, y: number, w2: number, h2: number, r: number) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w2, y, x + w2, y + h2, r);
      ctx.arcTo(x + w2, y + h2, x, y + h2, r);
      ctx.arcTo(x, y + h2, x, y, r);
      ctx.arcTo(x, y, x + w2, y, r);
      ctx.closePath();
    }

    function drawBall(now: number, z: number) {
      const u = unit();
      // Trazo
      if (trail.length > 1) {
        const kind = flight?.kind;
        const color = kind === "shot" ? "255,214,10" : kind === "cross" ? "255,255,255" : "57,255,136";
        for (let i = 1; i < trail.length; i++) {
          const a = trail[i - 1]!;
          const b = trail[i]!;
          const life = 1 - (now - b.t) / 900;
          const pa = toScreen(a.p);
          const pb = toScreen(b.p);
          ctx.strokeStyle = `rgba(${color},${0.55 * life})`;
          ctx.lineWidth = u * 0.008 * life + 1;
          ctx.lineCap = "round";
          ctx.beginPath();
          ctx.moveTo(pa.x, pa.y - a.z * u * 2.2);
          ctx.lineTo(pb.x, pb.y - b.z * u * 2.2);
          ctx.stroke();
        }
      }
      const s = toScreen(ball);
      const r = u * (0.011 + z * 0.12);
      // Sombra en el piso
      ctx.fillStyle = "rgba(0,0,0,0.4)";
      ctx.beginPath();
      ctx.ellipse(s.x, s.y + u * 0.006, r * 0.9, r * 0.4, 0, 0, Math.PI * 2);
      ctx.fill();
      // Pelota
      const by = s.y - z * u * 2.2;
      ctx.fillStyle = "#ffffff";
      ctx.shadowColor = "rgba(255,255,255,0.8)";
      ctx.shadowBlur = 10;
      ctx.beginPath();
      ctx.arc(s.x, by, r, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
      ctx.fillStyle = "#111";
      ctx.beginPath();
      ctx.arc(s.x + Math.sin(now / 90) * r * 0.3, by, r * 0.35, 0, Math.PI * 2);
      ctx.fill();
    }

    function drawFlash(now: number) {
      if (!flash) return;
      const age = (now - flash.t) / 1000;
      if (age > 1.2) {
        flash = null;
        return;
      }
      const s = toScreen(flash.at);
      const u = unit();
      ctx.save();
      ctx.strokeStyle = `rgba(255,214,10,${1 - age / 1.2})`;
      ctx.lineWidth = 3;
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.arc(s.x, s.y, u * (0.03 + age * 0.12 + k * 0.03), 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.fillStyle = `rgba(255,255,255,${0.9 - age / 1.4})`;
      ctx.font = `${Math.round(u * 0.07)}px ${displayFont}, sans-serif`;
      ctx.textAlign = "center";
      const label = toScreen({ x: flash.at.x > 0.5 ? 0.86 : 0.14, y: 0.15 });
      ctx.fillText("¡GOL!", label.x, label.y - age * 20);
      ctx.restore();
    }

    let raf = 0;
    function frame(now: number) {
      ctx.clearRect(0, 0, w, h);
      const z = reduced ? 0 : step(now);
      drawField();
      players.forEach((p, i) => drawPlayer(p, i === owner && !flight));
      drawBall(now, z);
      drawFlash(now);
      if (!reduced) raf = requestAnimationFrame(frame);
    }

    resize();
    const ro = new ResizeObserver(() => {
      resize();
      if (reduced) frame(performance.now());
    });
    ro.observe(canvas);
    const onVis = () => {
      cancelAnimationFrame(raf);
      if (!document.hidden && !reduced) raf = requestAnimationFrame(frame);
    };
    document.addEventListener("visibilitychange", onVis);
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);

  return <canvas ref={canvasRef} aria-hidden className={`pointer-events-none fixed inset-0 h-full w-full ${className}`} />;
}
