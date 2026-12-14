"use client";

import { useRef } from "react";

/** Cuatro casilleros para el PIN, con avance automático. */
export function PinInput({
  value,
  onChange,
  onComplete,
  autoFocus,
  label,
}: {
  value: string;
  onChange: (v: string) => void;
  onComplete?: (v: string) => void;
  autoFocus?: boolean;
  label: string;
}) {
  const refs = useRef<(HTMLInputElement | null)[]>([]);

  function setAt(i: number, digit: string) {
    const chars = value.padEnd(4, " ").split("");
    chars[i] = digit || " ";
    const next = chars.join("").replace(/\s+$/, "");
    onChange(next);
    if (digit && i < 3) refs.current[i + 1]?.focus();
    if (next.replace(/\s/g, "").length === 4 && !next.includes(" ")) onComplete?.(next);
  }

  return (
    <div role="group" aria-label={label} className="flex justify-center gap-3">
      {[0, 1, 2, 3].map((i) => (
        <input
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
          type="password"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={1}
          autoFocus={autoFocus && i === 0}
          aria-label={`${label}, dígito ${i + 1}`}
          value={value[i]?.trim() ?? ""}
          onChange={(e) => setAt(i, e.target.value.replace(/\D/g, "").slice(-1))}
          onKeyDown={(e) => {
            if (e.key === "Backspace" && !value[i]?.trim() && i > 0) refs.current[i - 1]?.focus();
          }}
          onPaste={(e) => {
            const digits = e.clipboardData.getData("text").replace(/\D/g, "").slice(0, 4);
            if (digits) {
              e.preventDefault();
              onChange(digits);
              refs.current[Math.min(digits.length, 3)]?.focus();
              if (digits.length === 4) onComplete?.(digits);
            }
          }}
          className="glass h-16 w-14 rounded-2xl text-center text-3xl font-bold text-white outline-none transition focus:border-neon focus:shadow-[0_0_0_4px_rgba(57,255,136,0.2)]"
        />
      ))}
    </div>
  );
}
