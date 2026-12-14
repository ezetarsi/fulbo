/** Marca de la app: "Fulbo" en general; dentro de SEBIGUS se llama "Sebigol". */
const BRANDS: Record<string, [string, string]> = {
  sebigus: ["SEBI", "GOL"],
};
const DEFAULT_BRAND: [string, string] = ["FUL", "BO"];

export function Logo({ className = "", orgSlug }: { className?: string; orgSlug?: string }) {
  const [white, green] = (orgSlug && BRANDS[orgSlug]) || DEFAULT_BRAND;
  return (
    <span className={`font-[family-name:var(--font-display)] tracking-wider ${className}`}>
      <span className="text-white">{white}</span>
      <span className="text-neon">{green}</span>
    </span>
  );
}
