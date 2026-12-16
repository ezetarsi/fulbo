"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { Avatar } from "@/components/avatar";
import { Invitations, type PendingInvitation } from "@/components/invitations";

type OrgPreview = {
  slug: string;
  name: string;
  tagline: string | null;
  accentColor: string;
  role: "ORGANIZER" | "ASSISTANT" | "MEMBER";
  memberCount: number;
  preview: { name: string; photoUrl: string | null }[];
  pending: number;
};

type OtherOrg = {
  slug: string;
  name: string;
  accentColor: string;
  memberCount: number;
  matchCount: number;
  organizer: string | null;
  createdAt: string;
};

export function OrgPicker({
  greetingName,
  orgs,
  others,
  invitations,
}: {
  greetingName: string;
  orgs: OrgPreview[];
  others: OtherOrg[];
  invitations: PendingInvitation[];
}) {
  return (
    <div className="w-full">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-10 text-center">
        <h1 className="font-[family-name:var(--font-display)] text-5xl tracking-wide sm:text-6xl">
          ¿Dónde jugamos hoy, <span className="text-shine">{greetingName}</span>?
        </h1>
        <p className="mt-2 text-emerald-100/60">
          {orgs.length === 0
            ? invitations.length > 0
              ? "Tenés invitaciones esperando. ¡Aceptalas y a jugar!"
              : "Todavía no estás en ninguna organización. Armá la tuya o esperá que te convoquen."
            : orgs.length === 1
              ? "Estás convocado en 1 organización"
              : `Estás convocado en ${orgs.length} organizaciones`}
        </p>
      </motion.div>

      <Invitations invitations={invitations} />

      <div className="grid gap-6 sm:grid-cols-2">
        {orgs.map((org, i) => (
          <motion.div
            key={org.slug}
            initial={{ opacity: 0, y: 40, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ delay: 0.1 + i * 0.12, type: "spring", stiffness: 140, damping: 16 }}
            whileHover={{ y: -8 }}
          >
            <Link
              href={`/o/${org.slug}`}
              className="glass group relative block overflow-hidden rounded-3xl p-6 transition hover:border-white/30"
            >
              <div
                className="absolute -right-16 -top-16 h-48 w-48 rounded-full opacity-30 blur-3xl transition group-hover:opacity-60"
                style={{ background: org.accentColor }}
                aria-hidden
              />
              <div className="relative flex items-start justify-between">
                <div>
                  <h2 className="font-[family-name:var(--font-display)] text-5xl tracking-wide" style={{ color: org.accentColor }}>
                    {org.name}
                  </h2>
                  {org.tagline && <p className="text-sm text-white/60">{org.tagline}</p>}
                </div>
                {org.role !== "MEMBER" && (
                  <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-bold tracking-wider text-white/80">
                    {org.role === "ORGANIZER" ? "ORGANIZADOR" : "AYUDANTE"}
                  </span>
                )}
              </div>

              <div className="relative mt-8 flex items-center justify-between">
                <div className="flex -space-x-3">
                  {org.preview.map((p, j) => (
                    <motion.span
                      key={j}
                      initial={{ opacity: 0, x: -10 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.3 + i * 0.12 + j * 0.05 }}
                    >
                      <Avatar name={p.name} photoUrl={p.photoUrl} size={38} />
                    </motion.span>
                  ))}
                </div>
                <span className="text-sm text-white/70">
                  <strong className="text-white">{org.memberCount}</strong> jugadores
                </span>
              </div>

              <div className="relative mt-6 flex items-center justify-end gap-2 text-sm font-semibold text-white/80 transition group-hover:text-white">
                {org.pending > 0 && (
                  <span className="mr-auto rounded-full bg-red-500/90 px-2.5 py-1 text-xs font-bold text-white">
                    {org.pending} por votar
                  </span>
                )}
                Entrar
                <motion.span className="inline-block" animate={{ x: [0, 4, 0] }} transition={{ repeat: Infinity, duration: 1.4 }}>
                  →
                </motion.span>
              </div>
            </Link>
          </motion.div>
        ))}
        <motion.div
          initial={{ opacity: 0, y: 40, scale: 0.95 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ delay: 0.1 + orgs.length * 0.12, type: "spring", stiffness: 140, damping: 16 }}
          whileHover={{ y: -8 }}
        >
          <Link
            href="/nueva-organizacion"
            className="group flex h-full min-h-48 flex-col items-center justify-center gap-3 rounded-3xl border-2 border-dashed border-white/15 p-6 text-center transition hover:border-neon/60 hover:bg-neon/5"
          >
            <motion.span
              className="grid h-14 w-14 place-items-center rounded-full bg-neon/15 text-3xl text-neon"
              animate={{ rotate: [0, 90, 90, 0] }}
              transition={{ repeat: Infinity, duration: 4, times: [0, 0.15, 0.85, 1] }}
            >
              +
            </motion.span>
            <span className="font-[family-name:var(--font-display)] text-3xl tracking-wide">Crear organización</span>
            <span className="text-sm text-white/50">Armá tu grupo y convocá a tus amigos</span>
          </Link>
        </motion.div>
      </div>

      {others.length > 0 && <OthersSection others={others} />}
    </div>
  );
}

function OthersSection({ others }: { others: OtherOrg[] }) {
  return (
    <motion.section
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.4 }}
      className="mt-14"
    >
      <div className="mb-4">
        <span className="rounded-full bg-amber-400/15 px-2.5 py-1 text-[10px] font-bold tracking-wider text-amber-200">SUPER ADMIN</span>
        <h2 className="mt-2 font-[family-name:var(--font-display)] text-3xl tracking-wide">
          Organizaciones de otros <span className="text-white/40">({others.length})</span>
        </h2>
      </div>
      <ul className="flex flex-col gap-2">
        {others.map((o, i) => (
          <motion.li
            key={o.slug}
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.5 + i * 0.04 }}
          >
            <Link
              href={`/o/${o.slug}`}
              className="glass flex items-center gap-4 rounded-2xl px-4 py-3 transition hover:border-white/30"
            >
              <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: o.accentColor }} aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold" style={{ color: o.accentColor }}>
                  {o.name}
                </p>
                <p className="truncate text-xs text-white/50">
                  {o.organizer ? `Organiza ${o.organizer}` : "Sin organizador"} · creada el {o.createdAt}
                </p>
              </div>
              <span className="shrink-0 text-right text-xs text-white/60">
                <strong className="text-white">{o.memberCount}</strong> jug. · <strong className="text-white">{o.matchCount}</strong> part.
              </span>
            </Link>
          </motion.li>
        ))}
      </ul>
    </motion.section>
  );
}
