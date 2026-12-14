import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4 text-center">
      <span className="text-6xl" aria-hidden>
        🟥
      </span>
      <h1 className="font-[family-name:var(--font-display)] text-5xl tracking-wide">Fuera de juego</h1>
      <p className="text-white/60">Esta página no existe o no tenés acceso.</p>
      <Link href="/" className="rounded-2xl bg-neon px-5 py-3 font-bold text-pitch-950">
        Volver al inicio
      </Link>
    </main>
  );
}
