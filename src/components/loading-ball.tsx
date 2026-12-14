export function LoadingBall({ label = "Cargando…" }: { label?: string }) {
  return (
    <div className="flex flex-1 flex-col items-center justify-center gap-3 py-24 text-emerald-100/60" role="status">
      <span className="animate-bounce text-4xl" aria-hidden>
        ⚽
      </span>
      <span className="text-sm">{label}</span>
    </div>
  );
}
