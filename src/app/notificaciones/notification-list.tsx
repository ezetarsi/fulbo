"use client";

import { useEffect } from "react";
import Link from "next/link";
import { motion } from "motion/react";
import { markAllNotificationsRead } from "@/app/actions/notifications";

type Item = { id: string; kind: string; title: string; body: string; url: string; unread: boolean; color: string; ago: string };

export function NotificationList({ items }: { items: Item[] }) {
  // Al abrir la lista, todo queda leído (las nuevas siguen resaltadas en esta visita).
  useEffect(() => {
    if (items.some((i) => i.unread)) markAllNotificationsRead().catch(() => {});
  }, [items]);

  if (items.length === 0) {
    return (
      <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="glass rounded-3xl p-10 text-center">
        <motion.p className="text-6xl" animate={{ rotate: [0, 12, -12, 0] }} transition={{ repeat: Infinity, duration: 2.5 }} aria-hidden>
          🔔
        </motion.p>
        <p className="mt-3 text-white/60">No tenés notificaciones. Cuando haya partido nuevo o te convoquen, aparece acá.</p>
      </motion.div>
    );
  }

  return (
    <ul className="flex flex-col gap-2">
      {items.map((n, i) => (
        <motion.li
          key={n.id}
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: Math.min(i, 10) * 0.04 }}
        >
          <Link
            href={n.url}
            className={`glass relative flex gap-3 overflow-hidden rounded-2xl px-4 py-3 transition hover:border-white/30 ${n.unread ? "" : "opacity-70"}`}
          >
            <span className="w-1 shrink-0 rounded-full" style={{ background: n.color }} aria-hidden />
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{n.title}</p>
              <p className="text-sm text-white/70">{n.body}</p>
              <p className="mt-1 text-xs text-white/40">{n.ago}</p>
            </div>
            {n.unread && (
              <motion.span
                className="mt-1.5 h-2.5 w-2.5 shrink-0 rounded-full bg-neon"
                animate={{ scale: [1, 1.4, 1] }}
                transition={{ repeat: Infinity, duration: 1.4 }}
                aria-label="Nueva"
              />
            )}
          </Link>
        </motion.li>
      ))}
    </ul>
  );
}
