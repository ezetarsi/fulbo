"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { Avatar } from "@/components/avatar";

type OrgPreview = {
  slug: string;
  name: string;
  tagline: string | null;
  accentColor: string;
  role: "ORGANIZER" | "MEMBER";
  memberCount: number;
  preview: { name: string; photoUrl: string | null }[];
  pending: number;
};

export function OrgPicker({ firstName, orgs }: { firstName: string; orgs: OrgPreview[] }) {
  return (
    <div className="w-full">
      <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} className="mb-10 text-center">
        <h1 className="font-[family-name:var(--font-display)] text-5xl tracking-wide sm:text-6xl">
          ¿Dónde jugamos hoy, <span className="text-shine">{firstName}</span>?
        </h1>
        <p className="mt-2 text-emerald-100/60">Estás convocado en {orgs.length} organizaciones</p>
      </motion.div>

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
                {org.role === "ORGANIZER" && (
                  <span className="rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-bold tracking-wider text-white/80">
                    ORGANIZADOR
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
      </div>
    </div>
  );
}
