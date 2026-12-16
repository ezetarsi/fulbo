"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { callAction } from "@/lib/call-action";
import { acceptInvitation, declineInvitation } from "@/app/actions/invitations";

export type PendingInvitation = {
  id: string;
  orgName: string;
  accentColor: string;
  tagline: string | null;
  invitedBy: string | null;
  role: "ORGANIZER" | "ASSISTANT" | "MEMBER";
  memberCount: number;
};

/** Invitaciones pendientes, bien visibles: tarjetas que laten hasta que las respondés. */
export function Invitations({ invitations }: { invitations: PendingInvitation[] }) {
  const router = useRouter();
  const [gone, setGone] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const visible = invitations.filter((i) => !gone.includes(i.id));

  function respond(id: string, accept: boolean) {
    setError(null);
    startTransition(async () => {
      const res = await callAction(() => (accept ? acceptInvitation(id) : declineInvitation(id)));
      if (!res.ok) return setError(res.message);
      setGone((g) => [...g, id]);
      if (accept && res.slug) router.push(`/o/${res.slug}`);
      else router.refresh();
    });
  }

  if (visible.length === 0) return null;
  return (
    <section aria-label="Invitaciones pendientes" className="mb-10 flex w-full flex-col gap-4">
      <AnimatePresence initial>
        {visible.map((inv, i) => (
          <motion.article
            key={inv.id}
            layout
            initial={{ opacity: 0, y: -30, scale: 0.9 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, scale: 0.8, height: 0, marginBottom: 0 }}
            transition={{ type: "spring", stiffness: 200, damping: 16, delay: i * 0.1 }}
            className="relative overflow-hidden rounded-3xl p-[2px]"
          >
            <motion.div
              className="absolute inset-[-50%]"
              style={{ background: `conic-gradient(from 0deg, ${inv.accentColor}, transparent 30%, #39ff88, transparent 70%, ${inv.accentColor})` }}
              animate={{ rotate: 360 }}
              transition={{ repeat: Infinity, duration: 4, ease: "linear" }}
              aria-hidden
            />
            <div className="relative flex flex-col gap-4 rounded-[calc(1.5rem-2px)] bg-pitch-950/95 p-5 sm:flex-row sm:items-center">
              <motion.span
                className="text-5xl"
                animate={{ rotate: [0, -14, 14, -8, 8, 0] }}
                transition={{ repeat: Infinity, duration: 1.2, repeatDelay: 1.8 }}
                aria-hidden
              >
                📩
              </motion.span>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-bold tracking-widest text-neon">¡TE CONVOCARON!</p>
                <h2 className="font-[family-name:var(--font-display)] text-4xl tracking-wide" style={{ color: inv.accentColor }}>
                  {inv.orgName}
                </h2>
                <p className="text-sm text-white/70">
                  {inv.invitedBy ? `${inv.invitedBy} te invita` : "Te invitan"}
                  {inv.role === "ASSISTANT" ? " como ayudante" : ""} · {inv.memberCount}{" "}
                  {inv.memberCount === 1 ? "jugador" : "jugadores"}
                  {inv.tagline ? ` · ${inv.tagline}` : ""}
                </p>
              </div>
              <div className="flex gap-2">
                <motion.button
                  whileHover={{ scale: 1.04 }}
                  whileTap={{ scale: 0.95 }}
                  disabled={pending}
                  onClick={() => respond(inv.id, true)}
                  className="flex-1 rounded-2xl bg-neon px-5 py-3 font-bold text-pitch-950 shadow-[0_10px_30px_-10px_rgba(57,255,136,0.8)] disabled:opacity-50 sm:flex-none"
                >
                  Aceptar
                </motion.button>
                <button
                  type="button"
                  disabled={pending}
                  onClick={() => respond(inv.id, false)}
                  className="rounded-2xl bg-white/10 px-4 py-3 text-sm font-semibold text-white/80 transition hover:bg-white/20 disabled:opacity-50"
                >
                  Rechazar
                </button>
              </div>
            </div>
          </motion.article>
        ))}
      </AnimatePresence>
      {error && (
        <p role="alert" className="rounded-xl bg-red-500/15 px-4 py-2 text-sm text-red-200">
          {error}
        </p>
      )}
    </section>
  );
}
