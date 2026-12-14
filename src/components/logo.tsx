export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`font-[family-name:var(--font-display)] tracking-wider ${className}`}>
      <span className="text-white">SEBI</span>
      <span className="text-neon">GOL</span>
    </span>
  );
}
